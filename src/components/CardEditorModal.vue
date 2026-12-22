<script setup lang="ts">
/**
 * 服务需求：REQ-065、REQ-072；对应功能：FEAT-052、FEAT-059（设定卡片大弹窗编辑、固定模板复制与批量导入、跨类型关联选择器）
 * 依据：ADR-0008、ADR-0015（固定格式与解析规则见 ADR-0008 与 30 手册）
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { api, type CardTemplateParseResult, type CardType, type SettingCard, type SettingCardField } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { buildCardTemplate } from '../utils/cardTemplates';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const props = withDefaults(
  defineProps<{
    card?: SettingCard | null;
    initialKind?: string;
    initialTab?: 'form' | 'template';
    initialCount?: number;
    cardTypes: CardType[];
  }>(),
  { card: null, initialKind: '', initialTab: 'form', initialCount: 1 }
);
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'saved', payload: { kind: string; count: number; created: boolean }): void;
}>();

const store = useAppStore();
const toast = useToastStore();
const isEdit = computed(() => !!props.card);
const tab = ref<'form' | 'template'>(props.card ? 'form' : props.initialTab);

function typeNames() {
  return props.cardTypes.map((t) => t.name);
}

function fieldsFor(kind: string) {
  const found = props.cardTypes.find((t) => t.name === kind);
  return found && found.fields.length ? [...found.fields] : [];
}

function defaultKind() {
  if (props.card?.kind) return props.card.kind;
  if (props.initialKind) return props.initialKind;
  return props.cardTypes[0]?.name || '人物';
}

const draftKind = ref(defaultKind());
const draftTitle = ref(props.card?.title || '');
const orderInput = ref(props.card?.order != null ? String(props.card.order) : '');

function initialFields(): SettingCardField[] {
  if (props.card) {
    return props.card.fields.length
      ? props.card.fields.map((f) => ({ key: f.key, value: f.value }))
      : [{ key: '', value: '' }];
  }
  const defaults = fieldsFor(draftKind.value);
  const rows = defaults.map((key) => ({ key, value: '' }));
  return rows.length ? rows : [{ key: '', value: '' }];
}
const draftFields = ref<SettingCardField[]>(initialFields());
const savingCard = ref(false);

function addField() {
  draftFields.value.push({ key: '', value: '' });
}

function removeField(index: number) {
  draftFields.value.splice(index, 1);
  if (!draftFields.value.length) draftFields.value.push({ key: '', value: '' });
  if (pickerRow.value === index) pickerRow.value = null;
  else if (pickerRow.value !== null && pickerRow.value > index) pickerRow.value -= 1;
}

// ---------- 跨类型关联已有卡片 ----------
const pickerRow = ref<number | null>(null);
const pickerQuery = ref('');

function togglePicker(index: number) {
  if (pickerRow.value === index) {
    pickerRow.value = null;
    return;
  }
  pickerRow.value = index;
  pickerQuery.value = '';
}

const pickerCandidates = computed(() => {
  const q = pickerQuery.value.trim().toLowerCase();
  const selfId = props.card?.id || '';
  const list = store.cards.filter((c) => {
    if (c.id === selfId) return false;
    if (!q) return true;
    return `${c.title} ${c.kind}`.toLowerCase().includes(q);
  });
  return list.slice().sort((a, b) => {
    const kindDiff = String(a.kind || '').localeCompare(String(b.kind || ''), 'zh-CN');
    if (kindDiff !== 0) return kindDiff;
    return String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN');
  });
});

function pickTarget(card: SettingCard) {
  const index = pickerRow.value;
  if (index === null) return;
  const row = draftFields.value[index];
  if (!row) return;
  const title = card.title.trim();
  if (!title) return;
  const current = row.value.trim();
  const sameTitleCount = store.cards.filter((c) => c.id !== card.id && c.title.trim() === title).length;
  // 同名卡片多于一张时写入「标题（类型）」，既保留可读性，也让自动关联按类型精确消歧
  const token = sameTitleCount > 1 ? `${title}（${card.kind}）` : title;
  if (!current) row.value = token;
  else if (!current.includes(title)) row.value = `${current}、${token}`;
  if (!row.key.trim() && isEdit.value) row.key = `${card.kind}关联`;
  pickerRow.value = null;
  pickerQuery.value = '';
}

function onKindInputBlur() {
  if (isEdit.value) return;
  const blank = draftFields.value.every((f) => !f.value.trim());
  if (!blank) return;
  const defaults = fieldsFor(draftKind.value.trim());
  if (!defaults.length) return;
  const existingKeys = new Set(draftFields.value.map((f) => f.key.trim()).filter(Boolean));
  draftFields.value = [
    ...defaults.map((key) => ({ key, value: '' })),
    ...draftFields.value.filter((f) => f.key.trim() && !defaults.includes(f.key.trim()) && existingKeys.has(f.key.trim())),
  ];
  if (!draftFields.value.length) draftFields.value = [{ key: '', value: '' }];
}

async function saveCard() {
  const bookId = store.currentBookId;
  if (!bookId || savingCard.value) return;
  const title = draftTitle.value.trim();
  if (!title) {
    toast.info('先写一个卡片名称，方便检索与自动关联');
    return;
  }
  const kind = draftKind.value.trim() || props.cardTypes[0]?.name || '人物';
  const orderNum = Number(orderInput.value);
  const order = orderInput.value.trim() && Number.isFinite(orderNum) && orderNum >= 1 ? Math.floor(orderNum) : null;
  const fields = draftFields.value
    .map((f) => ({ key: f.key.trim(), value: f.value.trim() }))
    .filter((f) => f.key && f.value);
  savingCard.value = true;
  try {
    const list = await api.saveCard(bookId, {
      id: props.card?.id || undefined,
      kind,
      title: title.slice(0, 80),
      fields,
      order,
    } as Partial<SettingCard>);
    store.cards = list;
    store.cardTypes = await api.listCardTypes(bookId);
    toast.success(isEdit.value ? '设定卡片已更新' : '设定卡片已创建');
    emit('saved', { kind, count: 1, created: !isEdit.value });
  } catch (err) {
    toast.error(`保存设定卡片失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    savingCard.value = false;
  }
}

// ---------- 固定模板 / 批量导入 ----------
const templateKind = ref(draftKind.value || props.cardTypes[0]?.name || '人物');
const templateCount = ref(Math.max(1, Math.min(30, Math.floor(Number(props.initialCount) || 1))));
const templateText = computed(() =>
  buildCardTemplate(
    { name: templateKind.value || '人物', fields: fieldsFor(templateKind.value) },
    templateCount.value
  )
);

async function copyText(text: string) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {
    // fall through to legacy copy
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

async function copyTemplate() {
  const ok = await copyText(templateText.value);
  if (ok) toast.success('固定模板已复制，可发给 AI 按格式创作，再把结果粘回右侧');
  else toast.error('复制失败，请手动选中左侧模板文字复制');
}

const importText = ref('');
const parsed = ref<CardTemplateParseResult | null>(null);
const parsing = ref(false);
const parseError = ref('');
let parseTimer: number | null = null;
let parseSeq = 0;

function scheduleParse() {
  if (parseTimer !== null) window.clearTimeout(parseTimer);
  parseError.value = '';
  const text = importText.value;
  if (!text.trim()) {
    parsed.value = null;
    parsing.value = false;
    return;
  }
  parsing.value = true;
  const seq = ++parseSeq;
  parseTimer = window.setTimeout(async () => {
    parseTimer = null;
    const bookId = store.currentBookId;
    if (!bookId) {
      parsing.value = false;
      return;
    }
    try {
      const res = await api.parseCardTemplate(bookId, text, templateKind.value || '人物');
      if (seq !== parseSeq) return;
      parsed.value = res;
      parseError.value = '';
    } catch (err) {
      if (seq !== parseSeq) return;
      parsed.value = null;
      parseError.value = err instanceof Error ? err.message : String(err);
    } finally {
      if (seq === parseSeq) parsing.value = false;
    }
  }, 180);
}

watch(importText, scheduleParse);
watch(templateKind, () => {
  if (importText.value.trim()) scheduleParse();
});

onBeforeUnmount(() => {
  if (parseTimer !== null) window.clearTimeout(parseTimer);
});

const parsedCards = computed(() => parsed.value?.cards || []);
const importErrors = computed(() => {
  if (parseError.value) return [parseError.value];
  return parsed.value?.errors || [];
});
const importWarnings = computed(() => parsed.value?.warnings || []);
const canImport = computed(
  () => !parsing.value && !importErrors.value.length && parsedCards.value.length > 0 && !savingCard.value
);

async function saveImported() {
  const bookId = store.currentBookId;
  const cards = parsed.value?.cards || [];
  if (!bookId || !canImport.value || !cards.length) return;
  savingCard.value = true;
  try {
    store.cards = await api.saveCards(bookId, cards);
    store.cardTypes = await api.listCardTypes(bookId);
    const firstKind = cards[0].kind;
    toast.success(`已按模板创建 ${cards.length} 张设定卡片`);
    emit('saved', { kind: firstKind, count: cards.length, created: true });
  } catch (err) {
    toast.error(`批量创建设定卡片失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    savingCard.value = false;
  }
}

function switchTab(next: 'form' | 'template') {
  if (isEdit.value && next === 'template') return;
  tab.value = next;
}
</script>

<template>
  <Modal
    :title="isEdit ? '编辑设定卡片' : '新建设定卡片'"
    :subtitle="
      isEdit
        ? '字段按顺序依次排列；字段值写另一张卡片的完整名称即可自动关联。'
        : '可以逐项填写，也可以复制固定模板交给 AI 创作后整段粘回批量创建。'
    "
    size="xwide"
    @close="emit('close')"
  >
    <div class="card-editor">
      <div v-if="!isEdit" class="editor-tabs" role="tablist">
        <button
          class="editor-tab"
          :class="{ active: tab === 'form' }"
          type="button"
          role="tab"
          :aria-selected="tab === 'form'"
          @click="switchTab('form')"
        >
          <Icon name="edit" :size="13" />
          逐项填写
        </button>
        <button
          class="editor-tab"
          :class="{ active: tab === 'template' }"
          type="button"
          role="tab"
          :aria-selected="tab === 'template'"
          data-tab="template"
          @click="switchTab('template')"
        >
          <Icon name="file" :size="13" />
          固定模板 / 批量导入
        </button>
      </div>

      <!-- 逐项填写 -->
      <div v-if="tab === 'form'" class="edit-form">
        <div class="form-grid">
          <label class="field-label">
            <span>类型</span>
            <input
              v-model="draftKind"
              class="input"
              list="wenhuo-card-kinds"
              maxlength="16"
              placeholder="人物 / 势力 / 地点 / 道具，或自建"
              @blur="onKindInputBlur"
            />
            <datalist id="wenhuo-card-kinds">
              <option v-for="t in cardTypes" :key="t.name" :value="t.name" />
            </datalist>
          </label>
          <label class="field-label">
            <span>名称</span>
            <input
              v-model="draftTitle"
              class="input"
              maxlength="80"
              placeholder="例如：沈青梧"
              autofocus
              @keydown.enter="saveCard"
            />
          </label>
          <label class="field-label order-label">
            <span>排序（可选）</span>
            <input v-model="orderInput" class="input" type="number" min="1" step="1" placeholder="留空按更新时间；1 在最前" />
          </label>
        </div>
        <p class="form-hint">
          类型可直接输入新名称，保存后会自动加入类型栏；字段值写另一张卡片的完整名称（如「所属势力：青灯宗」「上级地点：木川郡」），或点字段右侧的「关联」按钮直接挑选已有卡片（可跨设定类型），保存后自动连线并可点击跳转。
        </p>

        <div class="fields-head">
          <span>字段（按顺序展示）</span>
          <button class="btn btn-sm" type="button" @click="addField">
            <Icon name="plus" :size="12" />
            加一行
          </button>
        </div>
        <div class="field-rows">
          <div v-for="(f, i) in draftFields" :key="i" class="field-row-wrap">
            <div class="field-row">
              <span class="field-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <input v-model="f.key" class="input field-key" maxlength="30" placeholder="字段名，如 年龄" />
              <textarea v-model="f.value" class="input field-value" rows="1" maxlength="600" placeholder="内容；写另一张卡片的名称可自动关联" />
              <button
                class="icon-btn sm field-link-btn"
                :class="{ active: pickerRow === i }"
                type="button"
                :title="pickerRow === i ? '收起关联卡片' : '关联已有设定卡片（可跨类型）'"
                @click="togglePicker(i)"
              >
                <Icon name="link" :size="13" />
              </button>
              <button class="icon-btn sm danger" type="button" title="删除这一行" @click="removeField(i)">
                <Icon name="x" :size="13" />
              </button>
            </div>
            <div v-if="pickerRow === i" class="field-picker">
              <div class="picker-head">
                <span>选择要关联的设定卡片（跨类型可用）</span>
                <button class="picker-close" type="button" @click="pickerRow = null">收起</button>
              </div>
              <input
                v-model="pickerQuery"
                class="input picker-search"
                maxlength="60"
                placeholder="搜索卡片名称或类型…"
                @keydown.enter.prevent
              />
              <div v-if="pickerCandidates.length" class="picker-list">
                <button
                  v-for="c in pickerCandidates"
                  :key="c.id"
                  class="picker-item"
                  type="button"
                  :title="`关联到${c.kind}设定「${c.title}」`"
                  @click="pickTarget(c)"
                >
                  <span class="picker-kind">{{ c.kind }}</span>
                  <span class="picker-title">{{ c.title || '未命名设定' }}</span>
                  <Icon name="plus" :size="11" />
                </button>
              </div>
              <div v-else class="picker-empty">没有匹配的卡片；可以先保存当前卡片，再为被关联对象建卡。</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 固定模板 / 批量导入 -->
      <div v-else class="template-workspace">
        <section class="template-pane">
          <header class="pane-head">
            <span class="pane-step">①</span>
            <div>
              <strong>复制固定模板给 AI</strong>
              <p>模板包含完整格式说明；把内容发给任意 AI，让它按模板创作后回到右侧粘贴。</p>
            </div>
          </header>
          <div class="template-controls">
            <label class="mini-field">
              <span>类型</span>
              <select v-model="templateKind" class="input">
                <option v-for="t in cardTypes" :key="t.name" :value="t.name">{{ t.name }}</option>
              </select>
            </label>
            <label class="mini-field count-field">
              <span>一次生成</span>
              <input v-model.number="templateCount" class="input" type="number" min="1" max="30" step="1" />
              <em>张</em>
            </label>
            <button class="btn btn-primary copy-template-btn" type="button" @click="copyTemplate">
              <Icon name="copy" :size="13" />
              复制固定模板
            </button>
          </div>
          <pre class="template-pre">{{ templateText }}</pre>
        </section>

        <section class="import-pane">
          <header class="pane-head">
            <span class="pane-step">②</span>
            <div>
              <strong>粘贴 AI 结果并保存</strong>
              <p>严格格式：字段名与内容用中文全角冒号「：」分隔；多张卡片用单独一行 --- 分开；【顺序】决定展示顺序。</p>
            </div>
          </header>
          <textarea
            v-model="importText"
            class="input import-textarea"
            spellcheck="false"
            placeholder="把 AI 按模板生成的内容整段粘贴到这里。例如：&#10;&#10;【类型】地点&#10;【名称】木川郡&#10;【顺序】1&#10;【字段】&#10;上级地点：&#10;简介：蜀地北境大郡。"
          />
          <div class="import-feedback" aria-live="polite">
            <span v-if="parsing" class="fb-muted">正在解析…</span>
            <template v-else-if="importText.trim() && parsed">
              <span v-if="importErrors.length" class="fb-err">{{ importErrors[0] }}</span>
              <span v-else class="fb-ok">已解析 {{ parsedCards.length }} 张卡片，可以保存</span>
              <span v-if="importWarnings.length" class="fb-warn">{{ importWarnings[0] }}</span>
            </template>
            <span v-else class="fb-muted">粘贴后会自动识别并预览；确认无误再点保存。</span>
          </div>

          <div v-if="parsedCards.length" class="parsed-list">
            <article v-for="(c, i) in parsedCards.slice(0, 40)" :key="i" class="parsed-item">
              <span class="parsed-no">{{ i + 1 }}</span>
              <span class="parsed-kind">{{ c.kind }}</span>
              <strong class="parsed-title">{{ c.title }}</strong>
              <span v-if="c.order != null" class="parsed-order">排序 {{ c.order }}</span>
              <span class="parsed-fields">{{ c.fields.length }} 个字段</span>
            </article>
            <div v-if="parsedCards.length > 40" class="parsed-more">还有 {{ parsedCards.length - 40 }} 张未在预览中显示，保存时会全部创建。</div>
          </div>
          <div v-if="importErrors.length > 1" class="import-errors">
            <div v-for="(e, i) in importErrors.slice(1, 4)" :key="i">{{ e }}</div>
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <div class="left">
        <template v-if="tab === 'template'">
          {{ parsedCards.length ? `共 ${parsedCards.length} 张待创建` : '固定模板可反复使用' }} · 完全离线，不含 AI
        </template>
        <template v-else>名称留空不能保存；其他字段可稍后再补</template>
      </div>
      <button class="btn" type="button" @click="emit('close')">取消</button>
      <button
        v-if="tab === 'form'"
        class="btn btn-primary"
        type="button"
        :disabled="savingCard"
        @click="saveCard"
      >
        {{ savingCard ? '保存中…' : '保存卡片' }}
      </button>
      <button
        v-else
        class="btn btn-primary"
        type="button"
        :disabled="!canImport"
        @click="saveImported"
      >
        <Icon name="save" :size="13" />
        {{ savingCard ? '保存中…' : `保存 ${parsedCards.length || 0} 张卡片` }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.card-editor {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.editor-tabs {
  display: inline-flex;
  align-self: flex-start;
  gap: 3px;
  padding: 3px;
  border-radius: 11px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
}

.editor-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 31px;
  padding: 0 12px;
  border-radius: 8px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.editor-tab:hover {
  color: var(--text-strong);
}

.editor-tab.active {
  background: var(--bg-elevated);
  color: var(--text-strong);
  box-shadow: var(--shadow-1);
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1.25fr 0.72fr;
  gap: 10px;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: var(--fs-11);
  color: var(--text-muted);
}

.field-label .input {
  height: 36px;
  font-size: var(--fs-13);
}

.form-hint {
  margin: -2px 0 0;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--accent-softer);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, var(--border));
  color: var(--text-muted);
  font-size: 11px;
  line-height: 1.7;
}

.fields-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--fs-12);
  color: var(--text-muted);
  margin-top: 2px;
}

.field-rows {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.field-row-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
}

.field-link-btn.active {
  color: var(--accent-strong);
  border-color: var(--accent);
  background: var(--accent-soft);
}

.field-picker {
  margin-left: 27px;
  padding: 9px 10px 10px;
  border-radius: 11px;
  border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--border));
  background: var(--bg-inset);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
}

.picker-close {
  flex: none;
  font-size: 11px;
  color: var(--accent-strong);
  padding: 2px 5px;
  border-radius: 5px;
}

.picker-close:hover {
  background: var(--accent-softer);
}

.picker-search {
  height: 32px;
  font-size: var(--fs-12);
}

.picker-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 190px;
  overflow-y: auto;
  padding-right: 2px;
}

.picker-item {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  min-height: 29px;
  padding: 3px 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text);
  text-align: left;
  font-size: 11.5px;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.picker-item:hover {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.picker-kind {
  flex: none;
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 10px;
}

.picker-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-strong);
}

.picker-item .icon {
  flex: none;
  color: var(--text-faint);
}

.picker-empty {
  padding: 4px 2px;
  font-size: 11px;
  color: var(--text-faint);
  line-height: 1.6;
}

.field-no {
  flex: none;
  width: 20px;
  padding-top: 9px;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-faint);
  text-align: right;
}

.field-key {
  width: 142px;
  flex: none;
  height: 36px;
  font-size: var(--fs-12);
}

.field-value {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 36px;
  height: 36px;
  padding-top: 8px;
  padding-bottom: 8px;
  font-size: var(--fs-12);
  line-height: 1.55;
  resize: vertical;
}

/* -------- 模板工作区 -------- */

.template-workspace {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  min-height: 0;
}

.template-pane,
.import-pane {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 13px;
  border-radius: 13px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
}

.pane-head {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.pane-step {
  flex: none;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 12px;
  font-weight: 600;
}

.pane-head strong {
  display: block;
  font-size: var(--fs-13);
  color: var(--text-strong);
}

.pane-head p {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.6;
}

.template-controls {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

.mini-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 10.5px;
  color: var(--text-faint);
}

.mini-field .input {
  height: 32px;
  font-size: var(--fs-12);
  min-width: 108px;
}

.count-field {
  flex-direction: row;
  align-items: center;
  gap: 5px;
}

.count-field .input {
  width: 56px;
  min-width: 0;
  text-align: center;
}

.count-field em {
  font-style: normal;
  font-size: 11px;
  color: var(--text-muted);
}

.copy-template-btn {
  margin-left: auto;
  height: 32px;
}

.template-pre {
  margin: 0;
  padding: 10px 11px;
  max-height: 310px;
  overflow: auto;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--bg-input);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 10.5px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}

.import-textarea {
  min-height: 186px;
  max-height: 260px;
  padding: 10px 11px;
  font-family: var(--font-mono);
  font-size: var(--fs-12);
  line-height: 1.65;
  resize: vertical;
}

.import-feedback {
  min-height: 18px;
  font-size: 11px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}

.fb-muted { color: var(--text-faint); }
.fb-ok { color: var(--green); }
.fb-err { color: var(--danger); }
.fb-warn { color: var(--amber); }

.parsed-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 148px;
  overflow-y: auto;
  padding-right: 2px;
}

.parsed-item {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  padding: 2px 7px;
  border-radius: 7px;
  background: var(--bg-panel);
  border: 1px solid var(--border);
  font-size: 11px;
}

.parsed-no {
  width: 15px;
  color: var(--text-faint);
  font-family: var(--font-mono);
  font-size: 10px;
}

.parsed-kind {
  flex: none;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 10px;
}

.parsed-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-strong);
  font-weight: 500;
}

.parsed-order,
.parsed-fields {
  flex: none;
  color: var(--text-faint);
  font-size: 10px;
}

.parsed-more {
  padding: 4px 2px;
  font-size: 10.5px;
  color: var(--text-faint);
}

.import-errors {
  font-size: 11px;
  color: var(--danger);
  line-height: 1.6;
}

@media (max-width: 760px) {
  .form-grid { grid-template-columns: 1fr; }
  .template-workspace { grid-template-columns: 1fr; }
  .field-key { width: 108px; }
}
</style>