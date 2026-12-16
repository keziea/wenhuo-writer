<script setup lang="ts">
/**
 * 服务需求：REQ-007、REQ-008、REQ-009、REQ-011、REQ-019；对应功能：FEAT-003、FEAT-019、FEAT-021
 */
import { nextTick, onMounted, ref } from 'vue';
import Modal from './Modal.vue';
import Icon from './Icon.vue';
import { api, type BookState, type BookStatus } from '../api';

const props = withDefaults(
  defineProps<{
    book: { id: string; title: string; status: BookStatus; tags: string[] };
    focus?: 'title' | 'status' | 'tags' | 'all';
    heading?: string;
  }>(),
  { focus: 'all', heading: '' }
);
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved', state: BookState): void }>();

const title = ref(props.book.title);
const status = ref<BookStatus>(props.book.status);
const tagsText = ref(props.book.tags.join('，'));
const titleInput = ref<HTMLInputElement | null>(null);
const saving = ref(false);
const errorMessage = ref('');

const STATUS_OPTIONS: Array<{ id: BookStatus; label: string; desc: string }> = [
  { id: 'serializing', label: '连载', desc: '正在持续创作，随时继续写' },
  { id: 'paused', label: '搁置', desc: '暂时停笔，内容保持可编辑' },
  { id: 'completed', label: '完结', desc: '故事告一段落，仍可继续修改加章' },
];

onMounted(async () => {
  if (props.focus === 'title') {
    await nextTick();
    titleInput.value?.focus();
    titleInput.value?.select();
  }
});

function parsedTags(): string[] {
  return tagsText.value
    .split(/[,，\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
}

function onTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  void save();
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  errorMessage.value = '';
  try {
    const state = await api.updateBook(props.book.id, {
      title: title.value,
      status: status.value,
      tags: parsedTags(),
    });
    emit('saved', state);
    emit('close');
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : String(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Modal
    :title="props.heading || (props.focus === 'title' ? '重命名书稿' : props.focus === 'status' ? '修改书稿状态' : props.focus === 'tags' ? '编辑书籍标签' : '书稿信息')"
    :subtitle="props.focus === 'status' ? '状态完全由你手动切换；任何状态都不会锁定正文。' : '所有字段都可以留空。'"
    @close="emit('close')"
  >
    <div class="meta-form">
      <label v-if="props.focus === 'all' || props.focus === 'title'" class="field">
        <span class="field-label">书名</span>
        <input ref="titleInput" v-model="title" class="input" type="text" maxlength="120" placeholder="未命名书稿" @keydown.enter="onTitleEnter" />
      </label>

      <div v-if="props.focus === 'all' || props.focus === 'status'" class="field">
        <span class="field-label">状态</span>
        <div class="status-options">
          <button
            v-for="opt in STATUS_OPTIONS"
            :key="opt.id"
            class="status-card"
            :class="[opt.id, { active: status === opt.id }]"
            type="button"
            @click="status = opt.id"
          >
            <span class="status-dot" />
            <span class="status-copy">
              <strong>{{ opt.label }}</strong>
              <small>{{ opt.desc }}</small>
            </span>
          </button>
        </div>
      </div>

      <label v-if="props.focus === 'all' || props.focus === 'tags'" class="field">
        <span class="field-label">标签</span>
        <input v-model="tagsText" class="input" type="text" placeholder="用逗号分隔，例如：群像，悬疑，修仙" />
        <div v-if="parsedTags().length" class="tag-preview">
          <span v-for="tag in parsedTags()" :key="tag" class="tag">{{ tag }}</span>
        </div>
        <span class="field-hint">最多 20 个标签，每个不超过 24 个字。</span>
      </label>

      <div v-if="errorMessage" class="form-error"><Icon name="warning" :size="15" />{{ errorMessage }}</div>
    </div>

    <template #footer>
      <button class="btn" type="button" :disabled="saving" @click="emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="save">
        {{ saving ? '保存中…' : '保存' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.meta-form {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding-top: 4px;
}

.status-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-card {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 11px 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border);
  text-align: left;
  transition:
    transform var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) linear,
    background-color var(--dur-fast) linear;
}

.status-card:hover {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

.status-card:active {
  transform: scale(0.99);
}

.status-card.active {
  border-color: var(--border-focus);
  background: var(--accent-soft);
}

.status-dot {
  width: 8px;
  height: 8px;
  margin-top: 5px;
  border-radius: 50%;
  flex: none;
  background: var(--text-faint);
}

.status-card.serializing.active .status-dot {
  background: var(--green);
}

.status-card.paused.active .status-dot {
  background: var(--amber);
}

.status-card.completed.active .status-dot {
  background: var(--blue);
}

.status-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.status-copy strong {
  font-size: var(--fs-13);
  color: var(--text-strong);
  font-weight: 600;
}

.status-copy small {
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.tag-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 3px;
}

.form-error {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px 12px;
  border-radius: 8px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: var(--fs-12);
}
</style>