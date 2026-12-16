<script setup lang="ts">
/**
 * 服务需求：REQ-039、REQ-040、REQ-041；对应功能：FEAT-030、FEAT-031、FEAT-032
 */
import { computed, ref, watch } from 'vue';
import { api, type SettingCard, type SettingCardField } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { editorBridge } from '../utils/editorBridge';
import { formatDateTime } from '../utils/format';
import Icon from './Icon.vue';
import ConfirmModal from './ConfirmModal.vue';

const store = useAppStore();
const toast = useToastStore();

const PRESET_KINDS = ['人物', '势力', '地点', '道具'];
const kindFilter = ref('全部');

const editing = ref(false);
const draftId = ref('');
const draftKind = ref('人物');
const draftTitle = ref('');
const draftFields = ref<SettingCardField[]>([{ key: '', value: '' }]);
const savingCard = ref(false);
const deleteCardTarget = ref<SettingCard | null>(null);

const inspirationText = ref('');
const addingInspiration = ref(false);
const deleteInspirationTarget = ref<{ id: string; text: string } | null>(null);

const knownKinds = computed(() => {
  const set = new Set<string>(PRESET_KINDS);
  for (const c of store.cards) if (c.kind) set.add(c.kind);
  return Array.from(set);
});

const kindTabs = computed(() => ['全部', ...knownKinds.value]);

const visibleCards = computed(() => {
  const list = [...store.cards];
  const filtered = kindFilter.value === '全部' ? list : list.filter((c) => c.kind === kindFilter.value);
  return filtered.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
});

const sortedInspirations = computed(() => {
  return [...store.inspirations].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });
});

watch(
  () => store.currentBookId,
  () => {
    editing.value = false;
    kindFilter.value = '全部';
    inspirationText.value = '';
  }
);

function openNewCard() {
  draftId.value = '';
  draftKind.value = kindFilter.value === '全部' ? '人物' : kindFilter.value;
  draftTitle.value = '';
  draftFields.value = [{ key: '', value: '' }];
  editing.value = true;
}

function openEditCard(card: SettingCard) {
  draftId.value = card.id;
  draftKind.value = card.kind || '人物';
  draftTitle.value = card.title;
  draftFields.value = card.fields.length
    ? card.fields.map((f) => ({ key: f.key, value: f.value }))
    : [{ key: '', value: '' }];
  editing.value = true;
}

function cancelEditCard() {
  editing.value = false;
}

function addField() {
  draftFields.value.push({ key: '', value: '' });
}

function removeField(index: number) {
  draftFields.value.splice(index, 1);
  if (!draftFields.value.length) draftFields.value.push({ key: '', value: '' });
}

async function saveCard() {
  const bookId = store.currentBookId;
  if (!bookId || savingCard.value) return;
  const title = draftTitle.value.trim();
  if (!title) {
    toast.info('先写一个卡片名称，方便检索');
    return;
  }
  const kind = draftKind.value.trim() || '自定义';
  const fields = draftFields.value
    .map((f) => ({ key: f.key.trim(), value: f.value.trim() }))
    .filter((f) => f.key || f.value);
  savingCard.value = true;
  try {
    const list = await api.saveCard(bookId, {
      id: draftId.value || undefined,
      kind,
      title: title.slice(0, 80),
      fields,
    } as Partial<SettingCard>);
    store.cards = list;
    editing.value = false;
    toast.success(draftId.value ? '设定卡片已更新' : '设定卡片已创建');
  } catch (err) {
    toast.error(`保存设定卡片失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    savingCard.value = false;
  }
}

async function confirmDeleteCard() {
  const target = deleteCardTarget.value;
  const bookId = store.currentBookId;
  deleteCardTarget.value = null;
  if (!target || !bookId) return;
  try {
    store.cards = await api.deleteCard(bookId, target.id);
    toast.success('已删除设定卡片');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function addInspiration() {
  const bookId = store.currentBookId;
  const text = inspirationText.value.trim();
  if (!bookId || !text || addingInspiration.value) return;
  addingInspiration.value = true;
  try {
    store.inspirations = await api.saveInspiration(bookId, { text, pinned: false });
    inspirationText.value = '';
    toast.success('灵感已收进碎片池');
  } catch (err) {
    toast.error(`保存灵感失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    addingInspiration.value = false;
  }
}

async function togglePin(id: string, pinned: boolean) {
  const bookId = store.currentBookId;
  if (!bookId) return;
  try {
    store.inspirations = await api.saveInspiration(bookId, { id, pinned: !pinned });
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function insertInspiration(text: string) {
  if (!store.currentChapterId) {
    toast.info('先在左侧选择或新建一章，再插入灵感');
    return;
  }
  editorBridge.insertText(text);
  toast.success('已插入到当前章节末尾');
}

async function confirmDeleteInspiration() {
  const target = deleteInspirationTarget.value;
  const bookId = store.currentBookId;
  deleteInspirationTarget.value = null;
  if (!target || !bookId) return;
  try {
    store.inspirations = await api.deleteInspiration(bookId, target.id);
    toast.success('已删除这条灵感');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

function onCardTitleEnter(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  void saveCard();
}

function onInspirationKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    void addInspiration();
  }
}
</script>

<template>
  <aside class="aux-panel">
    <header class="aux-head">
      <div class="aux-tabs" role="tablist">
        <button
          class="aux-tab"
          :class="{ active: store.rightTab === 'settings' }"
          type="button"
          role="tab"
          :aria-selected="store.rightTab === 'settings'"
          @click="store.rightTab = 'settings'"
        >
          <Icon name="book" :size="14" />
          设定
          <span class="tab-count">{{ store.cards.length }}</span>
        </button>
        <button
          class="aux-tab"
          :class="{ active: store.rightTab === 'inspiration' }"
          type="button"
          role="tab"
          :aria-selected="store.rightTab === 'inspiration'"
          @click="store.rightTab = 'inspiration'"
        >
          <Icon name="spark" :size="14" />
          灵感
          <span class="tab-count">{{ store.inspirations.length }}</span>
        </button>
      </div>
      <button class="icon-btn sm" type="button" title="收起辅助面板" @click="store.rightOpen = false">
        <Icon name="chevron-right" :size="15" />
      </button>
    </header>

    <!-- 设定卡片 -->
    <div v-if="store.rightTab === 'settings'" class="aux-body">
      <template v-if="!editing">
        <div class="kind-bar">
          <button
            v-for="k in kindTabs"
            :key="k"
            class="chip"
            :class="{ active: kindFilter === k }"
            type="button"
            @click="kindFilter = k"
          >
            {{ k }}
          </button>
        </div>

        <button class="btn btn-block add-card-btn" type="button" @click="openNewCard">
          <Icon name="plus" :size="14" />
          新建设定卡片
        </button>

        <div v-if="!visibleCards.length" class="empty-state aux-empty">
          <Icon name="book" :size="24" />
          <div class="empty-title">{{ kindFilter === '全部' ? '还没有设定卡片' : `还没有「${kindFilter}」卡片` }}</div>
          <div class="empty-desc">人物、势力、地点、道具都可以记在这里，字段完全由你自己建。</div>
        </div>

        <div v-else class="card-list">
          <article v-for="card in visibleCards" :key="card.id" class="setting-card">
            <header class="card-head">
              <span class="card-kind">{{ card.kind }}</span>
              <strong class="card-title" :title="card.title">{{ card.title }}</strong>
              <div class="card-actions">
                <button class="icon-btn sm" type="button" title="编辑" @click="openEditCard(card)"><Icon name="edit" :size="13" /></button>
                <button class="icon-btn sm danger" type="button" title="删除" @click="deleteCardTarget = card"><Icon name="trash" :size="13" /></button>
              </div>
            </header>
            <dl v-if="card.fields.length" class="field-list">
              <template v-for="(f, i) in card.fields" :key="i">
                <dt>{{ f.key || '备注' }}</dt>
                <dd>{{ f.value || '—' }}</dd>
              </template>
            </dl>
            <p v-else class="card-empty-fields">还没有填写字段</p>
          </article>
        </div>
      </template>

      <template v-else>
        <div class="edit-form">
          <div class="form-title">{{ draftId ? '编辑设定卡片' : '新建设定卡片' }}</div>
          <label class="field-label">
            <span>类别</span>
            <input v-model="draftKind" class="input" list="wenhuo-card-kinds" maxlength="16" placeholder="人物 / 势力 / 地点 / 道具，或自建" />
            <datalist id="wenhuo-card-kinds">
              <option v-for="k in knownKinds" :key="k" :value="k" />
            </datalist>
          </label>
          <label class="field-label">
            <span>名称</span>
            <input v-model="draftTitle" class="input" maxlength="80" placeholder="例如：沈青梧" @keydown.enter="onCardTitleEnter" />
          </label>
          <div class="fields-head">
            <span>自定义字段</span>
            <button class="btn btn-sm" type="button" @click="addField"><Icon name="plus" :size="12" />加一行</button>
          </div>
          <div class="field-rows">
            <div v-for="(f, i) in draftFields" :key="i" class="field-row">
              <input v-model="f.key" class="input field-key" maxlength="30" placeholder="字段名，如 年龄" />
              <textarea v-model="f.value" class="input field-value" rows="1" maxlength="600" placeholder="内容" />
              <button class="icon-btn sm danger" type="button" title="删除这一行" @click="removeField(i)"><Icon name="x" :size="13" /></button>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn" type="button" @click="cancelEditCard">取消</button>
            <button class="btn btn-primary" type="button" :disabled="savingCard" @click="saveCard">
              {{ savingCard ? '保存中…' : '保存卡片' }}
            </button>
          </div>
        </div>
      </template>
    </div>

    <!-- 灵感碎片池 -->
    <div v-else class="aux-body">
      <div class="insp-add">
        <textarea
          v-model="inspirationText"
          class="input insp-textarea"
          rows="3"
          maxlength="1200"
          placeholder="记下一闪而过的句子、桥段、设定…（Ctrl + Enter 快速收下）"
          @keydown="onInspirationKeydown"
        />
        <button class="btn btn-primary btn-block" type="button" :disabled="!inspirationText.trim() || addingInspiration" @click="addInspiration">
          <Icon name="plus" :size="14" />
          {{ addingInspiration ? '收集中…' : '收进碎片池' }}
        </button>
      </div>

      <div v-if="!sortedInspirations.length" class="empty-state aux-empty">
        <Icon name="spark" :size="24" />
        <div class="empty-title">碎片池还空着</div>
        <div class="empty-desc">灵感不会写进正文，直到你亲手把它插入某一章。</div>
      </div>

      <div v-else class="insp-list">
        <article v-for="item in sortedInspirations" :key="item.id" class="insp-card" :class="{ pinned: item.pinned }">
          <div class="insp-text">{{ item.text }}</div>
          <footer class="insp-foot">
            <span class="insp-time">
              <Icon v-if="item.pinned" name="pin" :size="12" />
              {{ formatDateTime(item.updatedAt) }}
            </span>
            <div class="insp-actions">
              <button class="icon-btn sm" type="button" :title="item.pinned ? '取消置顶' : '置顶'" @click="togglePin(item.id, item.pinned)">
                <Icon name="pin" :size="13" />
              </button>
              <button class="icon-btn sm" type="button" title="插入到当前章节末尾" @click="insertInspiration(item.text)">
                <Icon name="arrow-down" :size="13" />
              </button>
              <button class="icon-btn sm danger" type="button" title="删除" @click="deleteInspirationTarget = { id: item.id, text: item.text }">
                <Icon name="trash" :size="13" />
              </button>
            </div>
          </footer>
        </article>
      </div>
    </div>

    <ConfirmModal
      v-if="deleteCardTarget"
      title="删除设定卡片"
      :message="`确定删除「${deleteCardTarget.title}」？`"
      detail="删除后对应的设定 JSON 文件会一并移除，无法恢复。"
      confirm-text="删除"
      danger
      @confirm="confirmDeleteCard"
      @cancel="deleteCardTarget = null"
    />
    <ConfirmModal
      v-if="deleteInspirationTarget"
      title="删除灵感碎片"
      message="确定删除这条灵感？"
      :detail="deleteInspirationTarget.text.slice(0, 80)"
      confirm-text="删除"
      danger
      @confirm="confirmDeleteInspiration"
      @cancel="deleteInspirationTarget = null"
    />
  </aside>
</template>

<style scoped>
.aux-panel {
  width: 300px;
  flex: none;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, color-mix(in srgb, var(--bg-panel) 93%, var(--accent) 4%), var(--bg-panel) 220px);
  border-left: 1px solid var(--border);
  box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.02);
}

.aux-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 10px 8px 9px 10px;
  border-bottom: 1px solid var(--border);
}

.aux-tabs {
  display: flex;
  gap: 3px;
  padding: 3px;
  border-radius: 9px;
  background: var(--bg-inset);
}

.aux-tab {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 27px;
  padding: 0 9px;
  border-radius: 7px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.aux-tab:hover {
  color: var(--text);
}

.aux-tab.active {
  background: var(--bg-elevated);
  color: var(--text-strong);
  box-shadow: var(--shadow-1);
}

.tab-count {
  font-size: 10px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.aux-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 12px 18px;
}

.kind-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 10px;
}

.add-card-btn {
  margin-bottom: 12px;
}

.aux-empty {
  padding: 34px 12px;
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting-card {
  padding: 10px 10px 9px;
  border-radius: 10px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  transition:
    border-color var(--dur-fast) linear,
    background-color var(--dur-fast) linear,
    transform var(--dur-base) var(--ease-lift),
    box-shadow var(--dur-base) var(--ease-out);
}

.setting-card:hover {
  border-color: var(--border-strong);
  background: color-mix(in srgb, var(--bg-inset) 90%, var(--accent) 3%);
  transform: translateY(-1px);
  box-shadow: var(--shadow-1);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.card-kind {
  flex: none;
  font-size: 10px;
  line-height: 18px;
  padding: 0 6px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  letter-spacing: 0.04em;
}

.card-title {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--fs-13);
  font-weight: 500;
  color: var(--text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-actions {
  flex: none;
  display: flex;
  opacity: 0;
  transition: opacity var(--dur-fast) linear;
}

.setting-card:hover .card-actions,
.setting-card:focus-within .card-actions {
  opacity: 1;
}

.field-list {
  margin: 8px 0 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 10px;
  font-size: var(--fs-12);
  line-height: 1.6;
}

.field-list dt {
  color: var(--text-faint);
  white-space: nowrap;
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.field-list dd {
  margin: 0;
  color: var(--text);
  word-break: break-word;
  white-space: pre-wrap;
}

.card-empty-fields {
  margin: 7px 0 0;
  font-size: var(--fs-11);
  color: var(--text-faint);
}

/* -------- 编辑表单 -------- */

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-title {
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--text-strong);
  letter-spacing: 0.03em;
}

.field-label {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: var(--fs-11);
  color: var(--text-muted);
}

.fields-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--fs-11);
  color: var(--text-muted);
  margin-top: 2px;
}

.field-rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-row {
  display: flex;
  align-items: flex-start;
  gap: 5px;
}

.field-key {
  width: 92px;
  flex: none;
  height: 32px;
  font-size: var(--fs-12);
}

.field-value {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 32px;
  height: 32px;
  padding-top: 6px;
  padding-bottom: 6px;
  font-size: var(--fs-12);
  line-height: 1.5;
  resize: vertical;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 7px;
  margin-top: 4px;
}

/* -------- 灵感 -------- */

.insp-add {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 12px;
}

.insp-textarea {
  resize: vertical;
  min-height: 76px;
  line-height: 1.65;
  font-size: var(--fs-12);
}

.insp-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.insp-card {
  padding: 10px 10px 8px;
  border-radius: 10px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  transition:
    border-color var(--dur-fast) linear,
    transform var(--dur-base) var(--ease-lift),
    box-shadow var(--dur-base) var(--ease-out);
}

.insp-card:hover {
  border-color: var(--border-strong);
  transform: translateY(-1px);
  box-shadow: var(--shadow-1);
}

.insp-card.pinned {
  border-color: color-mix(in srgb, var(--accent) 35%, var(--border));
}

.insp-text {
  font-size: var(--fs-12);
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.insp-foot {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.insp-time {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: var(--text-faint);
}

.insp-card.pinned .insp-time :deep(.icon) {
  color: var(--accent-strong);
}

.insp-actions {
  display: flex;
  gap: 1px;
  opacity: 0;
  transition: opacity var(--dur-fast) linear;
}

.insp-card:hover .insp-actions,
.insp-card:focus-within .insp-actions {
  opacity: 1;
}
</style>