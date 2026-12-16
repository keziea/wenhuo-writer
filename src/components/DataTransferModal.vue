<script setup lang="ts">
/**
 * 服务需求：REQ-062；对应功能：FEAT-049（完整数据导出与导入）
 */
import { computed, ref } from 'vue';
import { api, type DataExportResult, type DataImportResult } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const busy = ref<'' | 'export' | 'import-zip' | 'import-folder'>('');
const error = ref('');
const lastExport = ref<DataExportResult | null>(null);
const lastImport = ref<DataImportResult | null>(null);

const currentSaveDir = computed(() => store.settings.defaultSaveDir || store.paths.defaultBooksDir || '默认书稿目录');

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function clearResult() {
  error.value = '';
  lastExport.value = null;
  lastImport.value = null;
}

async function runExport() {
  if (busy.value) return;
  clearResult();
  busy.value = 'export';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前章节还有内容未保存成功，导出已取消。';
      return;
    }
    const res = await api.exportAllData();
    if (!res) return;
    lastExport.value = res;
    const skipped = res.skippedCount ? `，跳过 ${res.skippedCount} 本无法读取的书稿` : '';
    toast.success(`已导出 ${res.bookCount} 本书稿${skipped}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = '';
  }
}

async function runImport(mode: 'zip' | 'folder') {
  if (busy.value) return;
  clearResult();
  busy.value = mode === 'zip' ? 'import-zip' : 'import-folder';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前章节还有内容未保存成功，导入已取消。';
      return;
    }
    const res = await api.importAllData(mode);
    if (!res) return;
    lastImport.value = res;
    await store.refreshAll();
    const settingsNote = res.settingsRestored ? '，软件设置已恢复' : '';
    toast.success(`已导入 ${res.booksImported} 本书稿${settingsNote}`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <Modal
    title="数据迁移"
    subtitle="换机、重装或刷机前，把全部书稿与软件设置打包带走"
    size="wide"
    :close-on-backdrop="!busy"
    :close-on-escape="!busy"
    @close="!busy && emit('close')"
  >
    <div class="data-transfer">
      <section class="dt-block">
        <div class="dt-head">
          <span class="dt-icon"><Icon name="export" :size="18" /></span>
          <div>
            <h3>导出完整数据</h3>
            <p>把书架上的全部书稿与软件设置打包成一个 ZIP，保存到你自己选择的文件夹。</p>
          </div>
        </div>
        <ul class="dt-facts">
          <li>包含：全部书稿的正文、卷章、设定资料、灵感碎片、版本快照、封面，以及主题、字体排版、快捷键与自动备份设置。</li>
          <li>不重复打包旧 ZIP 与「自动备份」目录，减小体积。</li>
          <li>当前书架共 {{ store.books.length }} 本；书稿当前保存位置：{{ currentSaveDir }}</li>
        </ul>
        <div class="dt-actions">
          <button class="btn btn-primary" type="button" :disabled="!!busy" @click="runExport">
            <Icon name="export" :size="16" />
            {{ busy === 'export' ? '正在打包…' : '导出完整数据（ZIP）' }}
          </button>
        </div>
      </section>

      <section class="dt-block">
        <div class="dt-head">
          <span class="dt-icon"><Icon name="import" :size="18" /></span>
          <div>
            <h3>导入完整数据</h3>
            <p>选择之前导出的 ZIP 数据包，或解压后的数据文件夹，把书稿与设置恢复到当前软件。</p>
          </div>
        </div>
        <ul class="dt-facts">
          <li>书稿会复制到当前书稿目录并在书架重新登记，不会改动原数据包。</li>
          <li>本机已有的同编号书稿会跳过，不覆盖本机内容。</li>
          <li>主题、排版、快捷键等设置随包恢复；书稿保存位置保持本机当前设置。</li>
        </ul>
        <div class="dt-actions">
          <button class="btn" type="button" :disabled="!!busy" @click="runImport('zip')">
            <Icon name="file" :size="16" />
            {{ busy === 'import-zip' ? '正在导入…' : '从 ZIP 数据包导入' }}
          </button>
          <button class="btn" type="button" :disabled="!!busy" @click="runImport('folder')">
            <Icon name="folder" :size="16" />
            {{ busy === 'import-folder' ? '正在导入…' : '从文件夹导入' }}
          </button>
        </div>
      </section>

      <div v-if="error" class="dt-message dt-error" role="alert">
        <Icon name="warning" :size="16" />
        <span>{{ error }}</span>
      </div>

      <div v-if="lastExport" class="dt-message dt-success">
        <Icon name="check" :size="16" />
        <div>
          <strong>导出完成：{{ lastExport.bookCount }} 本书稿 · {{ formatBytes(lastExport.totalBytes) }}</strong>
          <p class="dt-path">{{ lastExport.path }}</p>
          <p v-if="lastExport.skippedCount">另有 {{ lastExport.skippedCount }} 本无法读取的书稿未包含在数据包中。</p>
        </div>
      </div>

      <div v-if="lastImport" class="dt-message dt-success">
        <Icon name="check" :size="16" />
        <div class="dt-import-result">
          <strong>
            导入完成：导入 {{ lastImport.booksImported }} 本，跳过 {{ lastImport.booksSkipped }} 本
            <template v-if="lastImport.settingsRestored">，软件设置已恢复</template>
          </strong>
          <p class="dt-path">书稿已复制到：{{ lastImport.targetDir }}</p>
          <ul v-if="lastImport.importedBooks.length" class="dt-result-list">
            <li v-for="b in lastImport.importedBooks" :key="b.id">已导入《{{ b.title }}》</li>
          </ul>
          <ul v-if="lastImport.skippedBooks.length" class="dt-result-list skipped">
            <li v-for="(b, i) in lastImport.skippedBooks" :key="`${b.title}-${i}`">跳过《{{ b.title }}》：{{ b.reason }}</li>
          </ul>
        </div>
      </div>
    </div>

    <template #footer>
      <span class="dt-foot-note">数据只在本机读写；换机时把 ZIP 拷到新电脑后从这里导入即可。</span>
      <button class="btn btn-primary" type="button" :disabled="!!busy" @click="emit('close')">完成</button>
    </template>
  </Modal>
</template>

<style scoped>
.data-transfer {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dt-block {
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}

.dt-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.dt-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.dt-head h3 {
  margin: 1px 0 4px;
  font-size: var(--fs-14);
  font-weight: 650;
  color: var(--text-strong);
}

.dt-head p {
  margin: 0;
  font-size: var(--fs-12);
  line-height: 1.65;
  color: var(--text-muted);
}

.dt-facts {
  margin: 12px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: var(--fs-12);
  line-height: 1.65;
  color: var(--text);
}

.dt-facts li::marker {
  color: var(--accent);
}

.dt-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}

.dt-message {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 10px;
  font-size: var(--fs-12);
  line-height: 1.65;
}

.dt-message :deep(.icon) {
  margin-top: 2px;
}

.dt-error {
  color: var(--danger);
  background: var(--danger-soft);
}

.dt-success {
  color: var(--text);
  background: var(--accent-softer);
  border: 1px solid var(--border);
}

.dt-success strong {
  color: var(--text-strong);
  font-weight: 600;
}

.dt-success p {
  margin: 4px 0 0;
}

.dt-path {
  word-break: break-all;
  color: var(--text-muted);
}

.dt-import-result {
  min-width: 0;
  flex: 1;
}

.dt-result-list {
  margin: 8px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: var(--text);
}

.dt-result-list.skipped {
  color: var(--text-muted);
}

.dt-foot-note {
  margin-right: auto;
  color: var(--text-muted);
  font-size: var(--fs-12);
}
</style>