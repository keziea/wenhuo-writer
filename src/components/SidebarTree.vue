<script setup lang="ts">
/**
 * 服务需求：REQ-018 → REQ-025、REQ-060、REQ-064、REQ-066、REQ-074；对应功能：FEAT-010 → FEAT-013、FEAT-024、FEAT-047、FEAT-051、FEAT-053、FEAT-061；依据：ADR-0019
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { api, type BookState, type Chapter, type Volume } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { formatDateTime } from '../utils/format';
import ContextMenu, { type MenuEntry } from './ContextMenu.vue';
import ConfirmModal from './ConfirmModal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{
  (e: 'move-chapter-request', chapter: Chapter): void;
  (e: 'move-volume-request', volume: Volume): void;
}>();

const store = useAppStore();
const toast = useToastStore();

interface VolumeRow {
  key: string;
  kind: 'volume';
  volume: Volume;
  volumeIndex: number;
  chapterCount: number;
  expanded: boolean;
}
interface ChapterRow {
  key: string;
  kind: 'chapter';
  chapter: Chapter;
  volume: Volume;
  volumeIndex: number;
  chapterIndex: number;
}
type TreeRow = VolumeRow | ChapterRow;

const expanded = reactive(new Set<string>());
const treeScroll = ref<HTMLElement | null>(null);
const scrollTop = ref(0);
const viewportHeight = ref(420);
const ROW_H = 36;
let resizeObserver: ResizeObserver | null = null;

const trashMode = ref(false);
const editingKey = ref<string | null>(null);
const editDraft = ref('');
const editOriginal = ref('');
const menu = ref<{ x: number; y: number; items: MenuEntry[] } | null>(null);
const pendingAction = ref<{ kind: 'chapter' | 'volume'; id: string; label: string; type: 'move' | 'copy' | 'delete'; volumeId?: string } | null>(null);

const dragging = ref<{ kind: 'volume' | 'chapter'; id: string; volumeId?: string } | null>(null);
const dropTarget = ref<{ key: string; position: 'before' | 'after' | 'inside' } | null>(null);
const confirmPurge = ref<{ kind: 'volume' | 'chapter'; id: string; label: string } | null>(null);

const book = computed(() => store.currentBook);

const chaptersByVolume = computed(() => {
  const map = new Map<string, Chapter[]>();
  for (const c of book.value?.chapters || []) {
    if (!map.has(c.volumeId)) map.set(c.volumeId, []);
    map.get(c.volumeId)!.push(c);
  }
  return map;
});

const rows = computed<TreeRow[]>(() => {
  const b = book.value;
  if (!b) return [];
  const out: TreeRow[] = [];
  b.volumes.forEach((v, vi) => {
    const chs = chaptersByVolume.value.get(v.id) || [];
    const isExpanded = expanded.has(v.id);
    out.push({
      key: `v:${v.id}`,
      kind: 'volume',
      volume: v,
      volumeIndex: vi,
      chapterCount: chs.length,
      expanded: isExpanded,
    });
    if (isExpanded) {
      chs.forEach((c, ci) => {
        out.push({
          key: `c:${c.id}`,
          kind: 'chapter',
          chapter: c,
          volume: v,
          volumeIndex: vi,
          chapterIndex: ci,
        });
      });
    }
  });
  return out;
});

const startIndex = computed(() => Math.max(0, Math.floor(scrollTop.value / ROW_H) - 6));
const endIndex = computed(() =>
  Math.min(rows.value.length, Math.ceil((scrollTop.value + viewportHeight.value) / ROW_H) + 6)
);
const visibleRows = computed(() => rows.value.slice(startIndex.value, endIndex.value));
const visibleStyle = computed(() => ({ transform: `translate3d(0, ${startIndex.value * ROW_H}px, 0)` }));

const selectedVolumeId = computed(() => {
  if (store.editorMode === 'volume-outline' && store.volumeOutlineVolumeId) return store.volumeOutlineVolumeId;
  return store.currentChapter?.volumeId || book.value?.volumes[0]?.id || null;
});
const trashCount = computed(() => {
  const t = book.value?.trash;
  if (!t) return 0;
  return t.volumes.length + t.chapters.length;
});

function volumeLabel(v: Volume, index: number) {
  return v.title ? `第${index + 1}卷 · ${v.title}` : `第${index + 1}卷`;
}
function chapterLabel(c: Chapter, index: number) {
  return c.title ? `第${index + 1}章 · ${c.title}` : `第${index + 1}章`;
}
function volumeLabelById(id: string, fallbackTitle?: string) {
  const idx = book.value?.volumes.findIndex((v) => v.id === id) ?? -1;
  if (idx >= 0) return volumeLabel(book.value!.volumes[idx], idx);
  return fallbackTitle || '未命名卷';
}

function updateViewport() {
  if (treeScroll.value) viewportHeight.value = treeScroll.value.clientHeight;
}
function onTreeScroll() {
  if (treeScroll.value) scrollTop.value = treeScroll.value.scrollTop;
}

watch(
  () => `${store.currentBookId || ''}::${book.value?.volumes.map((v) => v.id).join(',') || ''}`,
  () => {
    for (const v of book.value?.volumes || []) expanded.add(v.id);
    trashMode.value = false;
    scrollTop.value = 0;
    if (treeScroll.value) treeScroll.value.scrollTop = 0;
    void nextTick(updateViewport);
  },
  { immediate: true }
);

function toggleExpand(volumeId: string) {
  if (expanded.has(volumeId)) expanded.delete(volumeId);
  else expanded.add(volumeId);
}

function selectChapter(chapterId: string) {
  void store.selectChapter(chapterId);
}

function openMore(e: MouseEvent, row: TreeRow) {
  e.stopPropagation();
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const items: MenuEntry[] =
    row.kind === 'volume'
      ? [
          { id: 'rename', label: '设置卷名', icon: 'edit' },
          { id: 'volume-outline', label: '写本卷卷纲', icon: 'outline' },
          { id: 'add-chapter', label: '新增章节', icon: 'plus' },
          { id: 'move', label: '移动…', icon: 'move' },
          { id: 'copy', label: '复制本卷', icon: 'copy' },
          { id: 'delete', label: '删除本卷', icon: 'trash', danger: true, separatorBefore: true },
        ]
      : [
          { id: 'rename', label: '重命名', icon: 'edit' },
          { id: 'move', label: '移动到…', icon: 'move' },
          { id: 'copy', label: '复制本章', icon: 'copy' },
          { id: 'delete', label: '删除本章', icon: 'trash', danger: true, separatorBefore: true },
        ];
  menu.value = { x: rect.right - 180, y: rect.bottom + 5, items };
  pendingAction.value =
    row.kind === 'volume'
      ? { kind: 'volume', id: row.volume.id, label: volumeLabel(row.volume, row.volumeIndex), type: 'copy', volumeId: row.volume.id }
      : {
          kind: 'chapter',
          id: row.chapter.id,
          label: chapterLabel(row.chapter, row.chapterIndex),
          type: 'copy',
          volumeId: row.volume.id,
        };
}

function openRowContextMenu(e: MouseEvent, row: TreeRow) {
  const items: MenuEntry[] =
    row.kind === 'volume'
      ? [
          { id: 'rename', label: '设置卷名', icon: 'edit' },
          { id: 'volume-outline', label: '写本卷卷纲', icon: 'outline' },
          { id: 'add-chapter', label: '新增章节', icon: 'plus' },
          { id: 'move', label: '移动…', icon: 'move' },
          { id: 'copy', label: '复制本卷', icon: 'copy' },
          { id: 'delete', label: '删除本卷', icon: 'trash', danger: true, separatorBefore: true },
        ]
      : [
          { id: 'rename', label: '重命名', icon: 'edit' },
          { id: 'move', label: '移动到…', icon: 'move' },
          { id: 'copy', label: '复制本章', icon: 'copy' },
          { id: 'delete', label: '删除本章', icon: 'trash', danger: true, separatorBefore: true },
        ];
  menu.value = { x: e.clientX, y: e.clientY, items };
  pendingAction.value =
    row.kind === 'volume'
      ? { kind: 'volume', id: row.volume.id, label: volumeLabel(row.volume, row.volumeIndex), type: 'copy', volumeId: row.volume.id }
      : {
          kind: 'chapter',
          id: row.chapter.id,
          label: chapterLabel(row.chapter, row.chapterIndex),
          type: 'copy',
          volumeId: row.volume.id,
        };
}

async function handleMenuSelect(id: string) {
  const ctx = pendingAction.value;
  const rowMenu = menu.value;
  menu.value = null;
  if (!ctx || !rowMenu) return;
  if (id === 'rename') {
    const row = rows.value.find((r) => (ctx.kind === 'volume' ? r.kind === 'volume' && r.volume.id === ctx.id : r.kind === 'chapter' && r.chapter.id === ctx.id));
    if (row) beginEdit(row);
    return;
  }
  if (id === 'volume-outline' && ctx.kind === 'volume') {
    await store.openVolumeOutline(ctx.id);
    return;
  }
  try {
    if (id === 'add-chapter' && ctx.kind === 'volume') {
      await addChapter(ctx.id);
    } else if (id === 'move') {
      if (ctx.kind === 'volume') {
        const vol = book.value?.volumes.find((v) => v.id === ctx.id);
        if (vol) emit('move-volume-request', vol);
      } else {
        const ch = book.value?.chapters.find((c) => c.id === ctx.id);
        if (ch) emit('move-chapter-request', ch);
      }
    } else if (id === 'copy') {
      if (!store.currentBookId) return;
      const ok = await store.flushSave();
      if (!ok) return;
      if (ctx.kind === 'volume') {
        const res = await api.duplicateVolume(store.currentBookId, ctx.id);
        store.currentBook = res.state;
        expanded.add(res.volumeId);
        await store.selectChapter(res.chapterId);
        await store.refreshWritingStats();
        toast.success('已复制本卷');
      } else {
        const res = await api.duplicateChapter(store.currentBookId, ctx.id);
        store.currentBook = res.state;
        await store.selectChapter(res.chapterId);
        await store.refreshWritingStats();
        toast.success('已复制本章');
      }
    } else if (id === 'delete') {
      if (!store.currentBookId) return;
      const ok = await store.flushSave();
      if (!ok) return;
      const state =
        ctx.kind === 'volume'
          ? await api.deleteVolume(store.currentBookId, ctx.id)
          : await api.deleteChapter(store.currentBookId, ctx.id);
      await store.applyBookStateEnsureChapter(state);
      toast.info('已移入本书回收站，可在回收站恢复');
    }
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function beginEdit(row: TreeRow) {
  editingKey.value = row.key;
  editDraft.value = row.kind === 'volume' ? row.volume.title : row.chapter.title;
  editOriginal.value = editDraft.value;
  await nextTick();
  const input = treeScroll.value?.querySelector<HTMLInputElement>('.row-edit-input');
  input?.focus();
  input?.select();
}

async function commitEdit(row: TreeRow) {
  if (editingKey.value !== row.key) return;
  const nextTitle = editDraft.value.trim().slice(0, row.kind === 'volume' ? 120 : 150);
  editingKey.value = null;
  if (!store.currentBookId || nextTitle === editOriginal.value) return;
  try {
    const ok = await store.flushSave();
    if (!ok) return;
    const state =
      row.kind === 'volume'
        ? await api.updateVolume(store.currentBookId, row.volume.id, { title: nextTitle })
        : await api.updateChapter(store.currentBookId, row.chapter.id, { title: nextTitle });
    store.applyBookState(state);
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function cancelEdit() {
  editingKey.value = null;
}

function onEditEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  (e.target as HTMLInputElement).blur();
}

function onEditEsc(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  cancelEdit();
}

async function addChapter(volumeId: string) {
  try {
    expanded.add(volumeId);
    await store.addChapter(volumeId);
  } catch (err) {
    toast.error(`新增章节失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

async function addChapterCurrent() {
  const vid = selectedVolumeId.value;
  if (!vid) {
    await addVolume();
    return;
  }
  await addChapter(vid);
}

async function addVolume() {
  try {
    const res = await store.addVolume();
    if (res) {
      expanded.add(res.volumeId);
      toast.success('已新增一卷');
    }
  } catch (err) {
    toast.error(`新增卷失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

// ---------------- 拖拽 ----------------

function onDragStart(e: DragEvent, row: TreeRow) {
  if (editingKey.value === row.key) {
    e.preventDefault();
    return;
  }
  const payload =
    row.kind === 'volume'
      ? { kind: 'volume' as const, id: row.volume.id }
      : { kind: 'chapter' as const, id: row.chapter.id, volumeId: row.volume.id };
  dragging.value = payload;
  e.stopPropagation();
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/wenhuo-tree', JSON.stringify(payload));
  }
}

function onDragEnd() {
  dragging.value = null;
  dropTarget.value = null;
}

function onDragOverRow(e: DragEvent, row: TreeRow) {
  const drag = dragging.value;
  if (!drag) return;
  if (drag.kind === 'volume' && row.kind === 'chapter') return;
  e.preventDefault();
  e.stopPropagation();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const after = e.clientY > rect.top + rect.height / 2;
  if (drag.kind === 'chapter' && row.kind === 'volume') {
    dropTarget.value = { key: row.key, position: 'inside' };
  } else if (drag.kind === 'volume' && row.kind === 'volume' && drag.id === row.volume.id) {
    dropTarget.value = null;
  } else if (drag.kind === 'chapter' && row.kind === 'chapter' && drag.id === row.chapter.id) {
    dropTarget.value = null;
  } else {
    dropTarget.value = { key: row.key, position: after ? 'after' : 'before' };
  }
}

async function onDropOnRow(e: DragEvent, row: TreeRow) {
  const drag = dragging.value;
  if (!drag) return;
  const target = dropTarget.value;
  e.preventDefault();
  e.stopPropagation();
  dragging.value = null;
  dropTarget.value = null;
  if (!target || !store.currentBookId) return;
  try {
    const ok = await store.flushSave();
    if (!ok) return;
    if (drag.kind === 'volume') {
      if (row.kind !== 'volume') return;
      const list = (book.value?.volumes || []).filter((v) => v.id !== drag.id);
      const idx = list.findIndex((v) => v.id === row.volume.id);
      if (idx < 0) return;
      const targetIndex = target.position === 'after' ? idx + 1 : idx;
      const state = await api.moveVolume(store.currentBookId, drag.id, targetIndex);
      store.applyBookState(state);
    } else {
      if (target.position === 'inside' && row.kind === 'volume') {
        const list = (chaptersByVolume.value.get(row.volume.id) || []).filter((c) => c.id !== drag.id);
        const state = await api.moveChapter(store.currentBookId, drag.id, row.volume.id, list.length);
        expanded.add(row.volume.id);
        store.applyBookState(state);
      } else if (row.kind === 'chapter') {
        const list = (chaptersByVolume.value.get(row.volume.id) || []).filter((c) => c.id !== drag.id);
        let idx = list.findIndex((c) => c.id === row.chapter.id);
        if (idx < 0) return;
        if (target.position === 'after') idx += 1;
        const state = await api.moveChapter(store.currentBookId, drag.id, row.volume.id, idx);
        expanded.add(row.volume.id);
        store.applyBookState(state);
      }
    }
  } catch (err) {
    toast.error(`移动失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function rowDropClass(row: TreeRow) {
  if (!dropTarget.value || dropTarget.value.key !== row.key) return '';
  return `drop-${dropTarget.value.position}`;
}

// ---------------- 回收站 ----------------

async function restoreChapter(id: string) {
  if (!store.currentBookId) return;
  try {
    const res = await api.restoreChapter(store.currentBookId, id);
    store.currentBook = res.state;
    await store.selectChapter(res.chapterId);
    await store.refreshWritingStats();
    toast.success('章节已恢复');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function restoreVolume(id: string) {
  if (!store.currentBookId) return;
  try {
    const res = await api.restoreVolume(store.currentBookId, id);
    store.currentBook = res.state;
    expanded.add(res.volumeId);
    await store.applyBookStateEnsureChapter(res.state);
    toast.success('卷及其章节已恢复');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function doPurge() {
  const target = confirmPurge.value;
  if (!target || !store.currentBookId) return;
  confirmPurge.value = null;
  try {
    const state =
      target.kind === 'volume'
        ? await api.purgeVolume(store.currentBookId, target.id)
        : await api.purgeChapter(store.currentBookId, target.id);
    await store.applyBookStateEnsureChapter(state);
    toast.success('已彻底删除');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function toggleTrash() {
  trashMode.value = !trashMode.value;
}

defineExpose({ addVolume, addChapterCurrent, beginEditCurrent });

async function beginEditCurrent() {
  const id = store.currentChapterId;
  if (!id) return;
  const row = rows.value.find((r) => r.kind === 'chapter' && r.chapter.id === id);
  if (row) await beginEdit(row);
}

onMounted(() => {
  updateViewport();
  resizeObserver = new ResizeObserver(updateViewport);
  if (treeScroll.value) resizeObserver.observe(treeScroll.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
});
</script>

<template>
  <aside class="sidebar">
    <template v-if="!trashMode">
      <header class="side-head">
        <div class="side-title">
          <span>目录</span>
          <small>{{ book?.volumes.length || 0 }} 卷 · {{ book?.chapters.length || 0 }} 章</small>
        </div>
        <div class="side-actions">
          <button class="icon-btn sm" type="button" title="新增一卷" @click="addVolume"><Icon name="book" :size="15" /></button>
          <button class="icon-btn sm" type="button" title="当前卷新增一章" @click="addChapterCurrent"><Icon name="plus" :size="16" /></button>
          <button class="icon-btn sm" type="button" title="本书回收站" @click="toggleTrash"><Icon name="trash" :size="15" /></button>
        </div>
      </header>

      <div v-if="!rows.length" class="side-empty">
        <p>目录还是空的</p>
        <button class="btn btn-sm" type="button" @click="addVolume"><Icon name="plus" :size="14" />新增第一卷</button>
      </div>

      <div v-else ref="treeScroll" class="tree-scroll" @scroll.passive="onTreeScroll">
        <div class="tree-sizer" :style="{ height: `${rows.length * ROW_H}px` }">
          <div class="tree-visible" :style="visibleStyle">
            <template v-for="row in visibleRows" :key="row.key">
              <!-- 卷行 -->
              <div
                v-if="row.kind === 'volume'"
                class="tree-row volume-row"
                :class="{
                  'has-current': selectedVolumeId === row.volume.id,
                  'outline-active': store.editorMode === 'volume-outline' && store.volumeOutlineVolumeId === row.volume.id,
                  [rowDropClass(row)]: true,
                }"
                :draggable="editingKey !== row.key"
                @click="toggleExpand(row.volume.id)"
                @contextmenu.prevent="openRowContextMenu($event, row)"
                @dragstart="onDragStart($event, row)"
                @dragend="onDragEnd"
                @dragover="onDragOverRow($event, row)"
                @drop="onDropOnRow($event, row)"
              >
                <button class="chevron" type="button" :title="row.expanded ? '收起' : '展开'" @click.stop="toggleExpand(row.volume.id)">
                  <Icon :name="row.expanded ? 'chevron-down' : 'chevron-right'" :size="14" />
                </button>
                <template v-if="editingKey === row.key">
                  <input
                    v-model="editDraft"
                    class="row-edit-input"
                    placeholder="卷名（可留空）"
                    maxlength="120"
                    draggable="false"
                    @click.stop
                    @blur="commitEdit(row)"
                    @keydown.enter="onEditEnter"
                    @keydown.esc="onEditEsc"
                  />
                </template>
                <template v-else>
                  <span class="row-name volume-name" :class="{ untitled: !row.volume.title }" :title="volumeLabel(row.volume, row.volumeIndex)" @dblclick.stop="beginEdit(row)">
                    <span class="row-seq">第{{ row.volumeIndex + 1 }}卷</span>
                    <span v-if="row.volume.title" class="row-title">{{ row.volume.title }}</span>
                  </span>
                  <button class="row-edit icon-btn sm" type="button" title="设置卷名" aria-label="设置卷名" @click.stop="beginEdit(row)">
                    <Icon name="edit" :size="13" />
                  </button>
                  <button
                    class="row-outline-btn icon-btn sm"
                    :class="{
                      'has-outline': row.volume.hasOutline,
                      active: store.editorMode === 'volume-outline' && store.volumeOutlineVolumeId === row.volume.id,
                    }"
                    type="button"
                    :title="row.volume.hasOutline ? `本卷卷纲（已写 ${row.volume.outlineWordCount || 0} 字）` : '写本卷卷纲'"
                    aria-label="本卷卷纲"
                    @click.stop="store.openVolumeOutline(row.volume.id)"
                  >
                    <Icon name="outline" :size="13" />
                  </button>
                  <span class="row-count">{{ row.chapterCount }}</span>
                  <button class="row-add icon-btn sm" type="button" title="新增章节" @click.stop="addChapter(row.volume.id)">
                    <Icon name="plus" :size="14" />
                  </button>
                  <button class="row-more icon-btn sm" type="button" title="更多操作" @click="openMore($event, row)">
                    <Icon name="more" :size="15" />
                  </button>
                </template>
              </div>

              <!-- 章行 -->
              <div
                v-else
                class="tree-row chapter-row"
                :class="{
                  active: store.currentChapterId === row.chapter.id,
                  [rowDropClass(row)]: true,
                }"
                :draggable="editingKey !== row.key"
                @click="selectChapter(row.chapter.id)"
                @contextmenu.prevent="openRowContextMenu($event, row)"
                @dragstart="onDragStart($event, row)"
                @dragend="onDragEnd"
                @dragover="onDragOverRow($event, row)"
                @drop="onDropOnRow($event, row)"
              >
                <span class="chapter-rail" aria-hidden="true" />
                <template v-if="editingKey === row.key">
                  <input
                    v-model="editDraft"
                    class="row-edit-input"
                    placeholder="章节标题（可留空）"
                    maxlength="150"
                    draggable="false"
                    @click.stop
                    @blur="commitEdit(row)"
                    @keydown.enter="onEditEnter"
                    @keydown.esc="onEditEsc"
                  />
                </template>
                <template v-else>
                  <span class="row-name chapter-name" :class="{ untitled: !row.chapter.title }" :title="chapterLabel(row.chapter, row.chapterIndex)" @dblclick.stop="beginEdit(row)">
                    <span class="row-seq">第{{ row.chapterIndex + 1 }}章</span>
                    <span v-if="row.chapter.title" class="row-title">{{ row.chapter.title }}</span>
                  </span>
                  <span v-if="row.chapter.hasOutline" class="row-outline-mark" title="本章已写章纲" aria-label="本章已写章纲">
                    <Icon name="outline" :size="12" />
                  </span>
                  <span v-if="row.chapter.wordCount" class="row-words">{{ row.chapter.wordCount }}</span>
                  <button class="row-more icon-btn sm" type="button" title="更多操作" @click="openMore($event, row)">
                    <Icon name="more" :size="15" />
                  </button>
                </template>
              </div>
            </template>
          </div>
        </div>
      </div>

      <footer class="side-foot">
        <button class="side-add-btn" type="button" title="新增一卷后可直接设置卷名" @click="addVolume">
          <Icon name="plus" :size="14" />
          <span>新增一卷</span>
        </button>
        <button class="trash-entry" type="button" @click="toggleTrash">
          <Icon name="trash" :size="14" />
          <span>本书回收站</span>
          <span v-if="trashCount" class="trash-count">{{ trashCount }}</span>
        </button>
      </footer>
    </template>

    <!-- 回收站视图 -->
    <template v-else>
      <header class="side-head">
        <div class="side-title">
          <button class="back-btn icon-btn sm" type="button" title="返回目录" @click="toggleTrash"><Icon name="arrow-left" :size="15" /></button>
          <span>回收站</span>
          <small>{{ trashCount }} 项</small>
        </div>
      </header>
      <div class="trash-scroll">
        <div v-if="!trashCount" class="empty-state trash-empty">
          <Icon name="trash" :size="24" />
          <div class="empty-title">回收站是空的</div>
          <div class="empty-desc">删除的卷或章节会先来到这里，不会立刻丢失。</div>
        </div>
        <template v-else>
          <div v-if="book?.trash.volumes.length" class="trash-group">
            <div class="trash-group-title">已删除的卷</div>
            <div v-for="v in book.trash.volumes" :key="v.id" class="trash-item">
              <div class="trash-main">
                <strong>{{ v.title || '未命名卷' }}</strong>
                <small>{{ v.chapters.length }} 章<template v-if="v.hasOutline"> · 卷纲 {{ v.outlineWordCount || 0 }} 字</template> · {{ formatDateTime(v.deletedAt) }} 删除</small>
              </div>
              <div class="trash-actions">
                <button class="btn btn-sm" type="button" @click="restoreVolume(v.id)"><Icon name="restore" :size="13" />恢复</button>
                <button class="btn btn-sm btn-danger" type="button" @click="confirmPurge = { kind: 'volume', id: v.id, label: v.title || '未命名卷' }">彻底删除</button>
              </div>
            </div>
          </div>
          <div v-if="book?.trash.chapters.length" class="trash-group">
            <div class="trash-group-title">已删除的章节</div>
            <div v-for="c in book.trash.chapters" :key="c.id" class="trash-item">
              <div class="trash-main">
                <strong>{{ c.title || '未命名章节' }}</strong>
                <small>{{ volumeLabelById(c.volumeId, c.volumeTitle) }} · {{ formatDateTime(c.deletedAt) }} 删除</small>
              </div>
              <div class="trash-actions">
                <button class="btn btn-sm" type="button" @click="restoreChapter(c.id)"><Icon name="restore" :size="13" />恢复</button>
                <button class="btn btn-sm btn-danger" type="button" @click="confirmPurge = { kind: 'chapter', id: c.id, label: c.title || '未命名章节' }">彻底删除</button>
              </div>
            </div>
          </div>
        </template>
      </div>
      <footer class="side-foot trash-foot">
        <span>恢复后回到原卷末尾；彻底删除会移除 Markdown 文件与快照。</span>
      </footer>
    </template>

    <ContextMenu v-if="menu" :x="menu.x" :y="menu.y" :items="menu.items" @select="handleMenuSelect" @close="menu = null" />
    <ConfirmModal
      v-if="confirmPurge"
      title="彻底删除"
      :message="`确定彻底删除「${confirmPurge.label}」？`"
      detail="该操作会删除对应的 Markdown 正文文件、卷内结构与版本快照，无法恢复。"
      confirm-text="彻底删除"
      danger
      @confirm="doPurge"
      @cancel="confirmPurge = null"
    />
  </aside>
</template>

<style scoped>
.sidebar {
  width: 266px;
  flex: none;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, color-mix(in srgb, var(--bg-panel) 93%, var(--accent) 4%), var(--bg-panel) 220px);
  border-right: 1px solid var(--border);
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.02);
  min-height: 0;
}

.side-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 12px 10px 15px;
  border-bottom: 1px solid var(--border);
}

.side-title {
  display: flex;
  align-items: baseline;
  gap: 7px;
  color: var(--text-strong);
  font-size: var(--fs-13);
  font-weight: 600;
  letter-spacing: 0.05em;
  min-width: 0;
}

.side-title small {
  font-size: 10.5px;
  font-weight: 400;
  color: var(--text-faint);
  letter-spacing: 0;
  white-space: nowrap;
}

.side-title .back-btn {
  align-self: center;
  margin-right: 1px;
}

.side-actions {
  display: flex;
  align-items: center;
  gap: 1px;
}

.tree-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 6px;
  position: relative;
  contain: strict;
}

.tree-sizer {
  position: relative;
  width: 100%;
}

.tree-visible {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  will-change: transform;
}

.tree-row {
  position: relative;
  height: 36px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 6px;
  border-radius: 8px;
  color: var(--text-muted);
  font-size: var(--fs-13);
  cursor: pointer;
  user-select: none;
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.tree-row:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.volume-row {
  padding-left: 3px;
  margin-top: 2px;
  color: var(--text);
}

.volume-row.has-current .volume-name {
  color: var(--text-strong);
}

.chevron {
  width: 22px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: var(--text-faint);
  border-radius: 5px;
}

.chevron:hover {
  color: var(--text);
  background: var(--bg-active);
}

.chapter-row {
  padding-left: 42px;
  font-size: var(--fs-13);
}

.chapter-row.active {
  background: linear-gradient(90deg, var(--accent-soft), color-mix(in srgb, var(--accent-soft) 45%, transparent));
  color: var(--text-strong);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 15%, transparent);
}

.chapter-row.active .chapter-name {
  color: var(--text-strong);
  font-weight: 500;
}

.chapter-row .chapter-rail {
  position: absolute;
  left: 24px;
  top: 9px;
  bottom: 9px;
  width: 1px;
  background: var(--border);
}

.chapter-row.active .chapter-rail {
  width: 2px;
  left: 23.5px;
  background: var(--accent);
}

.row-name {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: baseline;
  gap: 5px;
  overflow: hidden;
  white-space: nowrap;
}

.row-seq {
  flex: none;
  font-variant-numeric: tabular-nums;
  color: var(--text-faint);
  font-size: 11px;
  letter-spacing: 0.02em;
}

.volume-row .row-seq {
  color: var(--text-muted);
  font-weight: 500;
}

.volume-row.has-current .row-seq {
  color: var(--accent-strong);
}

.row-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-row.active .row-seq {
  color: var(--accent-strong);
}

.row-name.untitled {
  color: var(--text-muted);
}

.row-count {
  font-size: 10.5px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  padding: 0 2px;
}

.row-words {
  font-size: 10.5px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
  flex: none;
  max-width: 48px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-edit,
.row-add,
.row-more,
.row-outline-btn {
  flex: none;
  opacity: 0;
  color: var(--text-muted);
}

.volume-row .row-edit {
  opacity: 0.65;
}

.volume-row .row-outline-btn {
  opacity: 0.4;
}

.row-outline-btn.has-outline {
  opacity: 0.95;
  color: var(--accent-strong);
  background: color-mix(in srgb, var(--accent-soft) 72%, transparent);
}

.row-outline-btn.active {
  opacity: 1;
  color: var(--accent-strong);
  background: color-mix(in srgb, var(--accent) 20%, var(--bg-panel));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 38%, transparent);
}

.volume-row:hover .row-edit,
.volume-row:hover .row-add,
.volume-row:hover .row-more,
.volume-row:hover .row-outline-btn,
.volume-row:focus-within .row-edit,
.volume-row:focus-within .row-add,
.volume-row:focus-within .row-more,
.volume-row:focus-within .row-outline-btn,
.chapter-row:hover .row-more,
.chapter-row:focus-within .row-more {
  opacity: 1;
}

.row-outline-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 18px;
  height: 18px;
  margin-right: 1px;
  border-radius: 6px;
  color: var(--accent-strong);
  background: color-mix(in srgb, var(--accent-soft) 78%, transparent);
  opacity: 0.85;
}

.chapter-row.active .row-outline-mark {
  opacity: 1;
  background: color-mix(in srgb, var(--accent) 16%, var(--bg-panel));
}

.volume-row.outline-active {
  background: color-mix(in srgb, var(--accent-soft) 64%, var(--bg-panel));
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 24%, transparent);
}

.volume-row:hover .row-edit {
  opacity: 1;
}

.row-edit-input {
  flex: 1 1 auto;
  min-width: 0;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--border-focus);
  background: var(--bg-input);
  padding: 0 7px;
  font-size: var(--fs-12);
  color: var(--text-strong);
  outline: none;
}

.tree-row.drop-before::before,
.tree-row.drop-after::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
  z-index: 2;
}

.tree-row.drop-before::before {
  top: -1px;
}

.tree-row.drop-after::after {
  bottom: -1px;
}

.tree-row.drop-inside {
  background: var(--accent-soft);
  box-shadow: inset 0 0 0 1px var(--border-focus);
}

.side-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-faint);
  font-size: var(--fs-12);
  padding: 24px 12px;
  text-align: center;
}

.side-empty p {
  margin: 0;
}

.side-foot {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px 10px;
  border-top: 1px solid var(--border);
  background: linear-gradient(180deg, transparent, var(--bg-inset));
}

.side-add-btn,
.trash-entry {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  height: 32px;
  padding: 0 8px;
  border-radius: 8px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  text-align: left;
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear, border-color var(--dur-fast) linear;
}

.side-add-btn {
  border: 1px dashed var(--border-strong);
  color: var(--text);
}

.side-add-btn:hover {
  background: var(--accent-soft);
  border-color: var(--border-focus);
  color: var(--text-strong);
}

.trash-entry:hover {
  background: var(--bg-hover);
  color: var(--text-strong);
}

.trash-count {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 19px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--bg-active);
  color: var(--text-muted);
  font-size: 10.5px;
}

.trash-scroll {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 10px 14px;
}

.trash-empty {
  height: 100%;
  padding: 30px 12px;
}

.trash-group {
  margin-bottom: 14px;
}

.trash-group-title {
  padding: 6px 3px 7px;
  color: var(--text-faint);
  font-size: 10.5px;
  letter-spacing: 0.08em;
}

.trash-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 10px 9px;
  margin-bottom: 7px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
}

.trash-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.trash-main strong {
  font-size: var(--fs-12);
  font-weight: 500;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.trash-main small {
  font-size: 10.5px;
  color: var(--text-faint);
  line-height: 1.5;
}

.trash-actions {
  display: flex;
  gap: 6px;
}

.trash-actions .btn {
  flex: 1;
  height: 27px;
  padding: 0 6px;
}

.trash-foot {
  color: var(--text-faint);
  font-size: 10.5px;
  line-height: 1.6;
}
</style>