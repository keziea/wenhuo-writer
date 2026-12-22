<script setup lang="ts">
/**
 * AI 书稿模板弹窗：导出完整模板 ZIP、复制提示词、导入 AI 写好的工程（文件/文件夹/粘贴）
 * 服务需求：REQ-069、REQ-073；对应功能：FEAT-056、FEAT-060；依据：ADR-0012、ADR-0016、ADR-0017、ADR-0018
 */
import { onMounted, ref } from 'vue';
import { api, type AiTemplateExportResult, type AiTemplateImportResult } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const busy = ref<'' | 'export' | 'copy' | 'import-file' | 'import-folder' | 'import-paste'>('');
const error = ref('');
const lastExport = ref<AiTemplateExportResult | null>(null);
const lastImport = ref<AiTemplateImportResult | null>(null);
const importMode = ref<'file' | 'folder' | 'paste'>('file');
const pasteText = ref('');
const promptText = ref('');
const promptCopied = ref(false);
let copiedTimer: ReturnType<typeof setTimeout> | null = null;

onMounted(async () => {
  try {
    promptText.value = await api.getAiTemplatePrompt();
  } catch (_) {
    promptText.value = '';
  }
});

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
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
    const res = await api.exportAiTemplate();
    if (!res) return;
    lastExport.value = res;
    toast.success(`AI 书稿模板已导出（${res.fileCount} 个文件）`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = '';
  }
}

async function copyPrompt() {
  if (busy.value) return;
  clearResult();
  busy.value = 'copy';
  try {
    let text = promptText.value;
    if (!text) {
      text = await api.getAiTemplatePrompt();
      promptText.value = text;
    }
    await api.writeClipboardText(text);
    promptCopied.value = true;
    if (copiedTimer) clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      promptCopied.value = false;
    }, 2000);
    toast.success('提示词已复制，直接粘贴给外部 AI');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = '';
  }
}

async function runImport(mode: 'file' | 'folder' | 'paste') {
  if (busy.value) return;
  clearResult();
  if (mode === 'paste' && !pasteText.value.trim()) {
    error.value = '请先把 AI 的完整回复粘贴到文本框里，再点「解析并导入」。';
    return;
  }
  busy.value = mode === 'file' ? 'import-file' : mode === 'folder' ? 'import-folder' : 'import-paste';
  try {
    let res: AiTemplateImportResult | null = null;
    if (mode === 'paste') res = await api.importAiTemplatePaste(pasteText.value);
    else if (mode === 'file') res = await api.importAiTemplateFile();
    else res = await api.importAiTemplateFolder();
    if (!res) return;
    lastImport.value = res;
    if (mode === 'paste') pasteText.value = '';
    await store.refreshBooks();
    toast.success(`已导入《${res.title}》`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = '';
  }
}

async function openImported() {
  const item = lastImport.value;
  if (!item) return;
  emit('close');
  try {
    await store.openBookById(item.bookId);
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function onModalClose() {
  if (!busy.value) {
    if (copiedTimer) clearTimeout(copiedTimer);
    emit('close');
  }
}
</script>

<template>
  <Modal
    title="AI 书稿模板"
    subtitle="把完整模板交给任何 AI 写一本新书，再把成品导回文火直接阅读与续写"
    size="wide"
    :close-on-backdrop="!busy"
    :close-on-escape="!busy"
    @close="onModalClose"
  >
    <div class="ai-template">
      <ol class="at-flow" aria-label="使用步骤">
        <li><span class="at-flow-no">1</span><span><strong>导出完整模板</strong><em>得到一个 ZIP 模板工程</em></span></li>
        <li class="at-flow-arrow" aria-hidden="true"><Icon name="chevron-right" :size="14" /></li>
        <li><span class="at-flow-no">2</span><span><strong>交给任意 AI 创作</strong><em>按模板写好整本书</em></span></li>
        <li class="at-flow-arrow" aria-hidden="true"><Icon name="chevron-right" :size="14" /></li>
        <li><span class="at-flow-no">3</span><span><strong>导回文火打开</strong><em>卷章正文设定一并进来</em></span></li>
      </ol>

      <section class="at-block">
        <div class="at-head">
          <span class="at-icon"><Icon name="spark" :size="18" /></span>
          <div>
            <h3>导出完整模板（给 AI 用）</h3>
            <p>模板是一个标准书稿工程：含逐文件说明、一句话提示词、卷章结构、正文与章纲/卷纲示例、设定类型与固定模板，任何 AI 看懂就能照着写。</p>
          </div>
        </div>
        <ul class="at-facts">
          <li>包含《先读我-给AI的完整说明.md》《给AI的一句话提示词.txt》《wenhuo-book.json》与可直接修改的目录骨架。</li>
          <li>支持两种交付：AI 能写文件就给文件夹或 ZIP；只能聊天回复，就用「单文件文本包」把每个文件用标记包起来，文火同样能导入。</li>
          <li>模板完全离线生成，不包含你书架上的任何书稿内容；当前共 {{ store.books.length }} 本书稿。</li>
        </ul>
        <div class="at-actions">
          <button class="btn btn-primary" type="button" :disabled="!!busy" data-testid="ai-export-btn" @click="runExport">
            <Icon name="export" :size="16" />
            {{ busy === 'export' ? '正在打包模板…' : '导出完整模板（ZIP）' }}
          </button>
          <button class="btn" type="button" :disabled="!!busy" data-testid="ai-copy-prompt-btn" @click="copyPrompt">
            <Icon :name="promptCopied ? 'check' : 'copy'" :size="16" />
            {{ promptCopied ? '提示词已复制' : '复制给 AI 的提示词' }}
          </button>
        </div>
      </section>

      <section class="at-block">
        <div class="at-head">
          <span class="at-icon"><Icon name="import" :size="18" /></span>
          <div>
            <h3>导入 AI 写好的书稿</h3>
            <p>选择 AI 交付的工程即可生成一本新书稿：卷章顺序、正文、章纲、卷纲、设定卡片与灵感都会进入文火的永久数据。</p>
          </div>
        </div>

        <div class="at-tabs" role="tablist" aria-label="导入方式">
          <button
            type="button"
            role="tab"
            class="at-tab"
            :class="{ active: importMode === 'file' }"
            :aria-selected="importMode === 'file'"
            data-testid="ai-tab-file"
            @click="importMode = 'file'"
          >
            <Icon name="file" :size="14" />选择文件（ZIP / 文本包）
          </button>
          <button
            type="button"
            role="tab"
            class="at-tab"
            :class="{ active: importMode === 'folder' }"
            :aria-selected="importMode === 'folder'"
            data-testid="ai-tab-folder"
            @click="importMode = 'folder'"
          >
            <Icon name="folder" :size="14" />选择文件夹
          </button>
          <button
            type="button"
            role="tab"
            class="at-tab"
            :class="{ active: importMode === 'paste' }"
            :aria-selected="importMode === 'paste'"
            data-testid="ai-tab-paste"
            @click="importMode = 'paste'"
          >
            <Icon name="edit" :size="14" />粘贴 AI 回复
          </button>
        </div>

        <div v-if="importMode === 'file'" class="at-pane">
          <ul class="at-facts">
            <li>支持 AI 打包的 <code>.zip</code>，或按模板「单文件文本包」格式保存的 <code>.txt</code> / <code>.md</code>。</li>
            <li>文件里必须有 <code>wenhuo-book.json</code>，并保持 <code>01_正文/第NN卷/第NNNN章.md</code> 的目录结构。</li>
          </ul>
          <div class="at-actions">
            <button class="btn btn-primary" type="button" :disabled="!!busy" data-testid="ai-import-file-btn" @click="runImport('file')">
              <Icon name="upload" :size="16" />
              {{ busy === 'import-file' ? '正在导入…' : '选择文件并导入' }}
            </button>
          </div>
        </div>

        <div v-else-if="importMode === 'folder'" class="at-pane">
          <ul class="at-facts">
            <li>选择 AI 写好或你解压后的工程文件夹；文火会自动找到里面的 <code>wenhuo-book.json</code>（外层多一层目录也可以）。</li>
            <li>不需要数据库与 <code>.meta</code> 目录，文火导入时会自动生成。</li>
          </ul>
          <div class="at-actions">
            <button class="btn btn-primary" type="button" :disabled="!!busy" data-testid="ai-import-folder-btn" @click="runImport('folder')">
              <Icon name="folder" :size="16" />
              {{ busy === 'import-folder' ? '正在导入…' : '选择文件夹并导入' }}
            </button>
          </div>
        </div>

        <div v-else class="at-pane">
          <p class="at-pane-tip">把 AI 的整段回复原样粘贴进来（不用手动拆文件），每个文件以 <code>===WENHUO-FILE: 相对路径===</code> 开头、<code>===WENHUO-END===</code> 结尾。</p>
          <textarea
            v-model="pasteText"
            class="at-textarea"
            spellcheck="false"
            data-testid="ai-paste-input"
            placeholder="===WENHUO-FILE: wenhuo-book.json===&#10;{ ... }&#10;===WENHUO-FILE: 01_正文/第01卷/第0001章.md===&#10;第一章正文……&#10;===WENHUO-END==="
          ></textarea>
          <div class="at-actions">
            <button
              class="btn btn-primary"
              type="button"
              :disabled="!!busy || !pasteText.trim()"
              data-testid="ai-import-paste-btn"
              @click="runImport('paste')"
            >
              <Icon name="spark" :size="16" />
              {{ busy === 'import-paste' ? '正在解析并导入…' : '解析并导入' }}
            </button>
            <span class="at-hint">{{ pasteText.trim() ? `已粘贴 ${pasteText.length.toLocaleString()} 字符` : '也可以直接粘贴 AI 给出的 json 片段？请确保包含完整文件标记' }}</span>
          </div>
        </div>
      </section>

      <div v-if="error" class="at-message at-error" role="alert" data-testid="ai-error">
        <Icon name="warning" :size="16" />
        <span>{{ error }}</span>
      </div>

      <div v-if="lastExport" class="at-message at-success" data-testid="ai-export-result">
        <Icon name="check" :size="16" />
        <div>
          <strong>模板已导出：{{ lastExport.fileCount }} 个文件 · {{ formatBytes(lastExport.totalBytes) }}</strong>
          <p class="at-path">{{ lastExport.path }}</p>
          <p>把这个 ZIP / 解压后的文件夹发给任意 AI，并附上《给AI的一句话提示词.txt》即可开始创作；写完回到这里导入。</p>
        </div>
      </div>

      <div v-if="lastImport" class="at-message at-success" data-testid="ai-import-result">
        <Icon name="check" :size="16" />
        <div class="at-result">
          <strong>导入完成：《{{ lastImport.title }}》</strong>
          <div class="at-result-stats">
            <span><b>{{ lastImport.volumeCount }}</b> 卷</span>
            <span><b>{{ lastImport.chapterCount }}</b> 章</span>
            <span><b>{{ lastImport.cardCount }}</b> 张设定卡片</span>
            <span><b>{{ lastImport.inspirationCount }}</b> 条灵感</span>
          </div>
          <p class="at-path">{{ lastImport.folderPath }}</p>
          <ul v-if="lastImport.warnings.length" class="at-warn-list">
            <li v-for="(w, i) in lastImport.warnings" :key="`w-${i}`">{{ w }}</li>
          </ul>
          <p v-if="lastImport.skippedFiles.length" class="at-muted">已忽略非书稿文件：{{ lastImport.skippedFiles.join('、') }}</p>
          <div class="at-actions">
            <button class="btn btn-primary" type="button" data-testid="ai-open-imported-btn" @click="openImported">
              <Icon name="book" :size="16" />打开《{{ lastImport.title }}》
            </button>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <span class="at-foot-note">全程本机读写、不联网、不调用 AI；导入只解析纯文本并生成书稿，不执行任何脚本。</span>
      <button class="btn btn-primary" type="button" :disabled="!!busy" @click="onModalClose">完成</button>
    </template>
  </Modal>
</template>

<style scoped>
.ai-template {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.at-flow {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 10px 14px;
  list-style: none;
  border-radius: 12px;
  background: var(--accent-softer);
  border: 1px solid var(--border);
}

.at-flow li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.at-flow > li:not(.at-flow-arrow) {
  flex: 1;
}

.at-flow-no {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: var(--fs-12);
  font-weight: 700;
}

.at-flow strong {
  display: block;
  font-size: var(--fs-12);
  font-weight: 650;
  color: var(--text-strong);
  line-height: 1.45;
}

.at-flow em {
  display: block;
  font-style: normal;
  font-size: var(--fs-11);
  color: var(--text-muted);
  line-height: 1.45;
}

.at-flow-arrow {
  flex: none;
  color: var(--text-faint);
}

.at-block {
  padding: 16px 18px;
  border-radius: 14px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
}

.at-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.at-icon {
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

.at-head h3 {
  margin: 1px 0 4px;
  font-size: var(--fs-14);
  font-weight: 650;
  color: var(--text-strong);
}

.at-head p {
  margin: 0;
  font-size: var(--fs-12);
  line-height: 1.65;
  color: var(--text-muted);
}

.at-facts {
  margin: 12px 0 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: var(--fs-12);
  line-height: 1.65;
  color: var(--text);
}

.at-facts li::marker {
  color: var(--accent);
}

.at-facts code,
.at-pane-tip code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--bg-sunken, rgba(127, 127, 127, 0.12));
  font-size: 0.94em;
  color: var(--text-strong);
}

.at-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
}

.at-hint {
  font-size: var(--fs-11);
  color: var(--text-muted);
}

.at-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
  padding: 4px;
  border-radius: 11px;
  background: var(--bg-sunken, rgba(127, 127, 127, 0.1));
  width: fit-content;
  max-width: 100%;
}

.at-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted);
  font-size: var(--fs-12);
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.at-tab:hover {
  color: var(--text-strong);
}

.at-tab.active {
  background: var(--bg-elevated);
  border-color: var(--border);
  color: var(--text-strong);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.at-pane {
  margin-top: 12px;
}

.at-pane-tip {
  margin: 0 0 8px;
  font-size: var(--fs-12);
  line-height: 1.65;
  color: var(--text-muted);
}

.at-textarea {
  width: 100%;
  min-height: 150px;
  max-height: 300px;
  padding: 11px 13px;
  border-radius: 10px;
  border: 1px solid var(--border-strong, var(--border));
  background: var(--bg-input, var(--bg-elevated));
  color: var(--text-strong);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, 'Noto Sans Mono CJK SC', monospace;
  font-size: var(--fs-12);
  line-height: 1.65;
  resize: vertical;
  outline: none;
  box-sizing: border-box;
}

.at-textarea:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-softer);
}

.at-textarea::placeholder {
  color: var(--text-placeholder, var(--text-faint));
  opacity: 1;
}

.at-message {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 10px;
  font-size: var(--fs-12);
  line-height: 1.65;
}

.at-message :deep(.icon) {
  margin-top: 2px;
  flex: none;
}

.at-error {
  color: var(--danger);
  background: var(--danger-soft);
}

.at-error span {
  white-space: pre-wrap;
  word-break: break-word;
}

.at-success {
  color: var(--text);
  background: var(--accent-softer);
  border: 1px solid var(--border);
}

.at-success strong {
  color: var(--text-strong);
  font-weight: 600;
}

.at-success p {
  margin: 4px 0 0;
}

.at-result {
  min-width: 0;
  flex: 1;
}

.at-result-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 7px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.at-result-stats b {
  color: var(--text-strong);
  font-weight: 650;
}

.at-path {
  word-break: break-all;
  color: var(--text-muted);
}

.at-warn-list {
  margin: 7px 0 0;
  padding-left: 18px;
  color: var(--text);
}

.at-muted {
  color: var(--text-muted);
}

.at-foot-note {
  margin-right: auto;
  color: var(--text-muted);
  font-size: var(--fs-12);
}

@media (max-width: 820px) {
  .at-flow {
    flex-direction: column;
    align-items: stretch;
  }

  .at-flow-arrow {
    display: none;
  }
}
</style>