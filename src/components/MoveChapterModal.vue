<script setup lang="ts">
/**
 * 服务需求：REQ-022、REQ-023；对应功能：FEAT-012
 */
import { computed, ref } from 'vue';
import { api, type Chapter } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const props = defineProps<{ chapter: Chapter }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const targetVolumeId = ref(props.chapter.volumeId);
const moving = ref(false);
const error = ref('');

const volumes = computed(() => store.currentBook?.volumes || []);

const volumeChoices = computed(() =>
  volumes.value.map((v, i) => {
    const count = (store.currentBook?.chapters || []).filter((c) => c.volumeId === v.id).length;
    return { id: v.id, label: `${v.title || `第${i + 1}卷`}（${count} 章）` };
  })
);

const originalPosition = computed(() => {
  const list = (store.currentBook?.chapters || []).filter((c) => c.volumeId === props.chapter.volumeId);
  const idx = list.findIndex((c) => c.id === props.chapter.id);
  return Math.max(0, idx);
});

const targetSiblings = computed(() => {
  const all = (store.currentBook?.chapters || []).filter((c) => c.volumeId === targetVolumeId.value);
  return all.filter((c) => c.id !== props.chapter.id);
});

// 默认停在该章当前所在的位置：同卷内打开后不会误选成「末尾」
const position = ref(Math.max(1, originalPosition.value + 1));
const isNoop = computed(
  () => targetVolumeId.value === props.chapter.volumeId && Math.max(0, position.value - 1) === originalPosition.value
);

const positionChoices = computed(() => {
  const list = targetSiblings.value;
  const out: Array<{ value: number; label: string }> = [];
  for (let i = 0; i <= list.length; i++) {
    const idx = i + 1;
    if (i === 0) out.push({ value: idx, label: list.length ? `第 1 位（最前，在「${labelOf(list[0])}」之前）` : '第 1 位' });
    else if (i === list.length) out.push({ value: idx, label: list.length ? `第 ${idx} 位（末尾，在「${labelOf(list[list.length - 1])}」之后）` : `第 ${idx} 位` });
    else out.push({ value: idx, label: `第 ${idx} 位（在「${labelOf(list[i - 1])}」与「${labelOf(list[i])}」之间）` });
  }
  return out;
});

function labelOf(c: Chapter) {
  const siblings = (store.currentBook?.chapters || []).filter((x) => x.volumeId === c.volumeId);
  const idx = siblings.findIndex((x) => x.id === c.id) + 1;
  return c.title || `第${Math.max(1, idx)}章`;
}

const sourceLabel = computed(() => {
  const list = (store.currentBook?.chapters || []).filter((c) => c.volumeId === props.chapter.volumeId);
  const vi = volumes.value.findIndex((v) => v.id === props.chapter.volumeId);
  return `${volumes.value[vi]?.title || `第${vi + 1}卷`} · ${labelOf(props.chapter)}`;
});

const targetVolume = computed(() => volumes.value.find((v) => v.id === targetVolumeId.value));

function onVolumeChange() {
  position.value =
    targetVolumeId.value === props.chapter.volumeId
      ? originalPosition.value + 1
      : targetSiblings.value.length + 1;
}

async function submit() {
  const bookId = store.currentBookId;
  if (!bookId || moving.value || isNoop.value) return;
  if (!volumes.value.some((v) => v.id === targetVolumeId.value)) {
    error.value = '目标卷不存在，请重新选择。';
    return;
  }
  const idx = Math.max(0, Math.min(position.value - 1, targetSiblings.value.length));
  moving.value = true;
  error.value = '';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前内容保存失败，移动已取消。';
      return;
    }
    const state = await api.moveChapter(bookId, props.chapter.id, targetVolumeId.value, idx);
    store.applyBookState(state);
    toast.success(`已移动到「${targetVolume.value?.title || '目标卷'}」第 ${idx + 1} 位`);
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    moving.value = false;
  }
}
</script>

<template>
  <Modal title="移动章节" :subtitle="`当前位置：${sourceLabel}`" @close="emit('close')">
    <div class="move-form">
      <label class="field">
        <span>目标卷</span>
        <select v-model="targetVolumeId" class="input" @change="onVolumeChange">
          <option v-for="v in volumeChoices" :key="v.id" :value="v.id">{{ v.label }}</option>
        </select>
      </label>
      <label class="field">
        <span>插入位置</span>
        <select v-model.number="position" class="input">
          <option v-for="p in positionChoices" :key="p.value" :value="p.value">{{ p.label }}</option>
        </select>
      </label>
      <p class="move-note">
        <Icon name="info" :size="13" />
        同卷内为排序（只调整章顺序，不改文件名）；跨卷移动会把 Markdown 文件搬到目标卷文件夹，并按目标卷当前最大章号顺延命名，章内容与快照不受影响。
      </p>
      <p v-if="error" class="move-error">{{ error }}</p>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">取消</button>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="moving || isNoop"
        :title="isNoop ? '请选择不同的目标卷或位置' : ''"
        @click="submit"
      >
        <Icon name="move" :size="14" />
        {{ moving ? '移动中…' : '确认移动' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.move-form {
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.move-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  padding: 10px 11px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  font-size: var(--fs-11);
  line-height: 1.75;
  color: var(--text-faint);
}

.move-note :deep(.icon) {
  flex: none;
  margin-top: 2px;
}

.move-error {
  margin: 0;
  color: var(--danger);
  font-size: var(--fs-12);
}
</style>