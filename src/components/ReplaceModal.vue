<script setup lang="ts">
/**
 * 服务需求：REQ-036、REQ-037；对应功能：FEAT-028、FEAT-029
 */
import { computed, onMounted, ref, watch } from 'vue';
import { api, type SearchResult } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const query = ref('');
const replacement = ref('');
const isRegex = ref(false);
const caseSensitive = ref(false);
const searching = ref(false);
const replacing = ref(false);
const error = ref('');
const result = ref<SearchResult | null>(null);
const doneMessage = ref('');
const previewed = ref({ query: '', isRegex: false, caseSensitive: false });
const inputRef = ref<HTMLInputElement | null>(null);

const optionsStale = computed(() => {
  if (!result.value) return false;
  return (
    previewed.value.query !== query.value ||
    previewed.value.isRegex !== isRegex.value ||
    previewed.value.caseSensitive !== caseSensitive.value
  );
});

const canReplace = computed(
  () => !!result.value && result.value.total > 0 && !optionsStale.value && !replacing.value && !searching.value
);

const regexInvalid = computed(() => {
  if (!isRegex.value || !query.value) return '';
  try {
    new RegExp(query.value, caseSensitive.value ? 'g' : 'gi');
    return '';
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
});

watch([query, replacement], () => {
  error.value = '';
  doneMessage.value = '';
});

function onInputEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  void runPreview();
}

async function runPreview() {
  const bookId = store.currentBookId;
  if (!bookId) return;
  error.value = '';
  doneMessage.value = '';
  if (!query.value) {
    error.value = '请输入要检索的内容。';
    return;
  }
  if (regexInvalid.value) {
    error.value = `正则表达式无效：${regexInvalid.value}`;
    return;
  }
  searching.value = true;
  result.value = null;
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前章节还有内容未保存成功，请稍后再试。';
      return;
    }
    const res = await api.searchBook(bookId, query.value, {
      isRegex: isRegex.value,
      caseSensitive: caseSensitive.value,
    });
    result.value = res;
    previewed.value = { query: query.value, isRegex: isRegex.value, caseSensitive: caseSensitive.value };
    if (res.total === 0) error.value = '全书没有找到匹配内容。';
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    searching.value = false;
  }
}

async function runReplace() {
  const bookId = store.currentBookId;
  if (!bookId || !canReplace.value) return;
  replacing.value = true;
  error.value = '';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前章节还有内容未保存成功，替换已取消。';
      return;
    }
    const res = await api.replaceBook(bookId, query.value, replacement.value, {
      isRegex: isRegex.value,
      caseSensitive: caseSensitive.value,
    });
    await store.applyBookStateEnsureChapter(res.state);
    await store.reloadCurrentChapter();
    doneMessage.value = `已替换 ${res.replaced} 处，涉及 ${res.changedChapters} 章。替换前的版本已自动存入各章快照。`;
    result.value = null;
    toast.success(`已替换 ${res.replaced} 处`);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    replacing.value = false;
  }
}

onMounted(() => {
  window.setTimeout(() => inputRef.value?.focus(), 40);
});
</script>

<template>
  <Modal title="全书检索与替换" subtitle="先看命中结果，再决定替换；跨卷跨章生效" size="wide" @close="emit('close')">
    <div class="replace-cols">
      <div class="replace-inputs">
        <label class="field">
          <span>查找</span>
          <input
            ref="inputRef"
            v-model="query"
            class="input"
            type="text"
            placeholder="要查找的文字或正则表达式"
            @keydown.enter="onInputEnter"
          />
        </label>
        <label class="field">
          <span>替换为</span>
          <input
            v-model="replacement"
            class="input"
            type="text"
            placeholder="留空表示删除；正则模式支持 $1 引用分组"
            @keydown.enter="onInputEnter"
          />
        </label>
        <div class="option-row">
          <label class="check">
            <input v-model="isRegex" type="checkbox" />
            <span>正则表达式</span>
          </label>
          <label class="check">
            <input v-model="caseSensitive" type="checkbox" />
            <span>区分大小写</span>
          </label>
        </div>
        <p v-if="regexInvalid" class="inline-error">正则无效：{{ regexInvalid }}</p>
        <p class="field-note">
          普通模式按字面匹配替换；正则模式可写分组与 <code>$1</code>。替换会先为受影响章节生成「替换前」快照。
        </p>
      </div>

      <div class="replace-preview">
        <div class="preview-head">
          <span>预览</span>
          <template v-if="result">
            <span class="preview-count">共 {{ result.total }} 处{{ result.truncated ? '（仅显示前 ' + result.matches.length + ' 条）' : '' }}</span>
          </template>
        </div>

        <div v-if="doneMessage" class="done-box">
          <Icon name="check" :size="16" />
          <span>{{ doneMessage }}</span>
        </div>

        <div v-else-if="searching" class="preview-empty">正在检索全书…</div>

        <div v-else-if="optionsStale" class="stale-box">
          <Icon name="warning" :size="15" />
          <span>查找或选项已改动，下方是旧条件的预览结果，请重新预览后再替换。</span>
        </div>

        <div v-if="!searching && result && result.matches.length" class="matches" :class="{ stale: optionsStale }">
          <div v-for="(m, i) in result.matches" :key="i" class="match-row">
            <div class="match-loc">
              <span>{{ m.volumeLabel }}</span>
              <i>·</i>
              <span>{{ m.chapterLabel }}</span>
              <i>·</i>
              <span>第 {{ m.lineNumber }} 行</span>
            </div>
            <div class="match-snippet">
              <span class="ctx">{{ m.before }}</span><mark>{{ m.matched || '（空匹配）' }}</mark><span class="ctx">{{ m.after }}</span>
            </div>
          </div>
        </div>

        <div v-else-if="!searching && !result && !doneMessage" class="preview-empty">
          输入查找内容后点「预览命中」，这里会列出全书匹配位置。
        </div>

        <div v-else-if="!searching && result && !result.matches.length" class="preview-empty">
          没有匹配结果。
        </div>
      </div>
    </div>

    <p v-if="error && !regexInvalid" class="inline-error footer-error">{{ error }}</p>

    <template #footer>
      <button class="btn" type="button" @click="emit('close')">关闭</button>
      <button class="btn" type="button" :disabled="searching || replacing" @click="runPreview">
        <Icon name="search" :size="14" />
        {{ searching ? '检索中…' : '预览命中' }}
      </button>
      <button class="btn btn-primary" type="button" :disabled="!canReplace" @click="runReplace">
        <Icon name="replace" :size="14" />
        {{ replacing ? '替换中…' : '确认替换' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.replace-cols {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) minmax(280px, 1.25fr);
  gap: 20px;
  min-height: 330px;
}

.replace-inputs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.option-row {
  display: flex;
  gap: 18px;
  padding: 2px 0;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-12);
  color: var(--text);
  cursor: pointer;
  user-select: none;
}

.check input {
  accent-color: var(--accent);
  width: 14px;
  height: 14px;
}

.field-note {
  margin: 0;
  font-size: var(--fs-11);
  line-height: 1.75;
  color: var(--text-faint);
}

.field-note code {
  font-family: var(--font-mono);
  color: var(--accent-strong);
  font-size: 0.95em;
}

.replace-preview {
  min-width: 0;
  display: flex;
  flex-direction: column;
  border-left: 1px solid var(--border);
  padding-left: 18px;
}

.preview-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--text-strong);
}

.preview-count {
  font-weight: 400;
  font-size: var(--fs-11);
  color: var(--text-muted);
}

.matches {
  flex: 1;
  min-height: 0;
  max-height: 300px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-right: 4px;
}

.matches.stale {
  opacity: 0.5;
}

.match-row {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
}

.match-loc {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 10.5px;
  color: var(--text-faint);
  margin-bottom: 4px;
}

.match-loc i {
  font-style: normal;
  opacity: 0.7;
}

.match-snippet {
  font-size: var(--fs-12);
  line-height: 1.7;
  color: var(--text);
  word-break: break-word;
}

.match-snippet mark {
  background: var(--accent-soft);
  color: var(--accent-strong);
  border-radius: 3px;
  padding: 1px 2px;
  font-weight: 500;
}

.ctx {
  color: var(--text-muted);
}

.preview-empty,
.stale-box,
.done-box {
  font-size: var(--fs-12);
  line-height: 1.75;
  color: var(--text-faint);
  padding: 14px 12px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px dashed var(--border);
}

.stale-box,
.done-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 9px;
  border-style: solid;
}

.stale-box {
  color: var(--amber);
}

.done-box {
  color: var(--green);
  border-color: color-mix(in srgb, var(--green) 30%, var(--border));
}

.inline-error {
  margin: 0;
  color: var(--danger);
  font-size: var(--fs-12);
  line-height: 1.6;
}

.footer-error {
  margin-top: 12px;
}
</style>