<script setup lang="ts">
/**
 * 服务需求：REQ-018、REQ-026、REQ-028 → REQ-030、REQ-033、REQ-036、REQ-039、REQ-045、REQ-048、REQ-049、REQ-064、REQ-066、REQ-067、REQ-068、REQ-073、REQ-074、REQ-075；对应功能：FEAT-010、FEAT-014 → FEAT-016、FEAT-019、FEAT-028、FEAT-030、FEAT-036、FEAT-039、FEAT-051、FEAT-053、FEAT-054、FEAT-055、FEAT-060、FEAT-061、FEAT-062；依据：ADR-0016、ADR-0017、ADR-0018、ADR-0019、ADR-0021
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { api, type Chapter, type Volume } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { countWords } from '../utils/wordCount';
import { formatShortcut, normalizeShortcutEvent, shortcutCaptureState, DEFAULT_SHORTCUT_MAP } from '../utils/shortcuts';
import { modalStack } from '../utils/modalStack';
import { editorBridge } from '../utils/editorBridge';
import { statusLabel } from '../utils/format';
import SidebarTree from './SidebarTree.vue';
import EditorPane from './EditorPane.vue';
import AuxPanel from './AuxPanel.vue';
import ReplaceModal from './ReplaceModal.vue';
import SnapshotModal from './SnapshotModal.vue';
import ExportModal from './ExportModal.vue';
import MoveChapterModal from './MoveChapterModal.vue';
import MoveVolumeModal from './MoveVolumeModal.vue';
import SettingsModal from './SettingsModal.vue';
import NewBookModal from './NewBookModal.vue';
import CommandPalette from './CommandPalette.vue';
import QuickStylePopover from './QuickStylePopover.vue';
import ShortcutsHelp from './ShortcutsHelp.vue';
import Icon from './Icon.vue';

const store = useAppStore();
const toast = useToastStore();

const sidebarRef = ref<InstanceType<typeof SidebarTree> | null>(null);
const replaceOpen = ref(false);
const snapshotOpen = ref(false);
const exportOpen = ref(false);
const exportInitialContent = ref<'book' | 'outline' | 'settings' | 'all'>('book');
const settingsOpen = ref(false);
const newBookOpen = ref(false);
const commandOpen = ref(false);
const helpOpen = ref(false);
const styleOpen = ref(false);
const moveChapterTarget = ref<Chapter | null>(null);
const moveVolumeTarget = ref<Volume | null>(null);
const titleDraft = ref('');
const titleBeforeFocus = ref('');
const dragActive = ref(false);
let dragDepth = 0;
let leaving = false;

const book = computed(() => store.currentBook);
const anyModalOpen = computed(
  () =>
    replaceOpen.value ||
    snapshotOpen.value ||
    exportOpen.value ||
    settingsOpen.value ||
    newBookOpen.value ||
    commandOpen.value ||
    helpOpen.value ||
    !!moveChapterTarget.value ||
    !!moveVolumeTarget.value
);

function shortcutTitle(label: string, id: string) {
  const combo = store.settings.shortcuts?.[id] ?? DEFAULT_SHORTCUT_MAP[id] ?? '';
  const text = formatShortcut(combo);
  return combo ? `${label}（${text}）` : label;
}

function onBookTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  (e.target as HTMLInputElement).blur();
}

watch(
  () => store.currentBook?.info.title,
  (t) => {
    titleDraft.value = t || '';
    titleBeforeFocus.value = t || '';
  },
  { immediate: true }
);

function onTitleFocus() {
  titleBeforeFocus.value = store.currentBook?.info.title || '';
  titleDraft.value = store.currentBook?.info.title || '';
}

async function commitTitle() {
  if (!store.currentBookId) return;
  const next = titleDraft.value.trim().slice(0, 160);
  if (next === titleBeforeFocus.value) return;
  const ok = await store.flushSave();
  if (!ok) {
    titleDraft.value = titleBeforeFocus.value;
    return;
  }
  try {
    await store.updateBookMetaRemote({ title: next });
    titleBeforeFocus.value = next;
  } catch (err) {
    titleDraft.value = titleBeforeFocus.value;
    toast.error(`修改书名失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

async function onStatusChange(e: Event) {
  const value = (e.target as HTMLSelectElement).value as 'serializing' | 'paused' | 'completed';
  if (!store.currentBookId || !store.currentBook || value === store.currentBook.info.status) return;
  try {
    await store.updateBookMetaRemote({ status: value });
    toast.info(`状态已改为「${statusLabel(value)}」，仍可随时继续写、继续加章`);
  } catch (err) {
    toast.error(`修改状态失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

async function goBack() {
  if (leaving) return;
  leaving = true;
  try {
    await store.closeBook();
  } finally {
    leaving = false;
  }
}

function openSnapshotModal() {
  if (!store.currentChapterId) {
    toast.info('先选择或新建一章，再查看快照');
    return;
  }
  snapshotOpen.value = true;
}

function openReplace() {
  if (!store.currentBookId) return;
  replaceOpen.value = true;
}

function openCommand() {
  styleOpen.value = false;
  commandOpen.value = true;
}

function onPaletteAction(id: string) {
  switch (id) {
    case 'open-export':
      openExport();
      break;
    case 'open-snapshot':
      openSnapshotModal();
      break;
    case 'open-replace':
      openReplace();
      break;
    case 'new-chapter':
      void sidebarRef.value?.addChapterCurrent();
      break;
    case 'new-volume':
      void sidebarRef.value?.addVolume();
      break;
    case 'open-settings':
      settingsOpen.value = true;
      break;
    case 'open-help':
      helpOpen.value = true;
      break;
    case 'back-shelf':
      void goBack();
      break;
    default:
      break;
  }
}

function openExport(initial: 'book' | 'outline' | 'settings' | 'all' = 'book') {
  if (!store.currentBookId) return;
  exportInitialContent.value = initial;
  exportOpen.value = true;
}

async function quickSnapshot() {
  const bookId = store.currentBookId;
  const cid = store.currentChapterId;
  if (!bookId || !cid) {
    toast.info('先选择一章再存快照');
    return;
  }
  if (!store.chapterContent.trim()) {
    toast.info('当前章节还没有正文，无需创建快照');
    return;
  }
  try {
    const ok = await store.flushSave();
    if (!ok) return;
    const res = await api.createSnapshot(bookId, cid, store.chapterContent, 'manual');
    toast[res ? 'success' : 'info'](res ? '已为当前章节创建快照' : '当前内容与上一份快照相同，未重复创建');
  } catch (err) {
    toast.error(`创建快照失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

const orderedChapters = computed(() => {
  const b = store.currentBook;
  if (!b) return [] as Chapter[];
  const out: Chapter[] = [];
  for (const v of b.volumes) {
    for (const c of b.chapters) if (c.volumeId === v.id) out.push(c);
  }
  // 兜底：把不在任何卷列表中的章节也纳入
  for (const c of b.chapters) if (!out.includes(c)) out.push(c);
  return out;
});

async function gotoRelativeChapter(delta: number) {
  const list = orderedChapters.value;
  const idx = list.findIndex((c) => c.id === store.currentChapterId);
  if (idx < 0) return;
  const next = list[idx + delta];
  if (!next) {
    toast.info(delta > 0 ? '已经是最后一章' : '已经是第一章');
    return;
  }
  await store.selectChapter(next.id);
}

function runAction(action: string) {
  switch (action) {
    case 'open-replace':
      openReplace();
      break;
    case 'toggle-source':
      void store.toggleEditorMode();
      break;
    case 'toggle-focus':
      void store.toggleFocusMode();
      break;
    case 'toggle-left':
      if (!store.focusMode) store.leftOpen = !store.leftOpen;
      break;
    case 'toggle-right':
      if (!store.focusMode) store.rightOpen = !store.rightOpen;
      break;
    case 'manual-snapshot':
      void quickSnapshot();
      break;
    case 'open-export':
      openExport();
      break;
    case 'next-chapter':
      void gotoRelativeChapter(1);
      break;
    case 'prev-chapter':
      void gotoRelativeChapter(-1);
      break;
    case 'new-chapter':
      void sidebarRef.value?.addChapterCurrent();
      break;
    case 'new-volume':
      void sidebarRef.value?.addVolume();
      break;
    case 'save-now':
      void store.saveNow();
      break;
    case 'back-shelf':
      void goBack();
      break;
    case 'new-book':
      newBookOpen.value = true;
      break;
    case 'open-settings':
      settingsOpen.value = true;
      break;
    case 'open-command':
      openCommand();
      break;
    case 'open-help':
      styleOpen.value = false;
      helpOpen.value = true;
      break;
    default:
      break;
  }
}

function onFocusEscape(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !store.focusMode) return;
  if (shortcutCaptureState.active || e.isComposing || e.keyCode === 229) return;
  // 弹窗与右键菜单先处理自己的 Esc；它们关闭后再按一次才退出专注
  if (anyModalOpen.value || modalStack.length > 0 || document.querySelector('.context-menu')) return;
  // ProseMirror 会在自身 keydown 中 preventDefault 掉 Esc，必须在捕获阶段先接住
  e.preventDefault();
  e.stopPropagation();
  void store.setFocusMode(false);
}

function onGlobalKeydown(e: KeyboardEvent) {
  if (shortcutCaptureState.active || e.isComposing || e.keyCode === 229) return;
  if (anyModalOpen.value) return;
  const combo = normalizeShortcutEvent(e);
  if (!combo) return;
  const map = store.settings.shortcuts || DEFAULT_SHORTCUT_MAP;
  const action = Object.keys(map).find((id) => map[id] === combo);
  if (!action) return;
  e.preventDefault();
  e.stopPropagation();
  runAction(action);
}

// ---------------- 外部 txt / md 拖入 ----------------

function eventHasFiles(e: DragEvent) {
  const types = e.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes('Files');
}

function onDragEnter(e: DragEvent) {
  if (!eventHasFiles(e)) return;
  e.preventDefault();
  dragDepth += 1;
  dragActive.value = true;
}

function onDragOver(e: DragEvent) {
  if (!eventHasFiles(e)) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
}

function onDragLeave(e: DragEvent) {
  if (!eventHasFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) dragActive.value = false;
}

async function onDrop(e: DragEvent) {
  if (!eventHasFiles(e)) return;
  e.preventDefault();
  dragDepth = 0;
  dragActive.value = false;
  const bookId = store.currentBookId;
  if (!bookId) return;
  const files = Array.from(e.dataTransfer?.files || []);
  const accepted = files.filter((f) => /\.(md|markdown|txt)$/i.test(f.name));
  if (!accepted.length) {
    toast.error('仅支持把 .txt / .md 文件拖进来导入为章节');
    return;
  }
  try {
    const ok = await store.flushSave();
    if (!ok) return;
    const payload = await Promise.all(
      accepted.map(async (f) => ({
        name: f.name,
        bytes: await f.arrayBuffer(),
      }))
    );
    const res = await api.importDroppedFiles(bookId, store.currentVolume?.id || null, payload);
    store.currentBook = res.state;
    if (res.createdChapterIds.length) {
      await store.selectChapter(res.createdChapterIds[0]);
      const skippedNote = res.skipped?.length ? `，跳过 ${res.skipped.length} 个空/不支持的文件` : '';
      toast.success(`已导入 ${res.createdChapterIds.length} 章${skippedNote}`);
    } else {
      toast.info(res.skipped?.length ? '没有可导入的内容（文件可能为空或编码无法识别）' : '没有导入任何章节');
    }
    await store.refreshWritingStats();
  } catch (err) {
    toast.error(`导入失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function onBeforeUnload() {
  // 关窗前先把正文编辑器里节流中的最新文档同步提交到待保存队列，确保同步落盘拿到最后几十毫秒的输入
  editorBridge.flushPendingEdit();
  store.flushWritingTimeSync();
  if (store.pendingMarkdown !== null && store.currentBookId && store.currentChapterId) {
    try {
      window.wenhuo?.saveChapterSync({
        bookId: store.currentBookId,
        chapterId: store.currentChapterId,
        markdown: store.pendingMarkdown,
        wordCount: countWords(store.pendingMarkdown),
      });
    } catch (_) {
      // ignore
    }
  }
  if (store.pendingOutline !== null && store.currentBookId && store.currentChapterId) {
    try {
      window.wenhuo?.saveOutlineSync({
        bookId: store.currentBookId,
        chapterId: store.currentChapterId,
        markdown: store.pendingOutline,
      });
    } catch (_) {
      // ignore
    }
  }
  if (store.pendingVolumeOutline !== null && store.currentBookId && store.volumeOutlineVolumeId) {
    try {
      window.wenhuo?.saveVolumeOutlineSync({
        bookId: store.currentBookId,
        volumeId: store.volumeOutlineVolumeId,
        markdown: store.pendingVolumeOutline,
      });
    } catch (_) {
      // ignore
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onFocusEscape, true);
  window.addEventListener('keydown', onGlobalKeydown);
  window.addEventListener('beforeunload', onBeforeUnload);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onFocusEscape, true);
  window.removeEventListener('keydown', onGlobalKeydown);
  window.removeEventListener('beforeunload', onBeforeUnload);
  if (store.pendingMarkdown !== null || store.pendingOutline !== null || store.pendingVolumeOutline !== null) {
    void store.flushSave();
  }
});
</script>

<template>
  <div
    class="writer"
    :class="{ 'is-focus': store.focusMode, 'dragging-file': dragActive }"
    @dragenter="onDragEnter"
    @dragover="onDragOver"
    @dragleave="onDragLeave"
    @drop="onDrop"
  >
    <!-- 顶栏（专注模式下隐藏） -->
    <header v-if="!store.focusMode" class="writer-top">
      <div class="top-left">
        <button class="icon-btn" type="button" :title="shortcutTitle('返回书架', 'back-shelf')" aria-label="返回书架" @click="goBack">
          <Icon name="arrow-left" :size="17" />
        </button>
        <div class="book-id">
          <input
            v-model="titleDraft"
            class="book-title-input"
            type="text"
            maxlength="160"
            placeholder="未命名书稿"
            aria-label="书名，可留空"
            @focus="onTitleFocus"
            @blur="commitTitle"
            @keydown.enter="onBookTitleEnter"
          />
          <div class="book-sub">
            <label class="badge status-pick" :class="book?.info.status">
              <select
                class="status-select"
                :value="book?.info.status"
                aria-label="书稿状态，可随时切换"
                @change="onStatusChange"
              >
                <option value="serializing">连载</option>
                <option value="paused">搁置</option>
                <option value="completed">完结</option>
              </select>
            </label>
            <span v-if="book?.info.archived" class="badge archived">已归档</span>
            <span class="meta-text">{{ book?.volumes.length || 0 }} 卷 · {{ book?.chapters.length || 0 }} 章</span>
          </div>
        </div>
      </div>

      <div class="top-center">
        <div class="segmented mode-switch" role="group" aria-label="编辑器视图模式">
          <button
            class="seg-btn"
            :class="{ active: store.editorMode === 'preview' }"
            type="button"
            :title="shortcutTitle('轻预览', 'toggle-source')"
            @click="store.setEditorMode('preview')"
          >
            <Icon name="eye" :size="14" />
            <span class="hide-narrow">轻预览</span>
          </button>
          <button
            class="seg-btn"
            :class="{ active: store.editorMode === 'source' }"
            type="button"
            :title="shortcutTitle('Markdown 源码视图', 'toggle-source')"
            @click="store.setEditorMode('source')"
          >
            <Icon name="code" :size="14" />
            <span class="hide-narrow">源码</span>
          </button>
          <button
            class="seg-btn seg-outline"
            :class="{ active: store.editorMode === 'outline' }"
            type="button"
            title="本章章纲（这一章的大纲，自动保存）"
            @click="store.setEditorMode('outline')"
          >
            <Icon name="outline" :size="14" />
            <span class="hide-narrow">章纲</span>
          </button>
          <button
            class="seg-btn seg-volume-outline"
            :class="{ active: store.editorMode === 'volume-outline' }"
            type="button"
            title="本卷卷纲（这一卷的大纲，自动保存）"
            @click="store.setEditorMode('volume-outline')"
          >
            <Icon name="folder" :size="14" />
            <span class="hide-narrow">卷纲</span>
          </button>
        </div>
        <button
          class="btn btn-ghost top-btn"
          type="button"
          :class="{ active: store.focusMode }"
          :title="shortcutTitle('专注全屏', 'toggle-focus')"
          @click="store.toggleFocusMode()"
        >
          <Icon name="focus" :size="15" />
          <span class="hide-narrow">专注</span>
        </button>
      </div>

      <div class="top-right">
        <button
          class="cmd-trigger"
          type="button"
          :title="shortcutTitle('快速跳转到章节或执行命令', 'open-command')"
          aria-label="快速跳转与命令"
          data-testid="open-command"
          @click="openCommand"
        >
          <Icon name="search" :size="14" />
          <span class="cmd-trigger-text hide-narrow">跳转</span>
          <span class="kbd cmd-trigger-kbd hide-narrow">{{ formatShortcut(store.settings.shortcuts?.['open-command'] ?? DEFAULT_SHORTCUT_MAP['open-command'] ?? 'Ctrl+K') }}</span>
        </button>
        <button class="icon-btn" type="button" :title="shortcutTitle('全书检索与替换', 'open-replace')" aria-label="全书检索与替换" @click="openReplace">
          <Icon name="replace" :size="16" />
        </button>
        <button class="icon-btn" type="button" title="版本快照" aria-label="版本快照" @click="openSnapshotModal">
          <Icon name="history" :size="16" />
        </button>
        <button class="icon-btn" type="button" :title="shortcutTitle('导出书稿 / 章纲大纲', 'open-export')" aria-label="导出书稿与章纲" @click="openExport()">
          <Icon name="export" :size="16" />
        </button>
        <span class="top-sep" aria-hidden="true" />
        <button
          class="icon-btn"
          :class="{ active: store.leftOpen }"
          type="button"
          :title="shortcutTitle('显示 / 收起左侧目录', 'toggle-left')"
          aria-label="显示或收起左侧目录"
          @click="store.leftOpen = !store.leftOpen"
        >
          <Icon name="panel-left" :size="16" />
        </button>
        <button
          class="icon-btn"
          :class="{ active: store.rightOpen }"
          type="button"
          :title="shortcutTitle('显示 / 收起右侧辅助面板', 'toggle-right')"
          aria-label="显示或收起右侧辅助面板"
          @click="store.rightOpen = !store.rightOpen"
        >
          <Icon name="panel-right" :size="16" />
        </button>
        <span class="top-sep" aria-hidden="true" />
        <div class="style-anchor">
          <button
            class="icon-btn aa-btn"
            :class="{ active: styleOpen }"
            type="button"
            title="排版速调：主题、字号、行距与栏宽"
            aria-label="排版速调"
            data-testid="open-quick-style"
            @click="styleOpen = !styleOpen"
          >
            Aa
          </button>
          <QuickStylePopover v-if="styleOpen" @close="styleOpen = false" />
        </div>
        <button
          class="icon-btn"
          type="button"
          :title="shortcutTitle('快捷键与写作小贴士', 'open-help')"
          aria-label="快捷键与写作小贴士"
          data-testid="open-help"
          @click="helpOpen = true"
        >
          <Icon name="info" :size="16" />
        </button>
        <button class="icon-btn" type="button" :title="shortcutTitle('设置', 'open-settings')" aria-label="设置" @click="settingsOpen = true">
          <Icon name="settings" :size="16" />
        </button>
      </div>
    </header>

    <div class="writer-body">
      <SidebarTree
        v-show="!store.focusMode && store.leftOpen"
        ref="sidebarRef"
        @move-chapter-request="moveChapterTarget = $event"
        @move-volume-request="moveVolumeTarget = $event"
      />
      <EditorPane />
      <AuxPanel v-show="!store.focusMode && store.rightOpen" @open-export-settings="openExport('settings')" />
    </div>

    <button v-if="store.focusMode" class="focus-exit" type="button" title="退出专注（Esc）" @click="store.setFocusMode(false)">
      <Icon name="x" :size="14" />
      <span>退出专注</span>
      <span class="kbd">Esc</span>
    </button>

    <div v-if="dragActive" class="drop-overlay">
      <div class="drop-card">
        <Icon name="upload" :size="28" />
        <strong>松开鼠标，导入为章节</strong>
        <span>支持 .txt 与 .md；编码自动识别，文件名作为章节标题</span>
      </div>
    </div>

    <ReplaceModal v-if="replaceOpen" @close="replaceOpen = false" />
    <SnapshotModal v-if="snapshotOpen" @close="snapshotOpen = false" />
    <ExportModal v-if="exportOpen" :initial-content="exportInitialContent" @close="exportOpen = false" />
    <SettingsModal v-if="settingsOpen" @close="settingsOpen = false" />
    <NewBookModal v-if="newBookOpen" @close="newBookOpen = false" />
    <MoveChapterModal v-if="moveChapterTarget" :chapter="moveChapterTarget" @close="moveChapterTarget = null" />
    <MoveVolumeModal v-if="moveVolumeTarget" :volume="moveVolumeTarget" @close="moveVolumeTarget = null" />
    <CommandPalette v-if="commandOpen" @close="commandOpen = false" @action="onPaletteAction" />
    <ShortcutsHelp v-if="helpOpen" @close="helpOpen = false" />
  </div>
</template>

<style scoped>
.writer {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  overflow: hidden;
  animation: soft-fade-in 220ms var(--ease-out) both;
}

.writer-top {
  flex: none;
  height: var(--topbar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 14px 0 10px;
  background: var(--panel-sheen), var(--bg-panel);
  border-bottom: 1px solid var(--border);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.02), 0 8px 24px rgba(0, 0, 0, 0.08);
  z-index: 5;
}

.top-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}

.book-id {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
}

.book-title-input {
  width: min(260px, 32vw);
  height: 25px;
  padding: 0 6px;
  margin-left: -6px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--text-strong);
  font-size: var(--fs-14);
  font-weight: 600;
  letter-spacing: 0.03em;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.book-title-input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
}

.book-title-input:focus::placeholder {
  color: transparent;
}

.book-title-input:hover {
  background: var(--bg-hover);
}

.book-title-input:focus {
  background: var(--bg-input);
  border-color: var(--border-focus);
}

.book-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 1px;
  padding-left: 0;
  min-width: 0;
}

.status-pick {
  height: 18px;
  padding: 0 4px 0 7px;
  gap: 2px;
  cursor: pointer;
}

.status-select {
  appearance: none;
  -webkit-appearance: none;
  border: none;
  background: transparent;
  color: inherit;
  font-size: 10.5px;
  font-family: inherit;
  line-height: 16px;
  padding: 0 3px 0 0;
  cursor: pointer;
  outline: none;
}

.status-select option {
  background: var(--bg-elevated);
  color: var(--text-strong);
}

.book-sub .badge.archived {
  height: 18px;
  padding: 0 6px;
  font-size: 10.5px;
}

.meta-text {
  font-size: 10.5px;
  color: var(--text-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-center {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
}

.mode-switch {
  height: 32px;
}

.seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border-radius: 7px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  transition:
    background-color var(--dur-fast) linear,
    color var(--dur-fast) linear,
    box-shadow var(--dur-base) var(--ease-out);
}

.seg-btn:hover {
  color: var(--text-strong);
}

.seg-btn.active {
  background: var(--bg-active);
  color: var(--text-strong);
  box-shadow: var(--shadow-1), inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.top-btn {
  height: 32px;
  padding: 0 10px;
  font-size: var(--fs-12);
}

.top-right {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1px;
  min-width: 0;
}

.cmd-trigger {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 5px 0 9px;
  margin-right: 4px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg-input) 72%, transparent);
  color: var(--text-muted);
  font-size: var(--fs-12);
  transition:
    border-color var(--dur-fast) linear,
    color var(--dur-fast) linear,
    background-color var(--dur-fast) linear;
}

.cmd-trigger:hover {
  border-color: var(--border-focus);
  background: var(--bg-hover);
  color: var(--text-strong);
}

.cmd-trigger-text {
  line-height: 1;
}

.cmd-trigger-kbd {
  height: 20px;
  padding: 0 5px;
  font-size: 10px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--bg-elevated) 80%, transparent);
}

.style-anchor {
  position: relative;
  flex: none;
  display: inline-flex;
}

.aa-btn {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  font-family: Georgia, 'Times New Roman', serif;
}

.top-right .icon-btn.active {
  color: var(--accent-strong);
  background: var(--accent-soft);
}

.top-sep {
  width: 1px;
  height: 16px;
  background: var(--border);
  margin: 0 5px;
  flex: none;
}

.writer-body {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  align-items: stretch;
  position: relative;
}

.focus-exit {
  position: absolute;
  top: 12px;
  right: 14px;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--bg-elevated) 86%, transparent);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: var(--fs-11);
  opacity: 0.25;
  backdrop-filter: blur(8px);
  box-shadow: var(--shadow-1);
  transition:
    opacity var(--dur-fast) linear,
    color var(--dur-fast) linear,
    transform var(--dur-fast) var(--ease-lift),
    border-color var(--dur-fast) linear;
  animation: soft-fade-in 240ms var(--ease-out) both;
}

.focus-exit:hover,
.focus-exit:focus-visible {
  opacity: 1;
  color: var(--text-strong);
  border-color: var(--border-strong);
  transform: translateY(-1px);
}

.drop-overlay {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--bg-app) 78%, transparent);
  pointer-events: none;
}

.drop-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 34px 46px;
  border-radius: 16px;
  border: 1.5px dashed var(--border-focus);
  background: var(--bg-elevated);
  color: var(--accent-strong);
  box-shadow: var(--shadow-lg);
}

.drop-card strong {
  font-size: var(--fs-14);
  font-weight: 500;
  color: var(--text-strong);
}

.drop-card span {
  font-size: var(--fs-12);
  color: var(--text-muted);
}

@media (max-width: 1240px) {
  .hide-narrow {
    display: none;
  }
  .top-btn {
    padding: 0 8px;
  }
  .seg-btn {
    padding: 0 8px;
  }
  .cmd-trigger {
    width: 30px;
    padding: 0;
    justify-content: center;
    margin-right: 1px;
    background: transparent;
    border-color: transparent;
  }
  .cmd-trigger:hover {
    border-color: var(--border);
  }
}

@media (max-width: 1000px) {
  .meta-text {
    display: none;
  }
}
</style>