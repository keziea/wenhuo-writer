<script setup lang="ts">
/**
 * 服务需求：REQ-067、REQ-073；对应功能：FEAT-054、FEAT-060（写作页快速跳转与命令面板，含高对比文本光标、主题标准形文本指针与占位符对比度；ADR-0016、ADR-0017、ADR-0018）
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useAppStore } from '../stores/app';
import { modalStack } from '../utils/modalStack';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void; (e: 'action', id: string): void }>();
const store = useAppStore();

const query = ref('');
const active = ref(0);
const inputRef = ref<HTMLInputElement | null>(null);
const listRef = ref<HTMLElement | null>(null);
const modalId = Symbol('command-palette');

interface PaletteItem {
  id: string;
  group: string;
  title: string;
  hint?: string;
  icon: string;
  keywords?: string;
  run: () => void | Promise<void>;
}

function bookLabel() {
  const t = store.currentBook?.info.title?.trim();
  return t ? `《${t}》` : '未命名书稿';
}

const items = computed<PaletteItem[]>(() => {
  const out: PaletteItem[] = [];
  const action = (
    id: string,
    title: string,
    hint: string,
    icon: string,
    run: () => void | Promise<void>,
    keywords = ''
  ) => {
    out.push({ id: `act:${id}`, group: '快捷动作', title, hint, icon, keywords: `${keywords} ${title}`, run });
  };

  action('mode-preview', '切换：轻预览', '所见即所得的正文编辑', 'eye', () => store.setEditorMode('preview'), '正文 预览');
  action('mode-source', '切换：Markdown 源码', '直接编辑标准 Markdown', 'code', () => store.setEditorMode('source'), '源码 markdown');
  action('mode-outline', '切换：本章章纲', '写当前这一章的大纲', 'outline', () => store.setEditorMode('outline'), '章纲 大纲');
  action('mode-volume-outline', '切换：本卷卷纲', '写当前这一卷的大纲', 'folder', () => store.setEditorMode('volume-outline'), '卷纲 大纲');
  action(
    'toggle-focus',
    store.focusMode ? '退出专注模式' : '进入专注模式',
    store.focusMode ? '回到完整写作页' : '只留纸页，安心写字',
    'focus',
    () => store.toggleFocusMode(),
    '专注 全屏'
  );
  action('open-export', '导出书稿或大纲', 'Markdown / TXT / EPUB / HTML，支持整书、按卷、按章', 'export', () => emit('action', 'open-export'), '导出 大纲');
  action('open-snapshot', '版本快照', '查看、创建与回滚当前章快照', 'history', () => emit('action', 'open-snapshot'), '快照 历史 回滚');
  action('open-replace', '全书检索与替换', '跨章节查找与替换文字', 'replace', () => emit('action', 'open-replace'), '搜索 替换');
  action('save-now', '立即保存', '把当前内容写入本地 Markdown', 'save', () => store.saveNow(), '保存');
  action('new-chapter', '在当前卷新增一章', '新章节会排在当前卷末尾', 'plus', () => emit('action', 'new-chapter'), '新建 添加 章节');
  action('new-volume', '新增一卷', '新建卷并自动带一章', 'plus', () => emit('action', 'new-volume'), '新建 添加 卷');
  action('open-settings', '打开设置', '主题、排版、快捷键与备份', 'settings', () => emit('action', 'open-settings'), '偏好 主题 字体');
  action('open-help', '快捷键与写作小贴士', '常用按键一页速查', 'info', () => emit('action', 'open-help'), '帮助 快捷键');
  action('back-shelf', '返回书架', '自动保存后回到书架', 'arrow-left', () => emit('action', 'back-shelf'), '书架 关闭书稿');

  const b = store.currentBook;
  if (!b) return out;

  for (let vi = 0; vi < b.volumes.length; vi++) {
    const v = b.volumes[vi];
    const volName = v.title ? `第${vi + 1}卷 · ${v.title}` : `第${vi + 1}卷`;
    out.push({
      id: `vol:${v.id}`,
      group: '卷纲',
      title: `${volName} · 卷纲`,
      hint: v.hasOutline ? `已写 ${v.outlineWordCount || 0} 字` : '尚未写卷纲',
      icon: 'folder',
      keywords: `卷纲 大纲 volume outline 第${vi + 1}卷 ${v.title || ''}`,
      run: async () => {
        await store.openVolumeOutline(v.id);
      },
    });
  }

  const seen = new Set<string>();
  for (let vi = 0; vi < b.volumes.length; vi++) {
    const v = b.volumes[vi];
    const volName = v.title ? `第${vi + 1}卷 · ${v.title}` : `第${vi + 1}卷`;
    const list = b.chapters.filter((c) => c.volumeId === v.id);
    for (let ci = 0; ci < list.length; ci++) {
      const c = list[ci];
      seen.add(c.id);
      out.push({
        id: `ch:${c.id}`,
        group: '跳转到章节',
        title: `第${ci + 1}章${c.title ? ` · ${c.title}` : ''}`,
        hint: `${volName} · ${c.wordCount || 0} 字${c.hasOutline ? ' · 已写章纲' : ''}${c.id === store.currentChapterId ? ' · 当前' : ''}`,
        icon: 'file',
        keywords: `第${vi + 1}卷 第${ci + 1}章 ${v.title || ''} ${c.title || ''} ${c.wordCount || 0}字 章节 跳转`,
        run: async () => {
          await store.selectChapter(c.id);
        },
      });
    }
  }
  // 兜底：不在任何已列卷中的章节也允许跳转
  const rest = b.chapters.filter((c) => !seen.has(c.id));
  for (let ci = 0; ci < rest.length; ci++) {
    const c = rest[ci];
    out.push({
      id: `ch:${c.id}`,
      group: '跳转到章节',
      title: `${c.title || `未归卷章节 ${ci + 1}`}`,
      hint: `${c.wordCount || 0} 字${c.hasOutline ? ' · 已写章纲' : ''}`,
      icon: 'file',
      keywords: `${c.title || ''} ${c.wordCount || 0}字`,
      run: async () => {
        await store.selectChapter(c.id);
      },
    });
  }
  return out;
});

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  if (!q) return items.value;
  const tokens = q.split(/\s+/).filter(Boolean);
  return items.value.filter((it) => {
    const hay = `${it.group} ${it.title} ${it.hint || ''} ${it.keywords || ''}`.toLowerCase();
    return tokens.every((t) => hay.includes(t));
  });
});

const grouped = computed(() => {
  const groups: { name: string; entries: { item: PaletteItem; index: number }[] }[] = [];
  const map = new Map<string, { item: PaletteItem; index: number }[]>();
  filtered.value.forEach((item, index) => {
    let arr = map.get(item.group);
    if (!arr) {
      arr = [];
      map.set(item.group, arr);
      groups.push({ name: item.group, entries: arr });
    }
    arr.push({ item, index });
  });
  return groups;
});

const activeId = computed(() => filtered.value[active.value]?.id || '');

function scrollActiveIntoView() {
  void nextTick(() => {
    const el = listRef.value?.querySelector<HTMLElement>('.palette-item.active');
    el?.scrollIntoView({ block: 'nearest' });
  });
}

watch(query, () => {
  active.value = 0;
  scrollActiveIntoView();
});

watch(
  () => filtered.value.length,
  (len) => {
    if (active.value >= len) active.value = Math.max(0, len - 1);
  }
);

function move(delta: number) {
  const len = filtered.value.length;
  if (!len) return;
  active.value = (active.value + delta + len) % len;
  scrollActiveIntoView();
}

async function runItem(item: PaletteItem | undefined) {
  if (!item) return;
  emit('close');
  try {
    await item.run();
  } catch (_) {
    // 各个具体动作自行提示错误
  }
}

function onInputKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    move(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    move(-1);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    void runItem(filtered.value[active.value]);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    emit('close');
  }
}

function onWindowEsc(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  if (modalStack[modalStack.length - 1] !== modalId) return;
  e.preventDefault();
  e.stopPropagation();
  emit('close');
}

onMounted(async () => {
  modalStack.push(modalId);
  window.addEventListener('keydown', onWindowEsc, true);
  await nextTick();
  inputRef.value?.focus();
  scrollActiveIntoView();
});

onBeforeUnmount(() => {
  const idx = modalStack.indexOf(modalId);
  if (idx >= 0) modalStack.splice(idx, 1);
  window.removeEventListener('keydown', onWindowEsc, true);
});
</script>

<template>
  <Teleport to="body">
    <div class="palette-backdrop" @mousedown.self="emit('close')">
      <section class="palette-panel" role="dialog" aria-modal="true" aria-label="快速跳转与命令">
        <header class="palette-head">
          <Icon name="search" :size="17" />
          <input
            ref="inputRef"
            v-model="query"
            class="palette-input"
            type="text"
            placeholder="搜索章节、卷纲，或输入动作（如：导出、专注、卷纲）"
            aria-label="搜索章节或命令"
            spellcheck="false"
            @keydown="onInputKeydown"
          />
          <span class="kbd palette-kbd">Esc</span>
        </header>

        <div ref="listRef" class="palette-list">
          <template v-if="filtered.length">
            <div v-for="group in grouped" :key="group.name" class="palette-group">
              <div class="palette-group-title">{{ group.name }}</div>
              <button
                v-for="entry in group.entries"
                :key="entry.item.id"
                class="palette-item"
                :class="{ active: entry.index === active }"
                type="button"
                @mousedown.prevent
                @mouseenter="active = entry.index"
                @click="runItem(entry.item)"
              >
                <span class="palette-icon"><Icon :name="entry.item.icon" :size="16" /></span>
                <span class="palette-copy">
                  <strong>{{ entry.item.title }}</strong>
                  <small v-if="entry.item.hint">{{ entry.item.hint }}</small>
                </span>
                <Icon v-if="entry.index === active" name="chevron-right" :size="14" class="palette-go" />
              </button>
            </div>
          </template>
          <div v-else class="palette-empty">
            <Icon name="search" :size="22" />
            <strong>没有找到匹配的章节或命令</strong>
            <span>试试只输入书名、卷名、章名或「导出 / 专注 / 卷纲」这类关键词。</span>
          </div>
        </div>

        <footer class="palette-foot">
          <span><span class="kbd">↑</span><span class="kbd">↓</span> 选择</span>
          <span><span class="kbd">Enter</span> 打开</span>
          <span><span class="kbd">Esc</span> 关闭</span>
          <span class="palette-book">{{ bookLabel() }}</span>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 400;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 11vh 16px 24px;
  background: rgba(8, 6, 4, 0.46);
  backdrop-filter: blur(3px);
  animation: palette-fade 140ms linear both;
}

.palette-panel {
  width: min(660px, 100%);
  max-height: min(68vh, 620px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg), 0 0 0 1px rgba(255, 255, 255, 0.03) inset;
  animation: palette-in 180ms var(--ease-out) both;
}

@keyframes palette-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes palette-in {
  from { opacity: 0; transform: translateY(-8px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.palette-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 54px;
  padding: 0 16px;
  border-bottom: 1px solid var(--border);
  color: var(--text-muted);
}

.palette-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-strong);
  font-size: var(--fs-14);
  font-family: inherit;
}

.palette-input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
}

.palette-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 8px 10px;
}

.palette-group + .palette-group {
  margin-top: 4px;
}

.palette-group-title {
  padding: 7px 10px 5px;
  color: var(--text-faint);
  font-size: var(--fs-11);
  letter-spacing: 0.08em;
}

.palette-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
  text-align: left;
  color: var(--text);
  transition: background-color var(--dur-fast) linear, border-color var(--dur-fast) linear;
}

.palette-item.active {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 26%, transparent);
}

.palette-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--bg-hover);
  color: var(--text-muted);
}

.palette-item.active .palette-icon {
  background: color-mix(in srgb, var(--accent) 18%, var(--bg-panel));
  color: var(--accent-strong);
}

.palette-copy {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.palette-copy strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--fs-13);
  font-weight: 550;
  color: var(--text-strong);
}

.palette-copy small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-muted);
  font-size: var(--fs-11);
}

.palette-go {
  flex: none;
  color: var(--accent-strong);
}

.palette-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 40px 24px 44px;
  text-align: center;
  color: var(--text-muted);
}

.palette-empty strong {
  color: var(--text-strong);
  font-size: var(--fs-13);
  font-weight: 550;
}

.palette-empty span {
  font-size: var(--fs-12);
  line-height: 1.6;
}

.palette-foot {
  flex: none;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg-panel) 72%, transparent);
  color: var(--text-faint);
  font-size: var(--fs-11);
}

.palette-foot .kbd {
  margin-right: 2px;
}

.palette-book {
  margin-left: auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 180px;
}

.palette-kbd {
  flex: none;
}

@media (prefers-reduced-motion: reduce) {
  .palette-backdrop,
  .palette-panel {
    animation: none;
  }
}
</style>