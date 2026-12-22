<script setup lang="ts">
/**
 * 服务需求：REQ-020、REQ-028 → REQ-031、REQ-034、REQ-035、REQ-038、REQ-040、REQ-041、REQ-050、REQ-052、REQ-064、REQ-066、REQ-067、REQ-068、REQ-073、REQ-074；对应功能：FEAT-014 → FEAT-018、FEAT-026、FEAT-027、FEAT-032、FEAT-040、FEAT-051、FEAT-053、FEAT-054、FEAT-055、FEAT-060、FEAT-061；依据：ADR-0003、ADR-0007、ADR-0009、ADR-0011、ADR-0016、ADR-0017、ADR-0018、ADR-0019、ADR-0020
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { EditorState, Plugin, type Transaction } from 'prosemirror-state';
import { EditorView, Decoration, DecorationSet } from 'prosemirror-view';
import { keymap } from 'prosemirror-keymap';
import { history, undo, redo } from 'prosemirror-history';
import { baseKeymap, lift, setBlockType, toggleMark, wrapIn } from 'prosemirror-commands';
import { defaultMarkdownParser, defaultMarkdownSerializer, schema } from 'prosemirror-markdown';
import { api } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { countPlainWords, countWords } from '../utils/wordCount';
import { formatNumber, formatSignedNumber } from '../utils/format';
import { editorBridge } from '../utils/editorBridge';
import Icon from './Icon.vue';
import WritingStatsModal from './WritingStatsModal.vue';

const store = useAppStore();
const toast = useToastStore();

const editorHost = ref<HTMLElement | null>(null);
const statsOpen = ref(false);
const sourceRef = ref<HTMLTextAreaElement | null>(null);
const sourceText = ref('');
const outlineRef = ref<HTMLTextAreaElement | null>(null);
const outlineText = ref('');
const volumeOutlineRef = ref<HTMLTextAreaElement | null>(null);
const volumeOutlineText = ref('');
const titleDraft = ref('');
const titleBeforeFocus = ref('');
const volumeTitleDraft = ref('');
const volumeTitleBeforeFocus = ref('');
const OUTLINE_CUES = ['人物', '场景', '情节', '伏笔', '转折'];
const VOLUME_OUTLINE_CUES = ['卷定位', '主线', '关键事件', '人物走向', '伏笔', '卷末收束'];

let view: EditorView | null = null;
let suppressEditorUpdate = false;
// 性能：ProseMirror 每次 docChanged 不再立即全量序列化，80ms 节流提交最新文档；切章/保存/关窗前由 commitPendingDoc 同步冲刷
// 实时字数（REQ-074 / ADR-0020）：docChanged 当场对 ProseMirror 纯文本计数并写入 store，不等 80ms 序列化与 700ms 自动保存
const DOC_COMMIT_DELAY = 80;
let pendingDoc: EditorState['doc'] | null = null;
let pendingDocWordCount: number | null = null;
let docCommitTimer: number | null = null;

function clearDocCommitTimer() {
  if (docCommitTimer !== null) {
    window.clearTimeout(docCommitTimer);
    docCommitTimer = null;
  }
}

function commitPendingDoc() {
  clearDocCommitTimer();
  if (!pendingDoc) {
    pendingDocWordCount = null;
    return;
  }
  const doc = pendingDoc;
  pendingDoc = null;
  const md = docToMarkdown(doc);
  const wc = pendingDocWordCount ?? countWords(md);
  pendingDocWordCount = null;
  store.queueSave(md, wc);
}

function scheduleDocCommit(doc: EditorState['doc']) {
  pendingDoc = doc;
  if (docCommitTimer !== null) return;
  docCommitTimer = window.setTimeout(commitPendingDoc, DOC_COMMIT_DELAY);
}

const chapterOrdinal = computed(() => {
  const ch = store.currentChapter;
  if (!ch || !store.currentBook) return 1;
  const siblings = store.currentBook.chapters.filter((c) => c.volumeId === ch.volumeId);
  return Math.max(1, siblings.findIndex((c) => c.id === ch.id) + 1);
});

const volumeOrdinal = computed(() => {
  const vol = store.currentVolume;
  if (!vol || !store.currentBook) return 1;
  return Math.max(1, store.currentBook.volumes.findIndex((v) => v.id === vol.id) + 1);
});

const volumeLabel = computed(() => {
  const title = store.currentVolume?.title;
  return title ? `第${volumeOrdinal.value}卷 · ${title}` : `第${volumeOrdinal.value}卷`;
});

const volumeOutlineOrdinal = computed(() => {
  const vol = store.volumeOutlineVolume;
  if (!vol || !store.currentBook) return 1;
  return Math.max(1, store.currentBook.volumes.findIndex((v) => v.id === vol.id) + 1);
});

const volumeOutlineBodyWords = computed(() => {
  const vol = store.volumeOutlineVolume;
  if (!vol || !store.currentBook) return 0;
  return store.currentBook.chapters
    .filter((c) => c.volumeId === vol.id)
    .reduce((sum, c) => sum + (c.wordCount || 0), 0);
});

const volumeOutlineChapterCount = computed(() => {
  const vol = store.volumeOutlineVolume;
  if (!vol || !store.currentBook) return 0;
  return store.currentBook.chapters.filter((c) => c.volumeId === vol.id).length;
});

const dailyPercent = computed(() => {
  const goal = store.dailyGoal;
  if (!goal) return 0;
  return Math.min(100, Math.max(0, Math.round((store.todayWords / goal) * 100)));
});
const dailyGoalTitle = computed(() => {
  const base = `今日净写 ${formatSignedNumber(store.todayWords)} 字`;
  const goalHint =
    store.dailyGoal > 0
      ? ` / 目标 ${formatNumber(store.dailyGoal)} 字（可在 设置 → 字体与排版 调整每日字数目标）`
      : '（可在 设置 → 字体与排版 开启每日字数目标）';
  return `${base}${goalHint}；点击打开写作统计`;
});
const activeSaveState = computed(() => {
  if (store.editorMode === 'outline') return store.outlineSaveState;
  if (store.editorMode === 'volume-outline') return store.volumeOutlineSaveState;
  return store.saveState;
});
const saveIconName = computed(() => {
  const s = activeSaveState.value;
  return s === 'saving' ? 'clock' : s === 'error' ? 'warning' : s === 'dirty' ? 'edit' : 'check';
});
const saveLabel = computed(() => {
  const state = activeSaveState.value;
  if (state === 'saving') return '正在保存…';
  if (state === 'dirty') return '等待自动保存…';
  if (state === 'error') return '保存失败，请重试';
  const savedAt =
    store.editorMode === 'outline'
      ? store.lastOutlineSavedAt
      : store.editorMode === 'volume-outline'
        ? store.lastVolumeOutlineSavedAt
        : store.lastSavedAt;
  if (savedAt) {
    const d = new Date(savedAt);
    if (!Number.isNaN(d.getTime())) {
      const pad = (n: number) => String(n).padStart(2, '0');
      return `已保存 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
  }
  return '已保存';
});

function emptyDoc() {
  return schema.node('doc', null, [schema.node('paragraph')]);
}

function markdownToDoc(markdown: string) {
  const normalized = String(markdown || '').replace(/\r\n?/g, '\n');
  if (!normalized.trim()) return emptyDoc();
  try {
    const parsed = defaultMarkdownParser.parse(normalized);
    if (parsed && parsed.childCount > 0) return parsed;
    return emptyDoc();
  } catch (_) {
    const paragraphs = normalized
      .split(/\n{2,}/)
      .filter((block) => block.trim().length > 0)
      .map((block) => schema.node('paragraph', null, [schema.text(block.replace(/\n/g, ' '))]));
    return schema.node('doc', null, paragraphs.length ? paragraphs : [schema.node('paragraph')]);
  }
}

function docToMarkdown(doc: { childCount: number; firstChild: any }) {
  if (!doc || doc.childCount === 0) return '';
  if (doc.childCount === 1 && doc.firstChild?.isTextblock && doc.firstChild.content.size === 0) return '';
  const text = defaultMarkdownSerializer.serialize(doc as any);
  if (!text.trim()) return '';
  return text.replace(/[ \t]+$/gm, '').trimEnd() + '\n';
}

function placeholderPlugin() {
  return new Plugin({
    props: {
      decorations(state) {
        const doc = state.doc;
        if (doc.childCount === 1 && doc.firstChild?.isTextblock && doc.firstChild.content.size === 0) {
          return DecorationSet.create(doc, [Decoration.node(0, doc.firstChild.nodeSize, { class: 'pm-empty' })]);
        }
        return null;
      },
    },
  });
}

function destroyEditor() {
  // 销毁前先冲刷尚未序列化的最新文档，避免切章/切视图/关窗丢失最后几十毫秒的输入
  commitPendingDoc();
  if (view) {
    view.destroy();
    view = null;
  }
}

function createEditor() {
  destroyEditor();
  if (!editorHost.value) return;
  const doc = markdownToDoc(store.chapterContent);
  const state = EditorState.create({
    doc,
    plugins: [
      history(),
      keymap({
        'Mod-z': undo,
        'Mod-y': redo,
        'Mod-Shift-z': redo,
        'Mod-b': toggleMark(schema.marks.strong),
        'Mod-i': toggleMark(schema.marks.em),
      }),
      keymap(baseKeymap),
      placeholderPlugin(),
    ],
  });
  suppressEditorUpdate = true;
  view = new EditorView(editorHost.value, {
    state,
    attributes: { class: 'pm-editor', spellcheck: 'false', 'aria-label': '正文编辑器' },
    dispatchTransaction(tr: Transaction) {
      if (!view) return;
      const next = view.state.apply(tr);
      view.updateState(next);
      if (tr.docChanged && !suppressEditorUpdate) {
        // 纯文本即时计数（不序列化 Markdown），敲下/删除一个字当帧刷新本章、本卷、全书与今日字数
        const plain = next.doc.textBetween(0, next.doc.content.size, '\n', '\n');
        pendingDocWordCount = countPlainWords(plain);
        store.updateLiveWordCount(pendingDocWordCount);
        scheduleDocCommit(next.doc);
      }
    },
  });
  suppressEditorUpdate = false;
}

function syncSourceFromStore() {
  sourceText.value = store.chapterContent;
  void nextTick(() => autoGrowSource());
}

function autoGrowSource() {
  const el = sourceRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 320)}px`;
}

function syncOutlineFromStore() {
  outlineText.value = store.outlineContent;
  void nextTick(() => autoGrowOutline());
}

function autoGrowOutline() {
  const el = outlineRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 360)}px`;
}

function onOutlineInput() {
  autoGrowOutline();
  store.queueOutlineSave(outlineText.value);
}

function insertOutlineCue(label: string) {
  const el = outlineRef.value;
  if (!el) return;
  const value = el.value;
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? start;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before && !before.endsWith('\n') ? '\n' : '';
  const cue = `${lead}【${label}】\n`;
  const next = before + cue + after;
  el.value = next;
  const caret = before.length + cue.length;
  el.setSelectionRange(caret, caret);
  outlineText.value = next;
  el.focus();
  autoGrowOutline();
  store.queueOutlineSave(next);
}

function syncVolumeOutlineFromStore() {
  volumeOutlineText.value = store.volumeOutlineContent;
  void nextTick(() => autoGrowVolumeOutline());
}

function autoGrowVolumeOutline() {
  const el = volumeOutlineRef.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 360)}px`;
}

function onVolumeOutlineInput() {
  autoGrowVolumeOutline();
  store.queueVolumeOutlineSave(volumeOutlineText.value);
}

function insertVolumeOutlineCue(label: string) {
  const el = volumeOutlineRef.value;
  if (!el) return;
  const value = el.value;
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? start;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before && !before.endsWith('\n') ? '\n' : '';
  const cue = `${lead}【${label}】\n`;
  const next = before + cue + after;
  el.value = next;
  const caret = before.length + cue.length;
  el.setSelectionRange(caret, caret);
  volumeOutlineText.value = next;
  el.focus();
  autoGrowVolumeOutline();
  store.queueVolumeOutlineSave(next);
}

function chapterOutlineTemplate() {
  const bookTitle = store.currentBook?.info.title?.trim() || '未命名书稿';
  const chTitle = store.currentChapter?.title?.trim() || '（待定）';
  return [
    `# 《${bookTitle}》${volumeLabel.value} 第${chapterOrdinal.value}章 ${chTitle} · 章纲`,
    '',
    '【人物】',
    '',
    '【场景】',
    '',
    '【情节】',
    '',
    '【伏笔】',
    '',
    '【转折】',
    '',
  ].join('\n');
}

function volumeOutlineTemplate() {
  const bookTitle = store.currentBook?.info.title?.trim() || '未命名书稿';
  const volTitle = store.volumeOutlineVolume?.title?.trim() || '（待定）';
  return [
    `# 《${bookTitle}》第${volumeOutlineOrdinal.value}卷 ${volTitle} · 卷纲`,
    '',
    '【卷定位】',
    '',
    '【主线】',
    '',
    '【关键事件】',
    '',
    '【人物走向】',
    '',
    '【伏笔】',
    '',
    '【卷末收束】',
    '',
  ].join('\n');
}

async function copyOutlineTemplate(kind: 'chapter' | 'volume') {
  const text = kind === 'chapter' ? chapterOutlineTemplate() : volumeOutlineTemplate();
  try {
    await api.writeClipboardText(text);
    toast.success(
      kind === 'chapter'
        ? '本章章纲模板已复制，可直接发给 AI 续写；写完复制回来点「粘贴」'
        : '本卷卷纲模板已复制，可直接发给 AI 续写；写完复制回来点「粘贴」'
    );
  } catch (err) {
    toast.error(`复制模板失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

async function pasteOutlineFromClipboard(kind: 'chapter' | 'volume') {
  let raw = '';
  try {
    raw = await api.readClipboardText();
  } catch (err) {
    toast.error(`读取剪贴板失败：${err instanceof Error ? err.message : String(err)}`);
    return;
  }
  const clean = String(raw || '').replace(/\r\n?/g, '\n').trim();
  if (!clean) {
    toast.info('剪贴板里没有可粘贴的文字，先复制 AI 写好的大纲再来');
    return;
  }
  const el = kind === 'chapter' ? outlineRef.value : volumeOutlineRef.value;
  const current = kind === 'chapter' ? outlineText.value : volumeOutlineText.value;
  const start = el?.selectionStart ?? current.length;
  const end = el?.selectionEnd ?? start;
  const before = current.slice(0, start);
  const after = current.slice(end);
  const lead = before && !before.endsWith('\n') ? '\n\n' : '';
  const tail = after && !after.startsWith('\n') ? '\n\n' : '';
  const next = `${before}${lead}${clean}${tail}${after}`;
  const caret = before.length + lead.length + clean.length;
  if (kind === 'chapter') {
    outlineText.value = next;
    store.queueOutlineSave(next);
    await nextTick();
    autoGrowOutline();
  } else {
    volumeOutlineText.value = next;
    store.queueVolumeOutlineSave(next);
    await nextTick();
    autoGrowVolumeOutline();
  }
  if (el) {
    el.focus();
    el.setSelectionRange(caret, caret);
  }
  toast.success(kind === 'chapter' ? '已把剪贴板内容粘贴到本章章纲' : '已把剪贴板内容粘贴到本卷卷纲');
}

async function createFirstChapter() {
  try {
    const volId = store.currentVolume?.id || store.currentBook?.volumes[0]?.id;
    if (volId) {
      await store.addChapter(volId);
    } else {
      await store.addVolume();
    }
  } catch (err) {
    toast.error(`新建章节失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function activateCurrentMode(focus = true) {
  if (store.editorMode === 'volume-outline') {
    destroyEditor();
    syncVolumeOutlineFromStore();
    if (focus) void nextTick(() => volumeOutlineRef.value?.focus());
    return;
  }
  if (!store.currentChapterId) {
    destroyEditor();
    return;
  }
  if (store.editorMode === 'preview') {
    void nextTick(() => {
      createEditor();
      if (focus) view?.focus();
    });
    return;
  }
  destroyEditor();
  if (store.editorMode === 'outline') {
    syncOutlineFromStore();
    if (focus) void nextTick(() => outlineRef.value?.focus());
    return;
  }
  syncSourceFromStore();
  if (focus) void nextTick(() => sourceRef.value?.focus());
}

function onSourceInput() {
  autoGrowSource();
  store.queueSave(sourceText.value, countWords(sourceText.value));
}

function onTitleFocus() {
  titleBeforeFocus.value = store.currentChapter?.title || '';
  titleDraft.value = store.currentChapter?.title || '';
}

async function commitTitle() {
  const ch = store.currentChapter;
  if (!ch || !store.currentBookId) return;
  const next = titleDraft.value.trim().slice(0, 150);
  if (next === titleBeforeFocus.value) return;
  const ok = await store.flushSave();
  if (!ok) return;
  try {
    const state = await api.updateChapter(store.currentBookId, ch.id, { title: next });
    store.applyBookState(state);
  } catch (err) {
    titleDraft.value = ch.title;
    toast.error(`修改章节标题失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function onTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  (e.target as HTMLInputElement).blur();
}

function onVolumeTitleFocus() {
  volumeTitleBeforeFocus.value = store.volumeOutlineVolume?.title || '';
  volumeTitleDraft.value = store.volumeOutlineVolume?.title || '';
}

async function commitVolumeTitle() {
  const vol = store.volumeOutlineVolume;
  if (!vol || !store.currentBookId) return;
  const next = volumeTitleDraft.value.trim().slice(0, 150);
  if (next === volumeTitleBeforeFocus.value) return;
  const ok = await store.flushSave();
  if (!ok) return;
  try {
    const state = await api.updateVolume(store.currentBookId, vol.id, { title: next });
    store.applyBookState(state);
  } catch (err) {
    volumeTitleDraft.value = vol.title;
    toast.error(`修改卷名失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function onVolumeTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  (e.target as HTMLInputElement).blur();
}

function inBlockquote(state: EditorState) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth -= 1) {
    if ($from.node(depth).type === schema.nodes.blockquote) return true;
  }
  return false;
}

function format(kind: 'bold' | 'italic' | 'h2' | 'paragraph' | 'quote') {
  if (!view || store.editorMode !== 'preview') return;
  const command =
    kind === 'bold'
      ? toggleMark(schema.marks.strong)
      : kind === 'italic'
        ? toggleMark(schema.marks.em)
        : kind === 'h2'
          ? setBlockType(schema.nodes.heading, { level: 2 })
          : kind === 'paragraph'
            ? setBlockType(schema.nodes.paragraph)
            : inBlockquote(view.state)
              ? lift
              : wrapIn(schema.nodes.blockquote);
  command(view.state, view.dispatch, view);
  view.focus();
}

async function insertTextAtEnd(text: string) {
  const clean = String(text || '').trim();
  if (!clean || !store.currentChapterId) return;
  // 在章纲/卷纲视图里点「插入正文」时，先切回正文预览再插入，避免用户看不到内容被悄悄写进正文
  if (store.editorMode === 'outline' || store.editorMode === 'volume-outline') {
    await store.setEditorMode('preview');
    await nextTick();
    await nextTick();
  }
  if (store.editorMode === 'source') {
    const next = `${sourceText.value.trimEnd()}${sourceText.value.trim() ? '\n\n' : ''}${clean}\n`;
    sourceText.value = next;
    store.queueSave(next, countWords(next));
    void nextTick(() => autoGrowSource());
    return;
  }
  if (!view) {
    // 预览编辑器尚在挂载时退回 Markdown 追加，随后 createEditor 会从 store.chapterContent 重建
    const base = store.chapterContent;
    const next = `${base.trimEnd()}${base.trim() ? '\n\n' : ''}${clean}\n`;
    store.queueSave(next, countWords(next));
    return;
  }
  const lines = clean
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return;
  const nodes = lines.map((line) => schema.node('paragraph', null, [schema.text(line)]));
  const tr = view.state.tr.insert(view.state.doc.content.size, nodes);
  view.dispatch(tr);
  view.focus();
}

watch(
  () => store.currentChapter?.title,
  (val) => {
    titleDraft.value = val || '';
  },
  { immediate: true }
);

watch(
  () => store.currentChapterId,
  () => {
    titleDraft.value = store.currentChapter?.title || '';
    titleBeforeFocus.value = store.currentChapter?.title || '';
  }
);

watch(
  () => [store.currentChapterId, store.contentRevision] as const,
  () => {
    if (!store.currentChapterId) {
      if (store.editorMode === 'volume-outline') {
        activateCurrentMode(true);
        return;
      }
      destroyEditor();
      sourceText.value = '';
      outlineText.value = '';
      return;
    }
    activateCurrentMode(true);
  }
);

watch(
  () => store.outlineRevision,
  () => {
    if (store.editorMode === 'outline') syncOutlineFromStore();
  }
);

watch(
  () => [store.volumeOutlineVolumeId, store.volumeOutlineRevision] as const,
  () => {
    if (store.editorMode === 'volume-outline') {
      syncVolumeOutlineFromStore();
      volumeTitleBeforeFocus.value = store.volumeOutlineVolume?.title || '';
      volumeTitleDraft.value = store.volumeOutlineVolume?.title || '';
    }
  }
);

watch(
  () => store.volumeOutlineVolume?.title,
  (val) => {
    volumeTitleDraft.value = val || '';
  }
);

watch(
  () => store.editorMode,
  () => activateCurrentMode(true)
);

onMounted(() => {
  editorBridge.insertText = insertTextAtEnd;
  editorBridge.flushPendingEdit = commitPendingDoc;
  if (store.currentChapterId) activateCurrentMode(true);
});

onBeforeUnmount(() => {
  commitPendingDoc();
  editorBridge.insertText = () => {};
  editorBridge.flushPendingEdit = () => {};
  destroyEditor();
});
</script>

<template>
  <section class="editor-pane" :class="{ 'focus-mode': store.focusMode }">
    <div v-if="!store.currentChapter && store.editorMode !== 'volume-outline'" class="no-chapter">
      <div class="empty-state">
        <Icon name="file" :size="26" />
        <div class="empty-title">这本还没有可写的章节</div>
        <div class="empty-desc">点下面的按钮新建第一章；也可以在左侧目录点「新增一章」，或把 txt / md 文件拖进窗口。</div>
        <div class="empty-actions">
          <button class="btn btn-primary empty-primary" type="button" data-testid="empty-new-chapter" @click="createFirstChapter">
            <Icon name="plus" :size="14" />
            <span>新建第一章</span>
          </button>
        </div>
      </div>
    </div>

    <template v-else>
      <div class="editor-scroll">
        <div class="editor-paper" :class="[store.editorMode, { 'volume-paper': store.editorMode === 'volume-outline' }]">
          <header v-if="store.editorMode === 'volume-outline'" class="chapter-heading volume-heading">
            <span class="chapter-ordinal">第{{ volumeOutlineOrdinal }}卷</span>
            <input
              v-model="volumeTitleDraft"
              class="chapter-title-input"
              type="text"
              maxlength="150"
              placeholder="卷名（可留空）"
              aria-label="卷名，可留空"
              @focus="onVolumeTitleFocus"
              @blur="commitVolumeTitle"
              @keydown.enter="onVolumeTitleEnter"
            />
            <div class="heading-side">
              <span class="chapter-volume">{{ volumeOutlineChapterCount }} 章 · 卷纲独立保存</span>
            </div>
          </header>
          <header v-else class="chapter-heading">
            <span class="chapter-ordinal">第{{ chapterOrdinal }}章</span>
            <input
              v-model="titleDraft"
              class="chapter-title-input"
              type="text"
              maxlength="150"
              placeholder="章节名（可留空）"
              aria-label="章节名，可留空"
              @focus="onTitleFocus"
              @blur="commitTitle"
              @keydown.enter="onTitleEnter"
            />
            <div class="heading-side">
              <span class="chapter-volume" :title="volumeLabel">{{ volumeLabel }}</span>
              <div v-if="store.editorMode === 'preview' && !store.focusMode" class="format-bar" role="toolbar" aria-label="正文格式工具条">
                <button class="fmt-btn" type="button" title="加粗（Ctrl+B）" @mousedown.prevent @click="format('bold')"><b>B</b></button>
                <button class="fmt-btn" type="button" title="斜体（Ctrl+I）" @mousedown.prevent @click="format('italic')"><i>I</i></button>
                <span class="fmt-sep" aria-hidden="true" />
                <button class="fmt-btn text" type="button" title="二级标题" @mousedown.prevent @click="format('h2')">标题</button>
                <button class="fmt-btn text" type="button" title="正文段落" @mousedown.prevent @click="format('paragraph')">正文</button>
                <button class="fmt-btn text" type="button" title="引用块（再点一次取消引用）" @mousedown.prevent @click="format('quote')">引用</button>
              </div>
            </div>
          </header>
          <div v-show="store.editorMode === 'preview'" ref="editorHost" class="pm-host" />
          <div v-show="store.editorMode === 'outline'" class="outline-view">
            <div class="outline-bar">
              <div class="outline-intro">
                <span class="outline-badge"><Icon name="outline" :size="13" /> 本章章纲</span>
                <span class="outline-tip">人物、情节、伏笔，想怎么写就怎么写；右上角导出可合并成一份大纲</span>
              </div>
              <div class="outline-tools">
                <div class="outline-cues" role="group" aria-label="插入章纲提示词">
                  <button
                    v-for="cue in OUTLINE_CUES"
                    :key="cue"
                    class="cue-chip"
                    type="button"
                    :title="`插入【${cue}】小标题`"
                    @mousedown.prevent
                    @click="insertOutlineCue(cue)"
                  >
                    {{ cue }}
                  </button>
                </div>
                <div class="outline-io" role="group" aria-label="章纲模板复制与粘贴">
                  <button
                    class="cue-chip io-chip"
                    type="button"
                    title="复制带小标题的本章章纲模板到剪贴板，可发给 AI 续写"
                    data-testid="copy-chapter-outline-template"
                    @mousedown.prevent
                    @click="copyOutlineTemplate('chapter')"
                  >
                    <Icon name="copy" :size="12" />
                    <span>复制模板</span>
                  </button>
                  <button
                    class="cue-chip io-chip"
                    type="button"
                    title="把剪贴板里的文字粘贴到光标处，并自动保存"
                    data-testid="paste-chapter-outline"
                    @mousedown.prevent
                    @click="pasteOutlineFromClipboard('chapter')"
                  >
                    <Icon name="import" :size="12" />
                    <span>粘贴</span>
                  </button>
                </div>
              </div>
            </div>
            <textarea
              v-show="store.editorMode === 'outline'"
              ref="outlineRef"
              v-model="outlineText"
              class="outline-input"
              spellcheck="false"
              aria-label="本章章纲编辑器"
              placeholder="在这里写这一章的大纲：主角叫什么、谁会出场、发生什么事、结尾停在哪里……&#10;可以只写几个关键词，也可以写成完整段落，写完自动保存在书稿里。"
              @input="onOutlineInput"
            />
          </div>
          <div v-show="store.editorMode === 'volume-outline'" class="outline-view volume-outline-view">
            <div class="outline-bar">
              <div class="outline-intro">
                <span class="outline-badge"><Icon name="outline" :size="13" /> 本卷卷纲</span>
                <span class="outline-tip">这一卷的主线、关键事件、人物走向与卷末收束；导出大纲时会先输出卷纲，再输出各章章纲</span>
              </div>
              <div class="outline-tools">
                <div class="outline-cues" role="group" aria-label="插入卷纲提示词">
                  <button
                    v-for="cue in VOLUME_OUTLINE_CUES"
                    :key="cue"
                    class="cue-chip"
                    type="button"
                    :title="`插入【${cue}】小标题`"
                    @mousedown.prevent
                    @click="insertVolumeOutlineCue(cue)"
                  >
                    {{ cue }}
                  </button>
                </div>
                <div class="outline-io" role="group" aria-label="卷纲模板复制与粘贴">
                  <button
                    class="cue-chip io-chip"
                    type="button"
                    title="复制带小标题的本卷卷纲模板到剪贴板，可发给 AI 续写"
                    data-testid="copy-volume-outline-template"
                    @mousedown.prevent
                    @click="copyOutlineTemplate('volume')"
                  >
                    <Icon name="copy" :size="12" />
                    <span>复制模板</span>
                  </button>
                  <button
                    class="cue-chip io-chip"
                    type="button"
                    title="把剪贴板里的文字粘贴到光标处，并自动保存"
                    data-testid="paste-volume-outline"
                    @mousedown.prevent
                    @click="pasteOutlineFromClipboard('volume')"
                  >
                    <Icon name="import" :size="12" />
                    <span>粘贴</span>
                  </button>
                </div>
              </div>
            </div>
            <textarea
              v-show="store.editorMode === 'volume-outline'"
              ref="volumeOutlineRef"
              v-model="volumeOutlineText"
              class="outline-input volume-outline-input"
              spellcheck="false"
              aria-label="本卷卷纲编辑器"
              placeholder="在这里写这一卷的大纲：这一卷从哪里开始、核心冲突是什么、哪些人物登场、卷末停在哪里……&#10;可以只写关键词，也可以写成完整段落，写完自动保存在书稿里。"
              @input="onVolumeOutlineInput"
            />
          </div>
          <textarea
            v-show="store.editorMode === 'source'"
            ref="sourceRef"
            v-model="sourceText"
            class="source-input"
            spellcheck="false"
            aria-label="Markdown 源码编辑器"
            placeholder="在这里直接写标准 Markdown。空行分段，两个空格加回车可强制换行。"
            @input="onSourceInput"
          />
        </div>
      </div>

      <footer class="editor-status">
        <div class="status-hint">
          <span v-if="store.focusMode" class="focus-hint"><span class="kbd">Esc</span> 退出专注</span>
          <span v-else-if="store.editorMode === 'source'">Markdown 源码视图</span>
          <span v-else-if="store.editorMode === 'outline'">章纲 · 自动保存为独立 Markdown</span>
          <span v-else-if="store.editorMode === 'volume-outline'">卷纲 · 自动保存为独立 Markdown</span>
          <span v-else>轻预览 · 所见即所得</span>
        </div>
        <div class="word-stats" aria-live="polite">
          <template v-if="store.editorMode === 'volume-outline'">
            <span>卷纲 <b>{{ formatNumber(store.volumeOutlineWordCount) }}</b></span>
            <i aria-hidden="true" />
            <span>本卷正文 <b>{{ formatNumber(volumeOutlineBodyWords) }}</b></span>
            <i aria-hidden="true" />
            <span>全书 <b>{{ formatNumber(store.bookWords) }}</b></span>
          </template>
          <template v-else-if="store.editorMode === 'outline'">
            <span>章纲 <b>{{ formatNumber(store.outlineWordCount) }}</b></span>
            <i aria-hidden="true" />
            <span>本章正文 <b>{{ formatNumber(store.currentWordCount) }}</b></span>
            <i aria-hidden="true" />
            <span>全书 <b>{{ formatNumber(store.bookWords) }}</b></span>
          </template>
          <template v-else>
            <span>本章 <b>{{ formatNumber(store.currentWordCount) }}</b></span>
            <i aria-hidden="true" />
            <span>本卷 <b>{{ formatNumber(store.currentVolumeWords) }}</b></span>
            <i aria-hidden="true" />
            <span>全书 <b>{{ formatNumber(store.bookWords) }}</b></span>
          </template>
          <i aria-hidden="true" />
          <button
            type="button"
            class="daily-goal"
            data-testid="open-writing-stats"
            :class="{ reached: store.dailyGoal > 0 && store.todayWords >= store.dailyGoal }"
            :title="dailyGoalTitle"
            @click="statsOpen = true"
          >
            <span v-if="store.dailyGoal > 0" class="daily-bar" aria-hidden="true">
              <em class="daily-fill" :style="{ width: `${dailyPercent}%` }" />
            </span>
            <span>
              今日 <b :class="{ negative: store.todayWords < 0 }">{{ formatSignedNumber(store.todayWords) }}</b>
              <template v-if="store.dailyGoal > 0"> / {{ formatNumber(store.dailyGoal) }}</template>
            </span>
          </button>
        </div>
        <div class="save-state" :class="activeSaveState">
          <Icon
            :name="saveIconName"
            :size="13"
            :class="{ spin: activeSaveState === 'saving' }"
          />
          <span>{{ saveLabel }}</span>
        </div>
      </footer>
    </template>
  </section>
  <WritingStatsModal v-if="statsOpen" @close="statsOpen = false" />
</template>

<style scoped>
.editor-pane {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
}

.no-chapter {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chapter-heading {
  position: relative;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 0 0 16px;
  padding: 0 0 11px;
}

.chapter-heading::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, var(--border-strong), var(--border) 42%, transparent);
  pointer-events: none;
}

.chapter-ordinal {
  flex: none;
  font-family: var(--font-editor);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: var(--text-strong);
  white-space: nowrap;
}

.chapter-title-input {
  flex: 1 1 200px;
  min-width: 120px;
  height: 36px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  font-family: var(--font-editor);
  font-size: 21px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--text-strong);
  caret-color: var(--caret, var(--accent));
  cursor: var(--cursor-text, text);
  padding: 0 8px;
  margin-left: -5px;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.chapter-title-input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 400;
  letter-spacing: 0.02em;
}

.chapter-title-input:focus::placeholder {
  color: transparent;
}

.chapter-title-input:hover {
  background: var(--bg-panel);
}

.chapter-title-input:focus {
  background: var(--bg-panel);
  border-color: var(--border-strong);
}

.heading-side {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
  flex: none;
}

.chapter-volume {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
  color: var(--text-faint);
}

.format-bar {
  display: flex;
  align-items: center;
  gap: 1px;
}

.fmt-btn {
  min-width: 26px;
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  color: var(--text-faint);
  font-size: var(--fs-12);
  line-height: 1;
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.fmt-btn:hover {
  background: var(--bg-hover);
  color: var(--text-strong);
}

.fmt-btn:active {
  background: var(--bg-active);
}

.fmt-btn.text {
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
}

.fmt-btn b,
.fmt-btn i {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 14px;
}

.fmt-sep {
  width: 1px;
  height: 13px;
  background: var(--border);
  margin: 0 5px;
}

.editor-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  container-type: inline-size;
  scroll-behavior: auto;
  overscroll-behavior: contain;
  background: var(--editor-glow, transparent);
}

.editor-pane.focus-mode .editor-paper {
  animation: focus-settle 280ms var(--ease-out) both;
}

@keyframes focus-settle {
  from {
    opacity: 0;
    transform: translateY(5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.editor-paper {
  width: min(100%, calc(var(--editor-width) + 2 * var(--editor-margin)));
  margin: var(--editor-page-top, 0px) auto 0;
  padding: 14px var(--editor-margin) 96px;
  min-height: calc(100% - var(--editor-page-top, 0px));
  background: var(--editor-surface, transparent);
  box-shadow: var(--editor-page-shadow, none);
  border-radius: var(--editor-page-radius, 0px);
  cursor: var(--cursor-text, text);
}

@container (max-width: 760px) {
  .editor-paper {
    padding-left: 28px;
    padding-right: 28px;
    padding-bottom: 84px;
  }
  .chapter-volume {
    display: none;
  }
}

.pm-host {
  min-height: 56vh;
}

.source-input {
  display: block;
  width: 100%;
  min-height: 56vh;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 14.5px;
  line-height: 1.9;
  letter-spacing: 0.01em;
  padding: 0;
  overflow: hidden;
  tab-size: 2;
  caret-color: var(--caret, var(--accent));
  cursor: var(--cursor-text, text);
  user-select: text;
}

.source-input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
}

.source-input:focus::placeholder {
  color: transparent;
}

/* ---------------- 章纲视图 ---------------- */

.outline-view {
  animation: outline-in 200ms var(--ease-out) both;
}

@keyframes outline-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.outline-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  flex-wrap: wrap;
  margin: 0 0 14px;
  padding: 9px 12px;
  border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--border));
  border-radius: 12px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 72%, var(--bg-panel)), var(--bg-panel) 78%);
}

.outline-intro {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}

.outline-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding: 3px 9px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--accent) 14%, var(--bg-panel));
  color: var(--accent-strong);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.05em;
  white-space: nowrap;
}

.outline-tip {
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1.5;
}

.outline-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 7px;
  min-width: 0;
}

.outline-cues {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.outline-io {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex: none;
  padding-left: 7px;
  border-left: 1px solid color-mix(in srgb, var(--border) 86%, transparent);
}

.io-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-style: dashed;
  color: var(--text);
}

.io-chip:hover {
  border-style: solid;
}

.empty-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 15px;
}

.empty-primary {
  height: 34px;
  padding: 0 16px;
  font-size: var(--fs-12);
}

.empty-primary .icon {
  flex: none;
}

.cue-chip {
  height: 24px;
  padding: 0 9px;
  border: 1px solid color-mix(in srgb, var(--accent) 16%, var(--border));
  border-radius: 999px;
  background: color-mix(in srgb, var(--bg-panel) 82%, transparent);
  color: var(--text-muted);
  font-size: var(--fs-11);
  line-height: 1;
  letter-spacing: 0.03em;
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear, border-color var(--dur-fast) linear, transform var(--dur-fast) var(--ease-out);
}

.cue-chip:hover {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 34%, var(--border));
  color: var(--accent-strong);
  transform: translateY(-1px);
}

.cue-chip:active {
  transform: translateY(0);
}

.outline-input {
  display: block;
  width: 100%;
  min-height: 56vh;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--text);
  font-family: var(--font-editor);
  font-size: calc(var(--editor-size) - 1px);
  font-weight: var(--editor-weight);
  line-height: 1.88;
  letter-spacing: 0.025em;
  padding: 0;
  overflow: hidden;
  caret-color: var(--caret, var(--accent));
  cursor: var(--cursor-text, text);
  user-select: text;
}

.outline-input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
  line-height: 1.9;
}

.outline-input:focus::placeholder {
  color: transparent;
}

.volume-outline-view .outline-bar {
  border-color: color-mix(in srgb, var(--accent) 30%, var(--border));
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent-soft) 86%, var(--bg-panel)), var(--bg-panel) 82%);
}

.volume-outline-input {
  min-height: 58vh;
}

@media (prefers-reduced-motion: reduce) {
  .outline-view {
    animation: none;
  }
}

/* ---------------- ProseMirror 轻预览排版 ---------------- */

.editor-paper :deep(.ProseMirror) {
  min-height: 56vh;
  outline: none;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text);
  font-family: var(--font-editor);
  font-size: var(--editor-size);
  font-weight: var(--editor-weight);
  line-height: var(--editor-line);
  letter-spacing: 0.02em;
  caret-color: var(--caret, var(--accent));
  cursor: var(--cursor-text, text);
  user-select: text;
}

.editor-paper :deep(.ProseMirror > *:first-child) {
  margin-top: 0;
}

.editor-paper :deep(.ProseMirror p) {
  margin: 0 0 0.78em;
  text-indent: 0;
}

.editor-paper :deep(.ProseMirror p.pm-empty::before) {
  content: '落笔于此，开始写这一章…';
  float: left;
  height: 0;
  color: var(--text-placeholder, var(--text-faint));
  pointer-events: none;
  text-indent: 0;
  font-family: var(--font-editor);
  font-style: normal;
}

/* 聚焦时隐藏占位文字，避免与文本光标重叠而看不清光标 */
.editor-paper :deep(.ProseMirror:focus p.pm-empty::before) {
  visibility: hidden;
}

.editor-paper :deep(.ProseMirror h1),
.editor-paper :deep(.ProseMirror h2),
.editor-paper :deep(.ProseMirror h3),
.editor-paper :deep(.ProseMirror h4) {
  color: var(--text-strong);
  font-weight: 600;
  line-height: 1.45;
  margin: 1.5em 0 0.65em;
  text-indent: 0;
  letter-spacing: 0.03em;
}

.editor-paper :deep(.ProseMirror h1) {
  font-size: 1.55em;
}

.editor-paper :deep(.ProseMirror h2) {
  font-size: 1.32em;
}

.editor-paper :deep(.ProseMirror h3) {
  font-size: 1.16em;
}

.editor-paper :deep(.ProseMirror blockquote) {
  margin: 0.9em 0 1.1em;
  padding: 0.25em 0 0.25em 1em;
  border-left: 2px solid var(--border-strong);
  color: var(--text-muted);
  text-indent: 0;
}

.editor-paper :deep(.ProseMirror blockquote p) {
  text-indent: 0;
}

.editor-paper :deep(.ProseMirror ul),
.editor-paper :deep(.ProseMirror ol) {
  margin: 0.5em 0 1em;
  padding-left: 1.7em;
}

.editor-paper :deep(.ProseMirror li) {
  margin: 0.2em 0;
}

.editor-paper :deep(.ProseMirror li p) {
  text-indent: 0;
  margin-bottom: 0.25em;
}

.editor-paper :deep(.ProseMirror code) {
  font-family: var(--font-mono);
  font-size: 0.86em;
  padding: 0.1em 0.35em;
  border-radius: 5px;
  background: var(--bg-panel);
  color: var(--accent-strong);
}

.editor-paper :deep(.ProseMirror pre) {
  margin: 1em 0;
  padding: 14px 16px;
  border-radius: 10px;
  background: var(--bg-panel);
  border: 1px solid var(--border);
  overflow-x: auto;
  text-indent: 0;
  line-height: 1.65;
}

.editor-paper :deep(.ProseMirror pre code) {
  padding: 0;
  background: transparent;
  color: var(--text);
  font-size: 0.84em;
}

.editor-paper :deep(.ProseMirror hr) {
  border: none;
  height: 1px;
  margin: 2em auto;
  width: 38%;
  background: var(--border-strong);
}

.editor-paper :deep(.ProseMirror strong) {
  color: var(--text-strong);
  font-weight: 600;
}

.editor-paper :deep(.ProseMirror em) {
  font-style: italic;
}

.editor-paper :deep(.ProseMirror a) {
  color: var(--accent-strong);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.editor-paper :deep(.ProseMirror img) {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  display: block;
  margin: 1em auto;
}

.editor-paper :deep(.ProseMirror-selectednode) {
  outline: 2px solid var(--border-focus);
  border-radius: 4px;
}

.editor-paper :deep(.ProseMirror-gapcursor::after) {
  border-top-color: var(--text);
}

.editor-status {
  flex: none;
  min-height: var(--statusbar-h);
  padding: 6px 18px;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  border-top: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg-app) 86%, var(--bg-panel));
  backdrop-filter: blur(10px);
  color: var(--text-faint);
  font-size: var(--fs-11);
}

.status-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.focus-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.word-stats {
  display: flex;
  align-items: center;
  gap: 9px;
  color: var(--text-muted);
  font-size: var(--fs-11);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  opacity: 0.82;
}

.word-stats b {
  font-weight: 500;
  color: var(--text);
}

.word-stats i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text-faint);
  opacity: 0.7;
}

.daily-goal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 5px;
  margin: -2px -5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  line-height: inherit;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.daily-goal:hover,
.daily-goal:focus-visible {
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  color: var(--text-strong);
}

.daily-goal.reached b {
  color: var(--green);
}

.daily-goal b.negative {
  color: var(--danger);
}

.daily-bar {
  display: inline-block;
  width: 46px;
  height: 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--text-faint) 24%, transparent);
  overflow: hidden;
}

.daily-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 0.28s var(--ease, ease);
}

.daily-goal.reached .daily-fill {
  background: var(--green);
}

.save-state {
  justify-self: end;
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.save-state.saved :deep(.icon) {
  color: var(--green);
}

.save-state.error {
  color: var(--danger);
}

.save-state.dirty :deep(.icon) {
  color: var(--amber);
}

.focus-mode .chapter-heading {
  margin-top: 6px;
}

.focus-mode .editor-status {
  background: transparent;
  border-top-color: transparent;
  opacity: 0.65;
}

@media (max-width: 1180px) {
  .editor-status {
    grid-template-columns: auto 1fr auto;
  }
  .status-hint {
    display: none;
  }
}

@media (max-width: 1020px) {
  .daily-bar {
    display: none;
  }
}
</style>