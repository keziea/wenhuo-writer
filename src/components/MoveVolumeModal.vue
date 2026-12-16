<script setup lang="ts">
/**
 * 服务需求：REQ-024；对应功能：FEAT-012
 */
import { computed, ref } from 'vue';
import { api, type Volume } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const props = defineProps<{ volume: Volume }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const volumes = computed(() => store.currentBook?.volumes || []);
const others = computed(() => volumes.value.filter((v) => v.id !== props.volume.id));
const originalIndex = computed(() => Math.max(0, volumes.value.findIndex((v) => v.id === props.volume.id)));
const position = ref(Math.min(originalIndex.value + 1, others.value.length + 1));
const isNoop = computed(() => Math.max(0, position.value - 1) === Math.min(originalIndex.value, others.value.length));
const moving = ref(false);
const error = ref('');

const positionChoices = computed(() => {
  const list = others.value;
  const out: Array<{ value: number; label: string }> = [];
  for (let i = 0; i <= list.length; i++) {
    const idx = i + 1;
    const name = (v: Volume) => v.title || `第${volumes.value.findIndex((x) => x.id === v.id) + 1}卷`;
    if (i === 0) out.push({ value: idx, label: list.length ? `最前（在「${name(list[0])}」之前）` : '最前' });
    else if (i === list.length) out.push({ value: idx, label: list.length ? `最后（在「${name(list[list.length - 1])}」之后）` : '最后' });
    else out.push({ value: idx, label: `在「${name(list[i - 1])}」与「${name(list[i])}」之间` });
  }
  return out;
});

async function submit() {
  const bookId = store.currentBookId;
  if (!bookId || moving.value || isNoop.value) return;
  const idx = Math.max(0, Math.min(position.value - 1, others.value.length));
  moving.value = true;
  error.value = '';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前内容保存失败，移动已取消。';
      return;
    }
    const state = await api.moveVolume(bookId, props.volume.id, idx);
    store.applyBookState(state);
    toast.success('卷顺序已调整，对应目录序号已同步更新');
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    moving.value = false;
  }
}
</script>

<template>
  <Modal title="移动卷" :subtitle="`当前卷：${volume.title || `第${originalIndex + 1}卷`}`" @close="emit('close')">
    <div class="move-form">
      <label class="field">
        <span>调整到</span>
        <select v-model.number="position" class="input">
          <option v-for="p in positionChoices" :key="p.value" :value="p.value">{{ p.label }}</option>
        </select>
      </label>
      <p class="move-note">
        <Icon name="info" :size="13" />
        卷排序只更新卷在书稿中的先后顺序；`01_正文` 下的卷文件夹编号保持创建时分配的名称不变，正文与快照不受影响。
      </p>
      <p v-if="error" class="move-error">{{ error }}</p>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="emit('close')">取消</button>
      <button
        class="btn btn-primary"
        type="button"
        :disabled="moving || isNoop"
        :title="isNoop ? (others.length ? '请选择新的位置' : '只有一卷时无需移动') : ''"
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