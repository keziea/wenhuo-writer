<script setup lang="ts">
/**
 * 服务需求：REQ-001 → REQ-013、REQ-020、REQ-049、REQ-062、REQ-069、REQ-070、REQ-071、REQ-073、REQ-074；对应功能：FEAT-001 → FEAT-007、FEAT-019 → FEAT-023、FEAT-025、FEAT-039、FEAT-043、FEAT-049、FEAT-056、FEAT-057、FEAT-058、FEAT-060、FEAT-061；依据：ADR-0013、ADR-0014、ADR-0016、ADR-0017、ADR-0018、ADR-0019
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { api, type BookStatus, type BookSummary } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { statusLabel } from '../utils/format';
import { DEFAULT_SHORTCUT_MAP, normalizeShortcutEvent, shortcutCaptureState } from '../utils/shortcuts';
import VirtualBookGrid from './VirtualBookGrid.vue';
import NewBookModal from './NewBookModal.vue';
import BookMetaModal from './BookMetaModal.vue';
import SettingsModal from './SettingsModal.vue';
import DataTransferModal from './DataTransferModal.vue';
import AiTemplateModal from './AiTemplateModal.vue';
import WritingStatsModal from './WritingStatsModal.vue';
import ContextMenu, { type MenuEntry } from './ContextMenu.vue';
import Icon from './Icon.vue';
import BrandMark from './BrandMark.vue';

const store = useAppStore();
const toast = useToastStore();

const search = ref('');
const statusFilter = ref<'all' | BookStatus>('all');
const tagFilter = ref('all');
const sortBy = ref<'recent' | 'created' | 'words' | 'title'>('recent');
const archiveMode = ref(false);
const showNewBook = ref(false);
const showSettings = ref(false);
const showDataTransfer = ref(false);
const showAiTemplate = ref(false);
const showStats = ref(false);
const metaModal = ref<{ book: BookSummary; focus: 'title' | 'status' | 'tags' | 'all' } | null>(null);
const menu = ref<{ x: number; y: number; book: BookSummary; items: MenuEntry[] } | null>(null);

function onShelfKeydown(e: KeyboardEvent) {
  if (shortcutCaptureState.active || e.defaultPrevented) return;
  if (showNewBook.value || showSettings.value || showDataTransfer.value || showAiTemplate.value || showStats.value || metaModal.value || menu.value) return;
  const combo = normalizeShortcutEvent(e);
  if (!combo) return;
  const map = store.settings.shortcuts || DEFAULT_SHORTCUT_MAP;
  const action = Object.keys(map).find((id) => map[id] === combo);
  if (!action) return;
  if (action === 'new-book') {
    e.preventDefault();
    showNewBook.value = true;
  } else if (action === 'open-settings') {
    e.preventDefault();
    showSettings.value = true;
  }
}

let focusTimer: number | null = null;

function onWindowFocus() {
  if (showNewBook.value || showSettings.value || showDataTransfer.value || showAiTemplate.value || showStats.value || metaModal.value || menu.value) return;
  if (focusTimer !== null) window.clearTimeout(focusTimer);
  focusTimer = window.setTimeout(() => {
    focusTimer = null;
    if (!menu.value && !showNewBook.value && !metaModal.value) void store.refreshBooks();
  }, 250);
}

onMounted(() => {
  if (!store.bootstrapped && !store.booting) void store.bootstrap();
  window.addEventListener('keydown', onShelfKeydown);
  // 从资源管理器等外部位置回到文火时自动刷新书架：外部删掉的书稿文件夹/残留记录会自动清理
  window.addEventListener('focus', onWindowFocus);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onShelfKeydown);
  window.removeEventListener('focus', onWindowFocus);
  if (focusTimer !== null) window.clearTimeout(focusTimer);
});

const activeBooks = computed(() => store.books.filter((b) => !b.archived));
const archivedBooks = computed(() => store.books.filter((b) => b.archived));
const pool = computed(() => (archiveMode.value ? archivedBooks.value : activeBooks.value));

const statusCounts = computed(() => {
  const counts: Record<string, number> = { all: pool.value.length, serializing: 0, paused: 0, completed: 0 };
  for (const b of pool.value) counts[b.status] = (counts[b.status] || 0) + 1;
  return counts;
});

const allTags = computed(() => {
  const set = new Set<string>();
  for (const b of pool.value) for (const t of b.tags) set.add(t);
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
});

const filteredBooks = computed(() => {
  const q = search.value.trim().toLowerCase();
  let list = pool.value.filter((b) => {
    if (statusFilter.value !== 'all' && b.status !== statusFilter.value) return false;
    if (tagFilter.value !== 'all' && !b.tags.includes(tagFilter.value)) return false;
    if (q) {
      const hay = `${b.title || '未命名书稿'} ${b.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  list = [...list].sort((a, b) => {
    if (sortBy.value === 'recent') return Date.parse(b.lastEditedAt) - Date.parse(a.lastEditedAt);
    if (sortBy.value === 'created') return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    if (sortBy.value === 'words') return b.totalWords - a.totalWords;
    return (a.title || '未命名书稿').localeCompare(b.title || '未命名书稿', 'zh-CN');
  });
  return list;
});

const lastBook = computed(() => {
  const id = store.settings.lastOpenedBookId;
  if (!id) return null;
  return store.books.find((b) => b.id === id && !b.archived) || null;
});

const hasActiveFilters = computed(() => !!search.value.trim() || statusFilter.value !== 'all' || tagFilter.value !== 'all');

watch(archiveMode, () => {
  statusFilter.value = 'all';
  tagFilter.value = 'all';
});

watch(allTags, (tags) => {
  if (tagFilter.value !== 'all' && !tags.includes(tagFilter.value)) tagFilter.value = 'all';
});

function resetFilters() {
  search.value = '';
  statusFilter.value = 'all';
  tagFilter.value = 'all';
}

function openMenu(payload: { book: BookSummary; x: number; y: number }) {
  const b = payload.book;
  const items: MenuEntry[] = [
    { id: 'open', label: '打开书稿', icon: 'book' },
    { id: 'rename', label: '重命名', icon: 'edit' },
    { id: 'cover', label: '更换封面', icon: 'image' },
    { id: 'status', label: '修改状态', icon: 'tag' },
    { id: 'backup', label: '备份', icon: 'archive' },
    { id: 'tags', label: '编辑标签', icon: 'tag' },
    b.archived
      ? { id: 'restore', label: '从归档恢复', icon: 'restore', separatorBefore: true }
      : { id: 'archive', label: '归档到归档区', icon: 'archive', separatorBefore: true },
    { id: 'delete', label: '删除', icon: 'trash', danger: true, separatorBefore: true },
  ];
  menu.value = { ...payload, items };
}

async function handleMenu(id: string) {
  const ctx = menu.value;
  if (!ctx) return;
  const book = ctx.book;
  menu.value = null;
  try {
    if (id === 'open') {
      if (book.broken) {
        toast.error('这本书稿的元数据无法读取，请右键删除或从备份恢复');
        return;
      }
      await store.openBookById(book.id);
    } else if (id === 'rename') {
      metaModal.value = { book, focus: 'title' };
    } else if (id === 'status') {
      metaModal.value = { book, focus: 'status' };
    } else if (id === 'tags') {
      metaModal.value = { book, focus: 'tags' };
    } else if (id === 'cover') {
      const state = await api.chooseCover(book.id);
      if (state) {
        await store.refreshBooks();
        toast.success('封面已更新');
      }
    } else if (id === 'backup') {
      const res = await api.backupBook(book.id);
      if (res) toast.success('备份包已生成');
    } else if (id === 'archive' || id === 'restore') {
      await api.setArchived(book.id, id === 'archive');
      await store.refreshBooks();
      toast.success(id === 'archive' ? '已移入归档区，可随时恢复' : '已恢复到书架');
    } else if (id === 'delete') {
      const res = await api.deleteBook(book.id);
      if (res.deleted) {
        await store.refreshBooks();
        toast.success(
          res.missing
            ? '书稿文件夹已不存在，已从书架移除记录'
            : res.permanent
              ? '书稿文件夹已永久删除'
              : '书稿文件夹已移入系统回收站'
        );
      }
    }
  } catch (err) {
    // 删除失败时也刷新一次书架，确保登记已变化/已清理的卡片不会继续卡在界面上
    if (id === 'delete') await store.refreshBooks();
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function handleImport() {
  try {
    const state = await api.importBook();
    if (!state) return;
    await store.refreshBooks();
    toast.success('书稿已导入');
    await store.openBookById(state.info.id);
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function onMetaSaved() {
  await store.refreshBooks();
  toast.success('书稿信息已更新');
}

function emptyTitle(): string {
  if (archiveMode.value) return '归档区还是空的';
  if (!store.books.length) return '书架还没有书稿';
  if (hasActiveFilters.value) return '没有找到匹配的书稿';
  return '这里还没有书稿';
}

function emptyDesc(): string {
  if (archiveMode.value) return '右键书稿选择「归档到归档区」，书稿不会被删除，随时可以恢复继续写。';
  if (!store.books.length) return '点击「开新书」建立第一本书稿。书名可以留空，封面、模板与保存位置也都可以跳过。';
  if (hasActiveFilters.value) return '换一个关键词，或清空筛选条件再看看。';
  return '点击「开新书」建立一本新的书稿。';
}
</script>

<template>
  <div class="shelf">
    <header class="shelf-top">
      <div class="brand">
        <BrandMark :size="48" />
        <div class="brand-copy">
          <div class="brand-name-row">
            <h1>文火</h1>
            <span class="brand-slogan">慢火熬字，长夜有灯</span>
          </div>
          <div class="brand-title-row">
            <span class="brand-section">{{ archiveMode ? '归档区' : '书架' }}</span>
            <span class="brand-count">{{ archiveMode ? archivedBooks.length : activeBooks.length }}</span>
            <p>{{ archiveMode ? '归档不删除，随时恢复继续写' : '本地离线写作 · 书稿保存在你自己的文件夹' }}</p>
          </div>
        </div>
      </div>

      <div class="top-actions">
        <button v-if="lastBook && !archiveMode" class="resume-chip" type="button" @click="store.openBookById(lastBook.id)">
          <Icon name="feather" :size="14" />
          <span class="resume-label">继续写</span>
          <span class="resume-name">{{ lastBook.title || '未命名书稿' }}</span>
        </button>
        <div class="search-box">
          <Icon name="search" :size="16" />
          <input v-model="search" type="text" :placeholder="archiveMode ? '搜索归档书稿' : '搜索书名或标签'" aria-label="搜索书稿" />
          <button v-if="search" class="clear-search" type="button" title="清空搜索" @click="search = ''">
            <Icon name="x" :size="13" />
          </button>
        </div>
        <button class="btn btn-ghost" type="button" title="写作统计：每天净写了多少字、每天写了多长时间、一共写了多少字" data-testid="open-writing-stats-shelf" @click="showStats = true">
          <Icon name="history" :size="16" /><span class="hide-narrow">写作统计</span>
        </button>
        <button class="btn btn-ghost" type="button" title="导出完整 AI 书稿模板给任意 AI 写作，或导入 AI 按模板写好的书稿" data-testid="open-ai-template" @click="showAiTemplate = true">
          <Icon name="spark" :size="16" /><span class="hide-narrow">AI 书稿模板</span>
        </button>
        <button class="btn btn-ghost" type="button" title="导出或导入全部书稿与设置（换机、重装、刷机）" @click="showDataTransfer = true">
          <Icon name="archive" :size="16" /><span class="hide-narrow">数据迁移</span>
        </button>
        <button class="btn btn-ghost" type="button" title="从已有书稿文件夹导入单本书稿" @click="handleImport">
          <Icon name="import" :size="16" /><span class="hide-narrow">导入书稿</span>
        </button>
        <button class="btn btn-primary" type="button" @click="showNewBook = true">
          <Icon name="plus" :size="16" />开新书
        </button>
        <button class="icon-btn" type="button" title="设置" @click="showSettings = true">
          <Icon name="settings" :size="18" />
        </button>
      </div>
    </header>

    <div class="shelf-tools">
      <div class="tools-left">
        <div class="status-tabs" role="tablist" aria-label="按状态筛选">
          <button
            v-for="item in ([
              { id: 'all', label: archiveMode ? '全部归档' : '全部' },
              { id: 'serializing', label: '连载' },
              { id: 'paused', label: '搁置' },
              { id: 'completed', label: '完结' },
            ] as const)"
            :key="item.id"
            class="chip"
            :class="{ active: statusFilter === item.id }"
            type="button"
            role="tab"
            :aria-selected="statusFilter === item.id"
            @click="statusFilter = item.id"
          >
            {{ item.label }}<span class="chip-count">{{ statusCounts[item.id] || 0 }}</span>
          </button>
        </div>
        <select v-if="allTags.length" v-model="tagFilter" class="select tag-select" aria-label="按标签筛选">
          <option value="all">全部标签</option>
          <option v-for="tag in allTags" :key="tag" :value="tag">{{ tag }}</option>
        </select>
      </div>

      <div class="tools-right">
        <span class="result-count">{{ filteredBooks.length }} 本</span>
        <select v-model="sortBy" class="select sort-select" aria-label="排序方式">
          <option value="recent">最近更新</option>
          <option value="created">创建时间</option>
          <option value="words">总字数</option>
          <option value="title">书名</option>
        </select>
        <div class="segmented view-toggle" aria-label="视图切换">
          <button type="button" :class="{ active: store.settings.shelfView === 'card' }" title="卡片视图" @click="store.setShelfView('card')">
            <Icon name="grid" :size="14" /><span>卡片</span>
          </button>
          <button type="button" :class="{ active: store.settings.shelfView === 'list' }" title="列表视图" @click="store.setShelfView('list')">
            <Icon name="list" :size="14" /><span>列表</span>
          </button>
        </div>
        <button class="btn archive-btn" :class="{ 'btn-soft': archiveMode }" type="button" @click="archiveMode = !archiveMode">
          <Icon :name="archiveMode ? 'arrow-left' : 'archive'" :size="15" />
          {{ archiveMode ? '返回书架' : '归档区' }}
          <span v-if="!archiveMode && archivedBooks.length" class="archive-count">{{ archivedBooks.length }}</span>
        </button>
      </div>
    </div>

    <main class="shelf-main">
      <div v-if="store.booting" class="shelf-loading">
        <Icon name="clock" :size="20" class="spin" />
        <span>正在整理书架…</span>
      </div>
      <div v-else-if="store.bootError" class="empty-state">
        <Icon name="warning" :size="28" />
        <div class="empty-title">无法读取本地书库</div>
        <div class="empty-desc">{{ store.bootError }}</div>
        <button class="btn" type="button" @click="store.bootstrap()">重试</button>
      </div>
      <VirtualBookGrid
        v-else-if="filteredBooks.length"
        :items="filteredBooks"
        :view="store.settings.shelfView"
        @open="store.openBookById($event.id)"
        @menu="openMenu"
      />
      <div v-else class="empty-state shelf-empty">
        <div class="empty-art" aria-hidden="true">
          <span class="sheet one" />
          <span class="sheet two" />
          <span class="sheet three"><Icon :name="archiveMode ? 'archive' : 'feather'" :size="28" /></span>
        </div>
        <div class="empty-title">{{ emptyTitle() }}</div>
        <div class="empty-desc">{{ emptyDesc() }}</div>
        <div class="empty-actions">
          <button v-if="hasActiveFilters" class="btn" type="button" @click="resetFilters">清空筛选</button>
          <button v-if="archiveMode" class="btn" type="button" @click="archiveMode = false">返回书架</button>
          <button v-if="!archiveMode" class="btn btn-primary" type="button" @click="showNewBook = true">
            <Icon name="plus" :size="16" />开新书
          </button>
          <button v-if="!archiveMode && !store.books.length" class="btn" type="button" @click="handleImport">
            <Icon name="import" :size="15" />导入已有书稿
          </button>
        </div>
      </div>
    </main>

    <footer class="shelf-foot">
      <span><Icon name="check" :size="13" /> 文火 · 全部书稿保存在本地 · 无联网 · 无 AI</span>
      <span>书架显示 {{ filteredBooks.length }} 本，共 {{ store.books.length }} 本</span>
    </footer>

    <NewBookModal v-if="showNewBook" @close="showNewBook = false" />
    <SettingsModal v-if="showSettings" @close="showSettings = false" />
    <DataTransferModal v-if="showDataTransfer" @close="showDataTransfer = false" />
    <AiTemplateModal v-if="showAiTemplate" @close="showAiTemplate = false" />
    <WritingStatsModal v-if="showStats" @close="showStats = false" />
    <BookMetaModal
      v-if="metaModal"
      :book="metaModal.book"
      :focus="metaModal.focus"
      @close="metaModal = null"
      @saved="onMetaSaved"
    />
    <ContextMenu v-if="menu" :x="menu.x" :y="menu.y" :items="menu.items" @select="handleMenu" @close="menu = null" />
  </div>
</template>

<style scoped>
.shelf {
  height: 100%;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(90% 52% at 84% -12%, var(--glow-a, var(--accent-softer)), transparent 62%),
    radial-gradient(70% 60% at 8% 112%, var(--glow-b, transparent), transparent 70%),
    var(--bg-shelf);
  position: relative;
  animation: soft-fade-in 240ms var(--ease-out) both;
}

.shelf-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 26px 34px 18px;
  flex: none;
  position: relative;
  background: var(--panel-sheen);
}

.shelf-top::after {
  content: '';
  position: absolute;
  left: 34px;
  right: 34px;
  bottom: 0;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--border) 12%, var(--border) 88%, transparent);
  opacity: 0.7;
  pointer-events: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.brand-copy {
  min-width: 0;
}

.brand-name-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.brand h1 {
  margin: 0;
  font-family: var(--font-editor);
  font-size: 27px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--text-strong);
  line-height: 1.15;
}

.brand-slogan {
  font-size: var(--fs-12);
  color: var(--text-faint);
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.brand-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  min-width: 0;
}

.brand-section {
  font-size: var(--fs-12);
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  white-space: nowrap;
}

.brand-count {
  font-size: var(--fs-12);
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.brand p {
  margin: 0;
  font-size: var(--fs-12);
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  padding-left: 8px;
  border-left: 1px solid var(--border);
  line-height: 1.3;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.resume-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  max-width: 230px;
  padding: 0 12px;
  border-radius: var(--radius-pill);
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
  transition:
    transform var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) linear,
    color var(--dur-fast) linear;
}

.resume-chip:hover {
  border-color: var(--border-strong);
  color: var(--text-strong);
}

.resume-chip:active {
  transform: scale(0.98);
}

.resume-label {
  color: var(--accent-strong);
  font-weight: 600;
}

.resume-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 236px;
  height: 36px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  background: var(--bg-input);
  border: 1px solid var(--border);
  color: var(--text-faint);
  transition:
    border-color var(--dur-fast) linear,
    background-color var(--dur-fast) linear,
    box-shadow var(--dur-base) var(--ease-out);
}

.search-box:focus-within {
  border-color: var(--border-focus);
  background: var(--bg-elevated);
  box-shadow: 0 0 0 3px var(--accent-softer);
}

.search-box input {
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: var(--text-strong);
  font-size: var(--fs-13);
}

.search-box input::placeholder {
  color: var(--text-placeholder, var(--text-faint));
}

.clear-search {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-muted);
  background: var(--bg-hover);
}

.shelf-tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 4px 34px 14px;
  flex: none;
}

.tools-left,
.tools-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.status-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
}

.chip-count {
  font-size: 10.5px;
  opacity: 0.65;
  margin-left: 1px;
  font-variant-numeric: tabular-nums;
}

.tag-select {
  width: 124px;
  height: 32px;
  font-size: var(--fs-12);
  background-position:
    calc(100% - 15px) 13px,
    calc(100% - 11px) 13px;
}

.result-count {
  font-size: var(--fs-12);
  color: var(--text-faint);
  white-space: nowrap;
  margin-right: 2px;
  font-variant-numeric: tabular-nums;
}

.sort-select {
  width: 118px;
  height: 32px;
  font-size: var(--fs-12);
  background-position:
    calc(100% - 15px) 13px,
    calc(100% - 11px) 13px;
}

.view-toggle {
  height: 34px;
}

.view-toggle button {
  height: 26px;
  padding: 0 9px;
}

.archive-btn {
  height: 34px;
  padding: 0 12px;
}

.archive-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--bg-hover);
  color: var(--text-muted);
  font-size: 10.5px;
}

.shelf-main {
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 30px;
  overflow: hidden;
}

.shelf-loading {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-muted);
  font-size: var(--fs-13);
}

.shelf-empty {
  height: 100%;
  padding-bottom: 90px;
}

.empty-art {
  position: relative;
  width: 112px;
  height: 96px;
  margin-bottom: 12px;
}

.empty-art .sheet {
  position: absolute;
  width: 64px;
  height: 82px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  background: var(--bg-panel);
  box-shadow: var(--shadow-1);
}

.empty-art .one {
  left: 8px;
  top: 12px;
  transform: rotate(-11deg);
  opacity: 0.5;
}

.empty-art .two {
  right: 8px;
  top: 10px;
  transform: rotate(9deg);
  opacity: 0.75;
}

.empty-art .three {
  left: 24px;
  top: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-strong);
  background: linear-gradient(155deg, var(--bg-elevated), var(--bg-panel));
}

.empty-actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
}

.shelf-foot {
  flex: none;
  height: 34px;
  padding: 0 34px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: var(--text-faint);
  font-size: var(--fs-11);
  border-top: 1px solid var(--border);
  background: color-mix(in srgb, var(--bg-shelf) 82%, transparent);
  backdrop-filter: blur(10px);
}

.shelf-foot span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.shelf-foot span :deep(.icon) {
  color: var(--green);
}

@media (max-width: 1320px) {
  .hide-narrow {
    display: none;
  }
  .resume-label {
    display: none;
  }
  .resume-chip {
    max-width: 150px;
  }
}

@media (max-width: 1180px) {
  .shelf-top,
  .shelf-tools {
    padding-left: 22px;
    padding-right: 22px;
  }
  .shelf-main {
    padding: 0 18px;
  }
  .resume-chip {
    display: none;
  }
  .search-box {
    width: 190px;
  }
}
</style>