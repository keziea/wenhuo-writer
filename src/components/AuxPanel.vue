<script setup lang="ts">
/**
 * 服务需求：REQ-039、REQ-040、REQ-041、REQ-065、REQ-072、REQ-075；对应功能：FEAT-030、FEAT-031、FEAT-032、FEAT-052、FEAT-059、FEAT-062
 * 依据：ADR-0008、ADR-0015（可自定义设定类型、固定模板批量建卡、跨类型关联消歧、后台加载设定与地点层级关系图谱）、ADR-0021（设定面板直达整个设定导出）
 */
import { computed, ref, watch } from 'vue';
import { api, type SettingCard, type SettingCardField } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { editorBridge } from '../utils/editorBridge';
import { formatDateTime } from '../utils/format';
import { buildCardRelations, describeEdge, getScopedGraph } from '../utils/cardRelations';
import { SUGGESTED_CARD_TYPES, typeColorKey } from '../utils/cardTemplates';
import Icon from './Icon.vue';
import ConfirmModal from './ConfirmModal.vue';
import RelationGraph from './RelationGraph.vue';
import RelationGraphModal from './RelationGraphModal.vue';
import CardDetailModal from './CardDetailModal.vue';
import CardEditorModal from './CardEditorModal.vue';
import TypeManagerModal from './TypeManagerModal.vue';

const store = useAppStore();
const toast = useToastStore();
const emit = defineEmits<{ (e: 'open-export-settings'): void }>();

const kindFilter = ref('全部');

const editorOpen = ref(false);
const editorCard = ref<SettingCard | null>(null);
const editorTab = ref<'form' | 'template'>('form');
const editorKind = ref('人物');
const editorCount = ref(1);
const typeManagerOpen = ref(false);
const graphOpen = ref(false);
const detailId = ref('');
const detailHistory = ref<string[]>([]);
const deleteCardTarget = ref<SettingCard | null>(null);

const inspirationText = ref('');
const addingInspiration = ref(false);
const deleteInspirationTarget = ref<{ id: string; text: string } | null>(null);

const knownKinds = computed(() => {
  const set = new Set<string>();
  for (const t of store.cardTypes) if (t.name) set.add(t.name);
  for (const c of store.cards) if (c.kind) set.add(c.kind);
  if (!set.size) set.add('人物');
  return Array.from(set);
});

const kindTabs = computed(() => ['全部', ...knownKinds.value]);

const kindCounts = computed(() => {
  const map = new Map<string, number>();
  for (const c of store.cards) map.set(c.kind, (map.get(c.kind) || 0) + 1);
  return map;
});

const relations = computed(() => buildCardRelations(store.cards));

const scopedGraph = computed(() => getScopedGraph(store.cards, kindFilter.value, relations.value));

const graphConnectedNodes = computed(() => {
  const ids = new Set<string>();
  for (const e of scopedGraph.value.edges) {
    ids.add(e.fromId);
    ids.add(e.toId);
  }
  return scopedGraph.value.nodes.filter((c) => ids.has(c.id));
});

const graphIsolatedCount = computed(() => scopedGraph.value.nodes.length - graphConnectedNodes.value.length);

const visibleCards = computed(() => {
  const kindOrder = new Map(knownKinds.value.map((k, i) => [k, i]));
  const list = store.cards.filter((c) => kindFilter.value === '全部' || c.kind === kindFilter.value);
  return [...list].sort((a, b) => {
    if (kindFilter.value === '全部') {
      const ka = kindOrder.get(a.kind) ?? 999;
      const kb = kindOrder.get(b.kind) ?? 999;
      if (ka !== kb) return ka - kb;
    }
    const ao = a.order != null && Number.isFinite(Number(a.order)) ? Number(a.order) : Number.POSITIVE_INFINITY;
    const bo = b.order != null && Number.isFinite(Number(b.order)) ? Number(b.order) : Number.POSITIVE_INFINITY;
    if (ao !== bo) return ao - bo;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
});

const detailCard = computed(() => store.cards.find((c) => c.id === detailId.value) || null);

function relationCount(cardId: string) {
  return (relations.value.outgoing.get(cardId)?.length || 0) + (relations.value.incoming.get(cardId)?.length || 0);
}

function cardHeadFields(card: SettingCard): SettingCardField[] {
  return (card.fields || []).slice(0, 4);
}

const sortedInspirations = computed(() => {
  return [...store.inspirations].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return (b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
});

watch(
  () => store.currentBookId,
  () => {
    editorOpen.value = false;
    typeManagerOpen.value = false;
    graphOpen.value = false;
    detailId.value = '';
    detailHistory.value = [];
    kindFilter.value = '全部';
    inspirationText.value = '';
  }
);

watch(
  () => store.cards.length,
  () => {
    if (detailId.value && !store.cards.some((c) => c.id === detailId.value)) {
      detailId.value = '';
      detailHistory.value = [];
    }
  }
);

// ---------- 新建 / 编辑 / 模板 ----------

function currentKindOrDefault() {
  if (kindFilter.value !== '全部') return kindFilter.value;
  return knownKinds.value[0] || '人物';
}

async function openNewCard() {
  await store.ensureAuxLoaded();
  if (store.auxLoadError && !store.cards.length) {
    toast.error(`设定卡片载入失败：${store.auxLoadError}`);
    return;
  }
  editorCard.value = null;
  editorTab.value = 'form';
  editorKind.value = currentKindOrDefault();
  editorCount.value = 1;
  editorOpen.value = true;
}

async function openTemplateModal(kind?: string, count = 1) {
  await store.ensureAuxLoaded();
  if (store.auxLoadError && !store.cards.length) {
    toast.error(`设定卡片载入失败：${store.auxLoadError}`);
    return;
  }
  editorCard.value = null;
  editorTab.value = 'template';
  editorKind.value = kind || currentKindOrDefault();
  editorCount.value = count;
  editorOpen.value = true;
}

async function openEditCard(card: SettingCard) {
  await store.ensureAuxLoaded();
  if (store.auxLoadError && !store.cards.length) {
    toast.error(`设定卡片载入失败：${store.auxLoadError}`);
    return;
  }
  editorCard.value = card;
  editorTab.value = 'form';
  editorKind.value = card.kind;
  editorCount.value = 1;
  editorOpen.value = true;
}

async function openTypeManager() {
  await store.ensureAuxLoaded();
  if (store.auxLoadError && !store.cards.length) {
    toast.error(`设定卡片载入失败：${store.auxLoadError}`);
    return;
  }
  typeManagerOpen.value = true;
}

async function openGraphModal() {
  await store.ensureAuxLoaded();
  if (store.auxLoadError && !store.cards.length) {
    toast.error(`设定卡片载入失败：${store.auxLoadError}`);
    return;
  }
  graphOpen.value = true;
}

async function retryAuxLoad() {
  const bookId = store.currentBookId;
  if (!bookId) return;
  await store.loadAuxData(bookId);
  if (store.auxLoadError) toast.error(`设定卡片载入失败：${store.auxLoadError}`);
}

async function openRealmTemplate() {
  const bookId = store.currentBookId;
  if (!bookId) return;
  try {
    await store.ensureAuxLoaded();
    if (store.auxLoadError && !store.cards.length) {
      toast.error(`设定卡片载入失败：${store.auxLoadError}`);
      return;
    }
    if (!store.cardTypes.some((t) => t.name === '境界')) {
      const def = SUGGESTED_CARD_TYPES.find((t) => t.name === '境界');
      const types = [
        ...store.cardTypes,
        { name: '境界', fields: def ? def.fields : ['简称', '寿元', '特征', '简介'], order: store.cardTypes.length },
      ];
      store.cardTypes = await api.saveCardTypes(bookId, types);
    }
    openTemplateModal('境界', 16);
  } catch (err) {
    toast.error(`创建境界模板失败：${err instanceof Error ? err.message : String(err)}`);
  }
}

function onEditorSaved(payload: { kind: string; count: number; created: boolean }) {
  editorOpen.value = false;
  if (payload.created) {
    detailId.value = '';
    detailHistory.value = [];
    const exists = kindTabs.value.includes(payload.kind);
    kindFilter.value = exists ? payload.kind : '全部';
  }
}

function openDetail(id: string) {
  if (!store.cards.some((c) => c.id === id)) return;
  if (detailId.value && detailId.value !== id) detailHistory.value.push(detailId.value);
  detailId.value = id;
}

function backDetail() {
  const prev = detailHistory.value.pop();
  if (prev && store.cards.some((c) => c.id === prev)) detailId.value = prev;
  else detailId.value = '';
}

function closeDetail() {
  detailId.value = '';
  detailHistory.value = [];
}

function onDetailEdit(card: SettingCard) {
  closeDetail();
  openEditCard(card);
}

function onDetailDelete(card: SettingCard) {
  deleteCardTarget.value = card;
}

function onGraphJump(id: string) {
  openDetail(id);
}

// ---------- 删除 ----------

async function confirmDeleteCard() {
  const target = deleteCardTarget.value;
  const bookId = store.currentBookId;
  deleteCardTarget.value = null;
  if (!target || !bookId) return;
  try {
    store.cards = await api.deleteCard(bookId, target.id);
    if (detailId.value === target.id) closeDetail();
    detailHistory.value = detailHistory.value.filter((id) => id !== target.id);
    toast.success('已删除设定卡片');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

// ---------- 灵感 ----------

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
          <span class="tab-count">{{ store.auxLoading ? '…' : store.cards.length }}</span>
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
      <div class="kind-bar">
        <button
          v-for="k in kindTabs"
          :key="k"
          class="chip kind-filter-chip"
          :class="{ active: kindFilter === k }"
          type="button"
          :data-kind="k"
          @click="kindFilter = k"
        >
          <span v-if="k !== '全部'" class="chip-dot" :class="`tone-${typeColorKey(k)}`" />
          {{ k }}
          <span class="chip-count">{{ k === '全部' ? store.cards.length : kindCounts.get(k) || 0 }}</span>
        </button>
        <button
          class="chip manage-types-chip"
          type="button"
          title="管理设定类型：新增、改名、删除、排序"
          @click="openTypeManager"
        >
          <Icon name="settings" :size="12" />
          管理
        </button>
      </div>

      <div class="aux-actions">
        <button class="btn btn-primary add-card-btn" type="button" @click="openNewCard">
          <Icon name="plus" :size="14" />
          新建设定卡片
        </button>
        <button class="btn template-btn" type="button" title="复制固定模板给 AI，批量导入卡片" @click="openTemplateModal()">
          <Icon name="file" :size="13" />
          模板创建
        </button>
        <button
          class="btn export-settings-btn"
          type="button"
          title="导出整个设定：把全部设定卡片按类型整理成文档或 JSON"
          @click="emit('open-export-settings')"
        >
          <Icon name="export" :size="13" />
          导出
        </button>
      </div>
      <div class="aux-quick-row">
        <button class="quick-link" type="button" title="一键添加「境界」类型并打开 16 张批量模板" @click="openRealmTemplate">
          <Icon name="spark" :size="11" />
          16 境界批量模板
        </button>
        <span class="scope-summary">当前：{{ kindFilter }} · {{ visibleCards.length }} 张</span>
      </div>

      <div v-if="store.auxLoading && !store.cards.length" class="aux-loading" aria-live="polite">
        <span class="aux-loading-dot" />
        正在载入设定卡片与灵感…
      </div>

      <div v-else-if="store.auxLoadError && !store.cards.length" class="aux-load-error">
        <div class="aux-error-title">设定卡片读取失败</div>
        <div class="aux-error-desc">{{ store.auxLoadError }}</div>
        <button class="btn btn-sm" type="button" @click="retryAuxLoad">重新载入</button>
      </div>

      <div v-else-if="!visibleCards.length" class="empty-state aux-empty">
        <Icon name="book" :size="24" />
        <div class="empty-title">{{ kindFilter === '全部' ? '还没有设定卡片' : `还没有「${kindFilter}」卡片` }}</div>
        <div class="empty-desc">任何类型都可以记：人物、宗门、地点、境界、功法、法器……字段完全由你自己建，写另一张卡片的名字就会自动关联。</div>
      </div>

      <div v-else class="card-list">
        <article
          v-for="card in visibleCards"
          :key="card.id"
          class="setting-card"
          tabindex="0"
          :data-card-id="card.id"
          @click="openDetail(card.id)"
          @keydown.enter="openDetail(card.id)"
        >
          <header class="card-head">
            <span class="card-kind" :class="`tone-${typeColorKey(card.kind)}`">{{ card.kind }}</span>
            <span v-if="card.order != null" class="card-order">#{{ card.order }}</span>
            <strong class="card-title" :title="card.title">{{ card.title }}</strong>
            <div class="card-actions" @click.stop>
              <button class="icon-btn sm" type="button" title="编辑" @click="openEditCard(card)"><Icon name="edit" :size="13" /></button>
              <button class="icon-btn sm danger" type="button" title="删除" @click="deleteCardTarget = card"><Icon name="trash" :size="13" /></button>
            </div>
          </header>
          <dl v-if="card.fields.length" class="field-list">
            <template v-for="(f, i) in cardHeadFields(card)" :key="i">
              <dt>{{ f.key || '备注' }}</dt>
              <dd>{{ f.value || '—' }}</dd>
            </template>
          </dl>
          <p v-else class="card-empty-fields">还没有填写字段 · 点击卡片查看或编辑</p>
          <footer v-if="card.fields.length > 4 || relationCount(card.id) > 0" class="card-foot">
            <span v-if="card.fields.length > 4">还有 {{ card.fields.length - 4 }} 个字段</span>
            <span v-if="relationCount(card.id) > 0" class="card-rel-count">
              <Icon name="graph" :size="11" />
              {{ relationCount(card.id) }} 条关联
            </span>
          </footer>
        </article>
      </div>

      <!-- 当前范围的关系图谱 -->
      <section v-if="store.cards.length" class="relation-block">
        <header class="relation-block-head">
          <div class="relation-block-title">
            <span class="relation-ico"><Icon name="graph" :size="14" /></span>
            <div>
              <strong>{{ kindFilter === '全部' ? '全部关系图谱' : `${kindFilter}关系图谱` }}</strong>
              <p>{{ scopedGraph.nodes.length }} 个节点 · {{ scopedGraph.edges.length }} 条关系</p>
            </div>
          </div>
          <button class="btn btn-sm graph-expand-btn" type="button" title="放大关系图谱" @click="openGraphModal">
            <Icon name="eye" :size="12" />
            放大
          </button>
        </header>
        <RelationGraph
          v-if="scopedGraph.edges.length"
          compact
          :nodes="graphConnectedNodes"
          :edges="scopedGraph.edges"
          :show-labels="false"
          @select="openDetail"
        />
        <div v-if="scopedGraph.edges.length" class="compact-edge-list">
          <button
            v-for="e in scopedGraph.edges.slice(0, 6)"
            :key="e.id"
            class="compact-edge"
            :class="{ hierarchy: e.hierarchy }"
            type="button"
            :title="describeEdge(e)"
            @click="openDetail(e.toId)"
          >
            {{ describeEdge(e) }}
          </button>
          <span v-if="scopedGraph.edges.length > 6" class="compact-more">等共 {{ scopedGraph.edges.length }} 条，点「放大」查看全部</span>
        </div>
        <p v-else class="relation-empty-hint">
          在字段里写另一张卡片的完整名称，或编辑卡片时点字段右侧「关联」按钮挑选已有卡片（可跨设定类型），就会自动连线并可点击跳转。
        </p>
        <p v-if="graphConnectedNodes.length && graphIsolatedCount" class="compact-isolated-note">
          另有 {{ graphIsolatedCount }} 张卡片暂无字段关联，点「放大」可查看并跳转。
        </p>
      </section>

      <div v-else class="relation-intro">
        <Icon name="graph" :size="15" />
        <span>建两张以上卡片后，这里会出现可点击的关系图谱。</span>
      </div>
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

    <CardEditorModal
      v-if="editorOpen"
      :card="editorCard"
      :initial-kind="editorKind"
      :initial-tab="editorTab"
      :initial-count="editorCount"
      :card-types="store.cardTypes"
      @close="editorOpen = false"
      @saved="onEditorSaved"
    />

    <TypeManagerModal
      v-if="typeManagerOpen"
      :card-types="store.cardTypes"
      :cards="store.cards"
      @close="typeManagerOpen = false"
      @saved="typeManagerOpen = false"
    />

    <RelationGraphModal
      v-if="graphOpen"
      :cards="store.cards"
      :card-types="store.cardTypes"
      :initial-kind="kindFilter"
      @close="graphOpen = false"
      @jump="onGraphJump"
    />

    <CardDetailModal
      v-if="detailCard"
      :card="detailCard"
      :all-cards="store.cards"
      :can-go-back="detailHistory.length > 0"
      @close="closeDetail"
      @back="backDetail"
      @jump="openDetail"
      @edit="onDetailEdit"
      @delete="onDetailDelete"
    />

    <ConfirmModal
      v-if="deleteCardTarget"
      title="删除设定卡片"
      :message="`确定删除「${deleteCardTarget.title}」？`"
      detail="删除后对应的设定 JSON 文件会一并移除，无法恢复；其他卡片里写到的同名文字会保留，但关联会断开。"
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
  width: 336px;
  flex: none;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--bg-panel) 93%, var(--accent) 4%), var(--bg-panel) 220px);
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
  padding: 12px 12px 22px;
}

.kind-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-bottom: 10px;
}

.kind-filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
  flex: none;
}

.chip-dot.tone-jade { background: var(--green); }
.chip-dot.tone-indigo { background: var(--blue); }
.chip-dot.tone-rose { background: var(--rose); }
.chip-dot.tone-clay { background: var(--danger); }
.chip-dot.tone-moss { background: color-mix(in srgb, var(--green) 55%, var(--amber)); }
.chip-dot.tone-plum { background: color-mix(in srgb, var(--rose) 55%, var(--blue)); }

.chip-count {
  font-size: 9.5px;
  color: var(--text-faint);
  font-variant-numeric: tabular-nums;
}

.chip.active .chip-count {
  color: var(--accent-strong);
}

.manage-types-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border-style: dashed;
  color: var(--text-muted);
}

.manage-types-chip:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
}

.aux-actions {
  display: flex;
  gap: 7px;
  margin-bottom: 7px;
}

.add-card-btn {
  flex: 1 1 auto;
  min-width: 0;
  height: 36px;
}

.template-btn {
  flex: none;
  height: 36px;
  padding: 0 10px;
  font-size: var(--fs-12);
}

.export-settings-btn {
  flex: none;
  height: 36px;
  padding: 0 9px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.aux-quick-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 11px;
}

.quick-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--accent-strong);
  padding: 2px 0;
  transition: opacity var(--dur-fast) linear;
}

.quick-link:hover {
  opacity: 0.78;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.scope-summary {
  font-size: 10.5px;
  color: var(--text-faint);
  white-space: nowrap;
}

.aux-empty {
  padding: 32px 12px;
}

.aux-loading {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 22px 12px;
  border-radius: 11px;
  border: 1px dashed var(--border);
  background: var(--bg-inset);
  color: var(--text-muted);
  font-size: var(--fs-12);
}

.aux-loading-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--accent);
  animation: aux-pulse 0.9s ease-in-out infinite alternate;
}

@keyframes aux-pulse {
  from { opacity: 0.35; transform: scale(0.85); }
  to { opacity: 1; transform: scale(1.05); }
}

.aux-load-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  padding: 14px;
  border-radius: 11px;
  border: 1px solid color-mix(in srgb, var(--danger) 35%, var(--border));
  background: var(--danger-soft);
  color: var(--text);
  font-size: var(--fs-12);
}

.aux-error-title {
  font-weight: 600;
  color: var(--danger);
}

.aux-error-desc {
  color: var(--text-muted);
  line-height: 1.6;
  word-break: break-word;
}

.card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.setting-card {
  /* 几百张卡片时跳过视口外卡片的布局与绘制，滚动与打开更顺滑 */
  content-visibility: auto;
  contain-intrinsic-size: auto 112px;
  padding: 10px 10px 9px;
  border-radius: 11px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  cursor: pointer;
  outline: none;
  transition:
    border-color var(--dur-fast) linear,
    background-color var(--dur-fast) linear,
    transform var(--dur-base) var(--ease-lift),
    box-shadow var(--dur-base) var(--ease-out);
}

.setting-card:hover,
.setting-card:focus-visible {
  border-color: var(--border-strong);
  background: color-mix(in srgb, var(--bg-inset) 90%, var(--accent) 4%);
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

.card-kind.tone-jade { background: var(--green-soft); color: var(--green); }
.card-kind.tone-indigo { background: var(--blue-soft); color: var(--blue); }
.card-kind.tone-rose { background: var(--rose); color: var(--bg-panel); }
.card-kind.tone-clay { background: var(--danger-soft); color: var(--danger); }
.card-kind.tone-moss { background: var(--green-soft); color: var(--green); }
.card-kind.tone-plum { background: var(--blue-soft); color: var(--rose); }

.card-order {
  flex: none;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-faint);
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
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-empty-fields {
  margin: 7px 0 0;
  font-size: var(--fs-11);
  color: var(--text-faint);
}

.card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 7px;
  padding-top: 6px;
  border-top: 1px dashed var(--border);
  font-size: 10.5px;
  color: var(--text-faint);
}

.card-rel-count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  color: var(--accent-strong);
}

/* -------- 关系图谱区块 -------- */

.relation-block {
  margin-top: 14px;
  padding: 10px;
  border-radius: 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 24%, var(--border));
  background:
    radial-gradient(90% 60% at 100% 0%, color-mix(in srgb, var(--accent) 10%, transparent), transparent 70%),
    linear-gradient(180deg, color-mix(in srgb, var(--bg-elevated) 62%, transparent), var(--bg-inset));
  box-shadow: var(--shadow-1);
}

.relation-block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
}

.relation-block-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.relation-ico {
  flex: none;
  width: 27px;
  height: 27px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.relation-block-title strong {
  display: block;
  font-size: var(--fs-12);
  color: var(--text-strong);
  letter-spacing: 0.02em;
}

.relation-block-title p {
  margin: 2px 0 0;
  font-size: 10px;
  color: var(--text-faint);
}

.graph-expand-btn {
  flex: none;
  height: 27px;
  padding: 0 8px;
  font-size: 11px;
}

.compact-edge-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.compact-edge {
  max-width: 100%;
  padding: 3px 7px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: border-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.compact-edge:hover {
  border-color: var(--accent);
  color: var(--text-strong);
}

.compact-edge.hierarchy {
  border-color: color-mix(in srgb, var(--green) 36%, var(--border));
}

.compact-more {
  width: 100%;
  font-size: 10px;
  color: var(--text-faint);
  padding-top: 2px;
}

.relation-empty-hint {
  margin: 8px 2px 0;
  font-size: 10.5px;
  color: var(--text-faint);
  line-height: 1.65;
}

.compact-isolated-note {
  margin: 7px 2px 0;
  font-size: 10.5px;
  color: var(--text-faint);
  line-height: 1.6;
}

.relation-intro {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 14px;
  padding: 10px 11px;
  border-radius: 11px;
  border: 1px dashed var(--border-strong);
  color: var(--text-faint);
  font-size: 11px;
  line-height: 1.6;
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

@media (max-width: 1180px) {
  .aux-panel {
    width: 310px;
  }
}
</style>