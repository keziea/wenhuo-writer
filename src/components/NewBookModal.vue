<script setup lang="ts">
/**
 * 服务需求：REQ-014、REQ-015；对应功能：FEAT-007、FEAT-008
 */
import { onMounted, ref } from 'vue';
import Modal from './Modal.vue';
import Icon from './Icon.vue';
import { api, type TemplateId } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const title = ref('');
const coverPath = ref<string | null>(null);
const coverDataUrl = ref<string | null>(null);
const coverName = ref('');
const template = ref<TemplateId>('long');
const parentDir = ref('');
const creating = ref(false);
const errorMessage = ref('');

onMounted(() => {
  parentDir.value = store.settings.defaultSaveDir || store.paths.defaultBooksDir || '';
});

async function pickCover() {
  try {
    const picked = await api.pickImage();
    if (!picked) return;
    coverPath.value = picked.path;
    coverDataUrl.value = picked.dataUrl;
    coverName.value = picked.name;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function clearCover() {
  coverPath.value = null;
  coverDataUrl.value = null;
  coverName.value = '';
}

async function pickDir() {
  try {
    const dir = await api.pickDirectory(parentDir.value || undefined);
    if (dir) parentDir.value = dir;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function onTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  void submit();
}

async function submit() {
  if (creating.value) return;
  creating.value = true;
  errorMessage.value = '';
  try {
    const state = await api.createBook({
      title: title.value,
      template: template.value,
      parentDir: parentDir.value || undefined,
      coverSourcePath: coverPath.value,
    });
    await store.refreshBooks();
    await store.openBookById(state.info.id);
    toast.success(`已开新书：${state.info.title || '未命名书稿'}`);
    emit('close');
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : String(err);
  } finally {
    creating.value = false;
  }
}
</script>

<template>
  <Modal title="开新书" subtitle="所有输入项均可跳过。书名留空时，界面显示「未命名书稿」。" size="wide" :close-on-backdrop="!creating" :close-on-escape="!creating" @close="emit('close')">
    <div class="new-book-grid">
      <div class="cover-picker">
        <div class="cover-preview" :class="{ has: !!coverDataUrl }">
          <img v-if="coverDataUrl" :src="coverDataUrl" alt="封面预览" />
          <template v-else>
            <Icon name="image" :size="26" />
            <span>封面可选</span>
          </template>
        </div>
        <div class="cover-actions">
          <button class="btn btn-sm" type="button" @click="pickCover">
            <Icon name="image" :size="14" />{{ coverDataUrl ? '更换封面' : '选择封面' }}
          </button>
          <button v-if="coverDataUrl" class="btn btn-ghost btn-sm" type="button" @click="clearCover">移除</button>
        </div>
        <p class="cover-name">{{ coverName || '不选择时自动生成柔和渐变封面' }}</p>
      </div>

      <div class="form-col">
        <label class="field">
          <span class="field-label">书名 <span class="optional">可留空</span></span>
          <input v-model="title" class="input" type="text" maxlength="120" placeholder="未命名书稿" autofocus @keydown.enter="onTitleEnter" />
        </label>

        <div class="field">
          <span class="field-label">模板</span>
          <div class="template-options">
            <button class="template-card" :class="{ active: template === 'long' }" type="button" @click="template = 'long'">
              <span class="template-icon"><Icon name="book" :size="20" /></span>
              <span class="template-copy">
                <strong>长篇分卷模板</strong>
                <small>初始 3 卷，每卷 1 章，适合分卷连载</small>
              </span>
              <span class="radio-dot" aria-hidden="true" />
            </button>
            <button class="template-card" :class="{ active: template === 'short' }" type="button" @click="template = 'short'">
              <span class="template-icon"><Icon name="file" :size="20" /></span>
              <span class="template-copy">
                <strong>短篇单章模板</strong>
                <small>初始 1 卷 1 章，适合短篇与随笔</small>
              </span>
              <span class="radio-dot" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="field">
          <span class="field-label">保存位置 <span class="optional">可更改</span></span>
          <div class="path-row">
            <div class="path-box" :title="parentDir">{{ parentDir || '使用默认书稿目录' }}</div>
            <button class="btn" type="button" @click="pickDir"><Icon name="folder" :size="15" />选择目录</button>
          </div>
          <p class="field-hint">书稿会以此目录为父目录，新建一个独立书稿文件夹。</p>
        </div>
      </div>
    </div>

    <div v-if="errorMessage" class="form-error">
      <Icon name="warning" :size="15" />{{ errorMessage }}
    </div>

    <template #footer>
      <div class="left">每本书稿相互隔离，复制书稿文件夹即可迁移。</div>
      <button class="btn" type="button" :disabled="creating" @click="emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="creating" @click="submit">
        <Icon v-if="!creating" name="feather" :size="15" />
        <Icon v-else name="clock" :size="15" class="spin" />
        {{ creating ? '正在建立书稿…' : '开新书' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.new-book-grid {
  display: grid;
  grid-template-columns: 176px minmax(0, 1fr);
  gap: 22px;
  padding-top: 6px;
}

.cover-picker {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cover-preview {
  width: 100%;
  aspect-ratio: 3 / 4;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-inset);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text-faint);
  font-size: var(--fs-12);
  overflow: hidden;
}

.cover-preview.has {
  border-style: solid;
  border-color: var(--border);
}

.cover-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.cover-name {
  margin: 0;
  font-size: var(--fs-11);
  color: var(--text-faint);
  line-height: 1.55;
  word-break: break-all;
}

.form-col {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.optional {
  color: var(--text-faint);
  font-size: 11px;
  margin-left: 4px;
}

.template-options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.template-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  text-align: left;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border);
  transition:
    transform var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) linear,
    background-color var(--dur-fast) linear;
}

.template-card:hover {
  border-color: var(--border-strong);
  background: var(--bg-hover);
}

.template-card:active {
  transform: scale(0.985);
}

.template-card.active {
  border-color: var(--border-focus);
  background: var(--accent-soft);
}

.template-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 9px;
  background: var(--bg-elevated);
  color: var(--accent-strong);
}

.template-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 16px;
}

.template-copy strong {
  font-size: var(--fs-13);
  color: var(--text-strong);
  font-weight: 600;
}

.template-copy small {
  font-size: var(--fs-11);
  color: var(--text-muted);
  line-height: 1.55;
}

.radio-dot {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid var(--border-strong);
}

.template-card.active .radio-dot {
  border-color: var(--accent);
}

.template-card.active .radio-dot::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 50%;
  background: var(--accent);
}

.path-row {
  display: flex;
  gap: 8px;
}

.path-box {
  flex: 1 1 auto;
  min-width: 0;
  height: 38px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.form-error {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 16px;
  padding: 9px 12px;
  border-radius: 8px;
  color: var(--danger);
  background: var(--danger-soft);
  font-size: var(--fs-12);
}
</style>