<script setup lang="ts">
/**
 * 服务需求：REQ-042、REQ-061、REQ-064、REQ-066；对应功能：FEAT-033、FEAT-048、FEAT-051、FEAT-053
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
  hasOutline: boolean;
  outlineWordCount: number;
}
interface PickerVolume {
  id: string;
  label: string;
  words: number;
  chapters: PickerChapter[];
  outlineChapters: number;
  hasVolumeOutline: boolean;
  volumeOutlineWordCount: number;
}

type ExportScope = 'book' | 'volume' | 'chapter';
type ExportFormat = 'md' | 'txt' | 'epub' | 'html';
type ExportContent = 'book' | 'outline';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const book = computed(() => store.currentBook);

const volumeGroups = computed<PickerVolume[]>(() => {
  const b = book.value;
  if (!b) return [];
  return b.volumes.map((v, vi) => {
    const chs = b.chapters.filter((c) => c.volumeId === v.id);
    const chapters = chs.map((c, ci) => ({
      id: c.id,
      label: c.title ? `第${ci + 1}章 · ${c.title}` : `第${ci + 1}章`,
      wordCount: c.wordCount || 0,
      hasOutline: !!c.hasOutline,
      outlineWordCount: c.outlineWordCount || 0,
    }));
    return {
      id: v.id,
      label: v.title ? `第${vi + 1}卷 · ${v.title}` : `第${vi + 1}卷`,
      words: chs.reduce((sum, c) => sum + (c.wordCount || 0), 0),
      chapters,
      outlineChapters: chapters.filter((c) => c.hasOutline).length,
      hasVolumeOutline: !!v.hasOutline,
      volumeOutlineWordCount: v.outlineWordCount || 0,
    };
  });
});

const totalChapters = computed(() => (book.value?.chapters || []).length);
const outlineTotal = computed(() => volumeGroups.value.reduce((sum, v) => sum + v.outlineChapters, 0));
const volumeOutlineTotal = computed(() => volumeGroups.value.filter((v) => v.hasVolumeOutline).length);

const content = ref<ExportContent>('book');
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

function selectableChapters(volume: PickerVolume) {
  return content.value === 'outline' ? volume.chapters.filter((c) => c.hasOutline) : volume.chapters;
}
const selectableChapterIds = computed(() =>
  volumeGroups.value.flatMap((v) => selectableChapters(v).map((c) => c.id))
);

const estimatedVolumeOutlines = computed(() => {
  if (content.value !== 'outline' || scope.value === 'chapter') return 0;
  if (scope.value === 'book') return volumeOutlineTotal.value;
  const set = new Set(validSelectedVolumes.value);
  return volumeGroups.value.filter((v) => set.has(v.id) && v.hasVolumeOutline).length;
});

const estimatedChapterOutlines = computed(() => {
  if (content.value !== 'outline') return 0;
  if (scope.value === 'book') return outlineTotal.value;
  if (scope.value === 'volume') {
    const set = new Set(validSelectedVolumes.value);
    return volumeGroups.value.filter((v) => set.has(v.id)).reduce((sum, v) => sum + v.outlineChapters, 0);
  }
  const set = new Set(validSelectedChapters.value);
  return volumeGroups.value.reduce(
    (sum, v) => sum + v.chapters.filter((c) => set.has(c.id) && c.hasOutline).length,
    0
  );
});

const estimatedEntries = computed(() => {
  if (content.value === 'outline') return estimatedVolumeOutlines.value + estimatedChapterOutlines.value;
  if (scope.value === 'book') return totalChapters.value;
  if (scope.value === 'volume') {
    const set = new Set(validSelectedVolumes.value);
    return volumeGroups.value.filter((v) => set.has(v.id)).reduce((sum, v) => sum + v.chapters.length, 0);
  }
  return validSelectedChapters.value.length;
});

function chooseContent(next: ExportContent) {
  if (content.value === next) return;
  content.value = next;
  error.value = '';
  if (next === 'outline' && scope.value === 'chapter') {
    const first = volumeGroups.value.flatMap((v) => v.chapters).find((c) => c.hasOutline);
    selectedChapters.value = selectedChapters.value.filter((id) =>
      volumeGroups.value.some((v) => v.chapters.some((c) => c.id === id && c.hasOutline))
    );
    if (!selectedChapters.value.length && first) selectedChapters.value = [first.id];
  }
}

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
  selectedChapters.value = all ? selectableChapterIds.value : [];
  error.value = '';
}

function groupAllSelected(volume: PickerVolume) {
  const list = selectableChapters(volume);
  return list.length > 0 && list.every((c) => validSelectedChapters.value.includes(c.id));
}

function groupPartialSelected(volume: PickerVolume) {
  const list = selectableChapters(volume);
  const count = list.filter((c) => validSelectedChapters.value.includes(c.id)).length;
  return count > 0 && count < list.length;
}

function toggleVolumeChapters(volume: PickerVolume, checked: boolean) {
  const ids = selectableChapters(volume).map((c) => c.id);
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
  if (content.value === 'outline' && !estimatedEntries.value) {
    error.value =
      scope.value === 'book'
        ? '这本还没有卷纲或章纲，请先在卷的「卷纲」或章节的「章纲」里写一点内容。'
        : scope.value === 'chapter'
          ? '所选章节还没有章纲，请先写一点章纲或调整选择。'
          : '所选范围内还没有卷纲或章纲，请先写一点或调整选择。';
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
      error.value = '当前还有内容未保存成功，导出已取消。';
      return;
    }
    const res = await api.exportBook({
      bookId,
      scope: scope.value,
      volumeId: scope.value === 'volume' && validSelectedVolumes.value.length === 1 ? validSelectedVolumes.value[0] : null,
      volumeIds: scope.value === 'volume' ? validSelectedVolumes.value : undefined,
      chapterIds: scope.value === 'chapter' ? validSelectedChapters.value : undefined,
      format: format.value,
      content: content.value,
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
  <Modal
    :title="content === 'outline' ? '导出大纲（卷纲与章纲）' : '导出书稿'"
    :subtitle="
      content === 'outline'
        ? '把卷纲与章纲合并成一份大纲：整书或按卷导出会先输出卷纲，再输出各章章纲；按章导出只输出所选章的章纲。没有内容的部分会自动跳过，原始文件不受影响'
        : '支持 Markdown、TXT、EPUB、HTML；可导出整书、按卷勾选或按章勾选，原始分章文件不受影响'
    "
    size="wide"
    @close="emit('close')"
  >
    <div class="export-form">
      <section class="export-block">
        <div class="block-label">导出内容</div>
        <div class="choice-cards content-cards">
          <button class="choice-card content-choice" :class="{ active: content === 'book' }" type="button" @click="chooseContent('book')">
            <Icon name="book" :size="16" />
            <span>
              <strong>书稿正文</strong>
              <small>导出各章正文，按所选范围合并导出</small>
            </span>
          </button>
          <button class="choice-card content-choice" :class="{ active: content === 'outline' }" type="button" data-content="outline" @click="chooseContent('outline')">
            <Icon name="outline" :size="16" />
            <span>
              <strong>大纲（卷纲 + 章纲）</strong>
              <small>已写 {{ volumeOutlineTotal }} 卷卷纲 · {{ outlineTotal }} / {{ totalChapters }} 章章纲 · 合并成一份大纲</small>
            </span>
          </button>
        </div>
      </section>

      <section class="export-block">
        <div class="block-label">导出范围</div>
        <div class="choice-cards scope-cards">
          <button class="choice-card" :class="{ active: scope === 'book' }" type="button" @click="chooseScope('book')">
            <Icon name="book" :size="16" />
            <span>
              <strong>整书</strong>
              <small v-if="content === 'outline'">{{ volumeOutlineTotal }} 卷卷纲 · {{ outlineTotal }} 章章纲 · 单文件大纲</small>
              <small v-else>全部 {{ totalChapters }} 章 · 单文件</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: scope === 'volume' }" type="button" :disabled="!volumeGroups.length" @click="chooseScope('volume')">
            <Icon name="folder" :size="16" />
            <span>
              <strong>按卷</strong>
              <small>{{ content === 'outline' ? '勾选卷合并（含卷纲与章纲）' : '勾选一卷或多卷合并' }}</small>
            </span>
          </button>
          <button class="choice-card" :class="{ active: scope === 'chapter' }" type="button" :disabled="!totalChapters" @click="chooseScope('chapter')">
            <Icon name="list" :size="16" />
            <span>
              <strong>按章</strong>
              <small>{{ content === 'outline' ? '自由勾选有章纲的章（仅章纲）' : '自由勾选要导出的章' }}</small>
            </span>
          </button>
        </div>

        <div v-if="scope === 'volume'" class="picker">
          <div class="picker-head">
            <span>{{ content === 'outline' ? '选择卷（导出所选卷的卷纲与已写章纲）' : '选择卷（可多选，合并为一个文件）' }}</span>
            <div class="picker-quick">
              <button type="button" @click="selectAllVolumes(true)">全选</button>
              <button type="button" @click="selectAllVolumes(false)">清空</button>
            </div>
          </div>
          <div class="picker-list">
            <label v-for="v in volumeGroups" :key="v.id" class="pick-row">
              <input type="checkbox" :checked="validSelectedVolumes.includes(v.id)" @change="toggleVolume(v.id)" />
              <span class="pick-label">{{ v.label }}</span>
              <small v-if="content === 'outline'" class="pick-outline-meta">
                <span :class="{ 'volume-outline-yes': v.hasVolumeOutline }">{{ v.hasVolumeOutline ? `卷纲 ${v.volumeOutlineWordCount.toLocaleString('zh-CN')} 字` : '卷纲未写' }}</span>
                · {{ v.outlineChapters }} / {{ v.chapters.length }} 章有章纲
              </small>
              <small v-else>{{ v.chapters.length }} 章 · {{ v.words.toLocaleString('zh-CN') }} 字</small>
            </label>
          </div>
        </div>

        <div v-if="scope === 'chapter'" class="picker">
          <div class="picker-head">
            <span>{{ content === 'outline' ? '选择章节（只勾选有章纲的章）' : '选择章节' }}</span>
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
                  :disabled="!selectableChapters(v).length"
                  @change="toggleVolumeChapters(v, !groupAllSelected(v))"
                />
                <span class="pick-label">{{ v.label }}</span>
                <small v-if="content === 'outline'">{{ v.outlineChapters }} / {{ v.chapters.length }} 章有章纲</small>
                <small v-else>{{ v.chapters.length }} 章</small>
              </label>
              <label
                v-for="c in v.chapters"
                :key="c.id"
                class="pick-row chapter-pick"
                :class="{ 'pick-disabled': content === 'outline' && !c.hasOutline }"
              >
                <input
                  type="checkbox"
                  :checked="validSelectedChapters.includes(c.id)"
                  :disabled="content === 'outline' && !c.hasOutline"
                  @change="toggleChapter(c.id)"
                />
                <span class="pick-label">{{ c.label }}</span>
                <small v-if="content === 'outline'">{{ c.hasOutline ? `${c.outlineWordCount.toLocaleString('zh-CN')} 字章纲` : '未写章纲' }}</small>
                <small v-else>{{ c.wordCount.toLocaleString('zh-CN') }} 字</small>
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

      <p v-if="content === 'outline'" class="export-note">
        本次将导出约 {{ estimatedEntries }} 份大纲内容（{{ estimatedVolumeOutlines }} 份卷纲 + {{ estimatedChapterOutlines }} 章章纲），合并为 1 个 {{ formatExt }} 大纲文件。确认后弹出系统保存对话框，由你决定保存位置与文件名；整书与按卷导出时会按「先卷纲、再各章章纲」排列并自动跳过未写内容，按章导出只包含所选章的章纲；卷名与章节名会随大纲一起导出。
        <template v-if="format === 'epub'"> EPUB 会为卷纲与每章章纲生成独立阅读页与可跳转目录。</template>
      </p>
      <p v-else class="export-note">
        本次将导出约 {{ estimatedEntries }} 章，输出为 1 个 {{ formatExt }} 文件。确认后弹出系统保存对话框，由你决定保存位置与文件名；留空的卷名 / 章名会以「第N卷 / 第N章」输出，卷名与章节名都会随文件一起导出。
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

.content-cards {
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

.pick-disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pick-disabled:hover {
  background: transparent;
}

.pick-row input[type='checkbox']:disabled {
  cursor: not-allowed;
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

.pick-outline-meta .volume-outline-yes {
  color: var(--accent-strong);
  font-weight: 600;
}

.export-error {
  margin: 0;
  color: var(--danger);
  font-size: var(--fs-12);
  line-height: 1.6;
}

@media (max-width: 620px) {
  .scope-cards,
  .content-cards {
    grid-template-columns: 1fr;
  }
}
</style>