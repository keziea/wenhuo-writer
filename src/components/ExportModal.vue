<script setup lang="ts">
/**
 * 服务需求：REQ-042、REQ-061；对应功能：FEAT-033、FEAT-048
 */
import { computed, ref } from 'vue';
import { api } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

interface PickerChapter {
  id: string;
  label: string;
  wordCount: number;
}
interface PickerVolume {
  id: string;
  label: string;
  words: number;
  chapters: PickerChapter[];
}

type ExportScope = 'book' | 'volume' | 'chapter';
type ExportFormat = 'md' | 'txt' | 'epub' | 'html';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const book = computed(() => store.currentBook);

const volumeGroups = computed<PickerVolume[]>(() => {
  const b = book.value;
  if (!b) return [];
  return b.volumes.map((v, vi) => {
    const chs = b.chapters.filter((c) => c.volumeId === v.id);
    return {
      id: v.id,
      label: v.title ? `第${vi + 1}卷 · ${v.title}` : `第${vi + 1}卷`,
      words: chs.reduce((sum, c) => sum + (c.wordCount || 0), 0),
      chapters: chs.map((c, ci) => ({
        id: c.id,
        label: c.title ? `第${ci + 1}章 · ${c.title}` : `第${ci + 1}章`,
        wordCount: c.wordCount || 0,
      })),
    };
  });
});

const totalChapters = computed(() => (book.value?.chapters || []).length);

const scope = ref<ExportScope>('book');
const format = ref<ExportFormat>('md');
const selectedVolumes = ref<string[]>(
  store.currentVolume?.id
    ? [store.currentVolume.id]
    : volumeGroups.value[0]
      ? [volumeGroups.value[0].id]
      : []
);
const selectedChapters = ref<string[]>(
  store.currentChapterId
    ? [store.currentChapterId]
    : volumeGroups.value[0]?.chapters[0]
      ? [volumeGroups.value[0].chapters[0].id]
      : []
);
const exporting = ref(false);
const error = ref('');

const validSelectedVolumes = computed(() =>
  selectedVolumes.value.filter((id) => volumeGroups.value.some((v) => v.id === id))
);
const allChapterIds = computed(() => volumeGroups.value.flatMap((v) => v.chapters.map((c) => c.id)));
const validSelectedChapters = computed(() =>
  selectedChapters.value.filter((id) => allChapterIds.value.includes(id))
);

const estimatedChapters = computed(() => {
  if (scope.value === 'book') return totalChapters.value;
  if (scope.value === 'volume') {
    const set = new Set(validSelectedVolumes.value);
    return volumeGroups.value.filter((v) => set.has(v.id)).reduce((sum, v) => sum + v.chapters.length, 0);
  }
  return validSelectedChapters.value.length;
});

const formatExt = computed(() => {
  if (format.value === 'txt') return '.txt';
  if (format.value === 'epub') return '.epub';
  if (format.value === 'html') return '.html';
  return '.md';
});

function chooseScope(next: ExportScope) {
  scope.value = next;
  error.value = '';
  if (next === 'volume' && !validSelectedVolumes.value.length) {
    const fallback = store.currentVolume?.id || volumeGroups.value[0]?.id;
    selectedVolumes.value = fallback ? [fallback] : [];
  }
  if (next === 'chapter' && !validSelectedChapters.value.length) {
    const fallback = store.currentChapterId || volumeGroups.value[0]?.chapters[0]?.id;
    selectedChapters.value = fallback ? [fallback] : [];
  }
}

function toggleVolume(id: string) {
  selectedVolumes.value = selectedVolumes.value.includes(id)
    ? selectedVolumes.value.filter((x) => x !== id)
    : [...selectedVolumes.value, id];
  error.value = '';
}

function selectAllVolumes(all: boolean) {
  selectedVolumes.value = all ? volumeGroups.value.map((v) => v.id) : [];
  error.value = '';
}

function toggleChapter(id: string) {
  selectedChapters.value = selectedChapters.value.includes(id)
    ? selectedChapters.value.filter((x) => x !== id)
    : [...selectedChapters.value, id];
  error.value = '';
}

function selectAllChapters(all: boolean) {
  selectedChapters.value = all ? allChapterIds.value : [];
  error.value = '';
}

function groupAllSelected(volume: PickerVolume) {
  return volume.chapters.length > 0 && volume.chapters.every((c) => validSelectedChapters.value.includes(c.id));
}

function groupPartialSelected(volume: PickerVolume) {
  const count = volume.chapters.filter((c) => validSelectedChapters.value.includes(c.id)).length;
  return count > 0 && count < volume.chapters.length;
}

function toggleVolumeChapters(volume: PickerVolume, checked: boolean) {
  const ids = volume.chapters.map((c) => c.id);
  if (checked) {
    selectedChapters.value = Array.from(new Set([...selectedChapters.value, ...ids]));
  } else {
    selectedChapters.value = selectedChapters.value.filter((id) => !ids.includes(id));
  }
  error.value = '';
}

async function runExport() {
  const bookId = store.currentBookId;
  if (!bookId || exporting.value) return;
  error.value = '';
  if (scope.value === 'volume' && !validSelectedVolumes.value.length) {
    error.value = '请至少选择一卷再导出。';
    return;
  }
  if (scope.value === 'chapter' && !validSelectedChapters.value.length) {
    error.value = '请至少选择一章再导出。';
    return;
  }
  if (scope.value === 'book' && !totalChapters.value) {
    error.value = '这本还没有章节，无法导出。';
    return;
  }
  exporting.value = true;
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前章节还有内容未保存成功，导出已取消。';
      return;
    }
    const res = await api.exportBook({
      bookId,
      scope: scope.value,
      volumeId: scope.value === 'volume' && validSelectedVolumes.value.length === 1 ? validSelectedVolumes.value[0] : null,
      volumeIds: scope.value === 'volume' ? validSelectedVolumes.value : undefined,
      chapterIds: scope.value === 'chapter' ? validSelectedChapters.value : undefined,
      format: format.value,
    });
    if (!res) return;
    toast.success(`已导出到：${res.path}`);
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <Modal title="导出书稿" subtitle="支持 Markdown、TXT、EPUB、HTML；可导出整书、按卷勾选或按章勾选，原始分章文件不受影响" size="wide" @close="emit('close')">
    <div class="export-form">
      <section class="export-block">
        <div class="block-label">导出范围</div>
        <div class="choice-cards scope-cards">
          <button class="choice-card" :class="{ active: scope === 'book' }" type="button" @click="chooseScope('book')">
            <Icon name="book" :size="16" />
            <span>
              <strong>整书</strong>
              <small>全部 {{ totalChapters }} 章 · 单文件</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: scope === 'volume' }" type="button" :disabled="!volumeGroups.length" @click="chooseScope('volume')">
            <Icon name="folder" :size="16" />
            <span>
              <strong>按卷</strong>
              <small>勾选一卷或多卷合并</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: scope === 'chapter' }" type="button" :disabled="!totalChapters" @click="chooseScope('chapter')">
            <Icon name="list" :size="16" />
            <span>
              <strong>按章</strong>
              <small>自由勾选要导出的章</small>
            </span>
          </button>
        </div>

        <div v-if="scope === 'volume'" class="picker">
          <div class="picker-head">
            <span>选择卷（可多选，合并为一个文件）</span>
            <div class="picker-quick">
              <button type="button" @click="selectAllVolumes(true)">全选</button>
              <button type="button" @click="selectAllVolumes(false)">清空</button>
            </div>
          </div>
          <div class="picker-list">
            <label v-for="v in volumeGroups" :key="v.id" class="pick-row">
              <input type="checkbox" :checked="validSelectedVolumes.includes(v.id)" @change="toggleVolume(v.id)" />
              <span class="pick-label">{{ v.label }}</span>
              <small>{{ v.chapters.length }} 章 · {{ v.words.toLocaleString('zh-CN') }} 字</small>
            </label>
          </div>
        </div>

        <div v-if="scope === 'chapter'" class="picker">
          <div class="picker-head">
            <span>选择章节</span>
            <div class="picker-quick">
              <button type="button" @click="selectAllChapters(true)">全选</button>
              <button type="button" @click="selectAllChapters(false)">清空</button>
            </div>
          </div>
          <div class="picker-list chapter-list">
            <div v-for="v in volumeGroups" :key="v.id" class="pick-group">
              <label class="pick-row group-row">
                <input
                  type="checkbox"
                  :checked="groupAllSelected(v)"
                  :indeterminate="groupPartialSelected(v)"
                  :disabled="!v.chapters.length"
                  @change="toggleVolumeChapters(v, !groupAllSelected(v))"
                />
                <span class="pick-label">{{ v.label }}</span>
                <small>{{ v.chapters.length }} 章</small>
              </label>
              <label v-for="c in v.chapters" :key="c.id" class="pick-row chapter-pick">
                <input type="checkbox" :checked="validSelectedChapters.includes(c.id)" @change="toggleChapter(c.id)" />
                <span class="pick-label">{{ c.label }}</span>
                <small>{{ c.wordCount.toLocaleString('zh-CN') }} 字</small>
              </label>
              <div v-if="!v.chapters.length" class="pick-empty">本卷暂无章节</div>
            </div>
          </div>
        </div>
      </section>

      <section class="export-block">
        <div class="block-label">文件格式</div>
        <div class="choice-cards format-cards">
          <button class="choice-card" :class="{ active: format === 'md' }" type="button" @click="format = 'md'">
            <Icon name="file" :size="16" />
            <span>
              <strong>Markdown（.md）</strong>
              <small>保留标题、加粗、引用等格式标记</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: format === 'txt' }" type="button" @click="format = 'txt'">
            <Icon name="edit" :size="16" />
            <span>
              <strong>纯文本（.txt）</strong>
              <small>去掉 Markdown 标记，适合阅读与投稿</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: format === 'epub' }" type="button" @click="format = 'epub'">
            <Icon name="book" :size="16" />
            <span>
              <strong>EPUB（.epub）</strong>
              <small>标准 EPUB 3 电子书，按章分页并带目录</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: format === 'html' }" type="button" @click="format = 'html'">
            <Icon name="code" :size="16" />
            <span>
              <strong>HTML（.html）</strong>
              <small>单文件 HTML5，可直接用浏览器打开</small>
            </span>
          </button>
        </div>
      </section>

      <p class="export-note">
        本次将导出约 {{ estimatedChapters }} 章，输出为 1 个 {{ formatExt }} 文件。确认后弹出系统保存对话框，由你决定保存位置与文件名；留空的卷名 / 章名会以「第N卷 / 第N章」输出，卷名与章节名都会随文件一起导出。
        <template v-if="format === 'epub'"> EPUB 会为每一章生成独立阅读页与可跳转目录。</template>
      </p>
      <p v-if="error" class="export-error">{{ error }}</p>
    </div>

    <template #footer>
      <button class="btn" type="button" @click="emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="exporting" @click="runExport">
        <Icon name="export" :size="14" />
        {{ exporting ? '正在导出…' : '选择位置并导出' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.export-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.export-block {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.block-label {
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--text-strong);
  letter-spacing: 0.03em;
}

.choice-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}

.scope-cards {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.choice-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
  color: var(--text-muted);
  text-align: left;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.choice-card:hover:not(:disabled) {
  border-color: var(--border-strong);
  color: var(--text);
}

.choice-card.active {
  border-color: var(--border-focus);
  background: var(--accent-soft);
  color: var(--text-strong);
}

.choice-card:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.choice-card :deep(.icon) {
  margin-top: 2px;
  flex: none;
  color: var(--accent-strong);
}

.choice-card span {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.choice-card strong {
  font-size: var(--fs-13);
  font-weight: 500;
}

.choice-card small {
  font-size: var(--fs-11);
  line-height: 1.5;
  color: var(--text-faint);
}

.picker {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--bg-inset);
  overflow: hidden;
}

.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 11px;
  border-bottom: 1px solid var(--border);
  font-size: var(--fs-11);
  color: var(--text-muted);
}

.picker-quick {
  display: flex;
  gap: 10px;
  flex: none;
}

.picker-quick button {
  color: var(--accent-strong);
  font-size: var(--fs-11);
  padding: 0;
}

.picker-quick button:hover {
  text-decoration: underline;
}

.picker-list {
  max-height: 138px;
  overflow-y: auto;
  padding: 4px 6px;
}

.pick-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  padding: 2px 6px;
  border-radius: 6px;
  cursor: pointer;
  font-size: var(--fs-12);
  color: var(--text);
}

.pick-row:hover {
  background: var(--bg-hover);
}

.pick-row input[type='checkbox'] {
  flex: none;
  width: 14px;
  height: 14px;
  accent-color: var(--accent);
  cursor: pointer;
}

.pick-row small {
  flex: none;
  color: var(--text-faint);
  font-size: 10.5px;
  font-variant-numeric: tabular-nums;
}

.pick-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pick-group + .pick-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}

.group-row {
  color: var(--text-strong);
  font-weight: 500;
}

.chapter-pick {
  padding-left: 26px;
}

.pick-empty {
  padding: 4px 8px 6px 26px;
  color: var(--text-faint);
  font-size: var(--fs-11);
}

.export-note {
  margin: 0;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: var(--fs-11);
  line-height: 1.55;
}

.export-error {
  margin: 0;
  color: var(--danger);
  font-size: var(--fs-12);
  line-height: 1.6;
}

@media (max-width: 620px) {
  .scope-cards {
    grid-template-columns: 1fr;
  }
}
</style>