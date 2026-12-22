<script setup lang="ts">
/**
 * 服务需求：REQ-065、REQ-072；对应功能：FEAT-052、FEAT-059（设定卡片详情：字段关联跳转、同名消歧、文中提及跳转、地点上下级展示）
 * 依据：ADR-0008、ADR-0015
 */
import { computed } from 'vue';
import type { SettingCard } from '../api';
import { buildCardFieldLinks, buildCardRelations, findMentioningCards } from '../utils/cardRelations';
import { typeColorKey } from '../utils/cardTemplates';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const props = defineProps<{
  card: SettingCard;
  allCards: SettingCard[];
  canGoBack?: boolean;
}>();
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'edit', card: SettingCard): void;
  (e: 'delete', card: SettingCard): void;
  (e: 'jump', id: string): void;
  (e: 'back'): void;
}>();

const relations = computed(() => buildCardRelations(props.allCards));
const outgoing = computed(() => relations.value.outgoing.get(props.card.id) || []);
const incoming = computed(() => relations.value.incoming.get(props.card.id) || []);
const children = computed(() => relations.value.children.get(props.card.id) || []);
const unresolved = computed(() => relations.value.unresolvedKeys.get(props.card.id) || []);
const cardById = computed(() => new Map(props.allCards.map((c) => [c.id, c])));
const parentEdge = computed(() => relations.value.parent.get(props.card.id) || null);
const fieldLinks = computed(() => buildCardFieldLinks(props.card, props.allCards, relations.value));
const incomingMentions = computed(() => {
  const explicitIncoming = new Set<string>();
  for (const e of incoming.value) explicitIncoming.add(e.fromId);
  for (const e of children.value) explicitIncoming.add(e.fromId);
  return findMentioningCards(props.card, props.allCards, explicitIncoming);
});

function targetKind(id: string) {
  return cardById.value.get(id)?.kind || '';
}
</script>

<template>
  <Modal
    :title="card.title || '未命名设定'"
    :subtitle="`${card.kind}设定卡片 · 共 ${card.fields.length} 个字段${card.order != null ? ` · 排序 ${card.order}` : ''}`"
    size="wide"
    @close="emit('close')"
  >
    <div class="card-detail">
      <div class="detail-top">
        <button v-if="canGoBack" class="btn btn-sm" type="button" @click="emit('back')">
          <Icon name="arrow-left" :size="13" />
          返回上一张
        </button>
        <span class="kind-badge" :class="`tone-${typeColorKey(card.kind)}`">{{ card.kind }}</span>
        <span v-if="card.order != null" class="order-badge">排序 {{ card.order }}</span>
        <span class="detail-updated">更新于 {{ new Date(card.updatedAt).toLocaleString('zh-CN') }}</span>
      </div>

      <div v-if="card.fields.length" class="detail-fields">
        <div v-for="(f, idx) in card.fields" :key="idx" class="detail-field">
          <div class="detail-key">
            <span class="detail-index">{{ String(idx + 1).padStart(2, '0') }}</span>
            <span>{{ f.key || '备注' }}</span>
          </div>
          <div class="detail-value">
            <div class="detail-text">{{ f.value || '—' }}</div>
            <div v-if="fieldLinks[idx]?.targets.length" class="field-links">
              <button
                v-for="t in fieldLinks[idx].targets"
                :key="t.id"
                class="jump-chip"
                type="button"
                :title="`跳转到${t.kind}设定「${t.title}」`"
                @click="emit('jump', t.id)"
              >
                <span class="jump-kind">{{ t.kind }}</span>
                <span class="jump-name">{{ t.title }}</span>
                <Icon name="chevron-right" :size="12" />
              </button>
            </div>
            <div v-if="fieldLinks[idx]?.mentions.length" class="field-links mention-links">
              <span class="mention-label">文中提及</span>
              <button
                v-for="t in fieldLinks[idx].mentions"
                :key="`m-${t.id}`"
                class="jump-chip mention"
                type="button"
                :title="`文中提及：跳转到${t.kind}设定「${t.title}」`"
                @click="emit('jump', t.id)"
              >
                <span class="jump-kind">{{ t.kind }}</span>
                <span class="jump-name">{{ t.title }}</span>
                <Icon name="chevron-right" :size="12" />
              </button>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="detail-empty">这张卡片还没有字段，点右下角「编辑卡片」补充。</div>

      <section
        v-if="outgoing.length || incoming.length || incomingMentions.length || children.length || unresolved.length"
        class="relation-section"
      >
        <h3 class="section-title">关联与跳转</h3>

        <div v-if="parentEdge" class="relation-row">
          <span class="relation-label">上级地点</span>
          <button class="relation-pill" type="button" @click="emit('jump', parentEdge.toId)">
            {{ parentEdge.toTitle }}
            <Icon name="chevron-right" :size="12" />
          </button>
        </div>

        <div v-if="outgoing.length" class="relation-group">
          <div class="relation-label">本卡片指向</div>
          <div class="relation-pills">
            <button
              v-for="e in outgoing"
              :key="e.id"
              class="relation-pill"
              type="button"
              @click="emit('jump', e.toId)"
            >
              <span class="pill-key">{{ e.key }}</span>
              <span class="pill-arrow">→</span>
              <span class="pill-kind">{{ targetKind(e.toId) }}</span>
              <span class="pill-name">{{ e.toTitle }}</span>
            </button>
          </div>
        </div>

        <div v-if="children.length" class="relation-group">
          <div class="relation-label">包含的下级地点（{{ children.length }}）</div>
          <div class="relation-pills">
            <button
              v-for="e in children"
              :key="`child-${e.id}`"
              class="relation-pill child"
              type="button"
              @click="emit('jump', e.fromId)"
            >
              <span class="pill-kind">{{ targetKind(e.fromId) }}</span>
              <span class="pill-name">{{ e.fromTitle }}</span>
              <span class="pill-arrow">↳</span>
            </button>
          </div>
        </div>

        <div v-if="incoming.length" class="relation-group">
          <div class="relation-label">被以下卡片关联（{{ incoming.length }}）</div>
          <div class="relation-pills">
            <button
              v-for="e in incoming"
              :key="`in-${e.id}`"
              class="relation-pill back"
              type="button"
              @click="emit('jump', e.fromId)"
            >
              <span class="pill-kind">{{ targetKind(e.fromId) }}</span>
              <span class="pill-name">{{ e.fromTitle }}</span>
              <span class="pill-arrow">—{{ e.key }}→</span>
              <span class="pill-self">{{ card.title }}</span>
            </button>
          </div>
        </div>

        <div v-if="incomingMentions.length" class="relation-group">
          <div class="relation-label">正文中被以下卡片提及（{{ incomingMentions.length }}）</div>
          <div class="relation-pills">
            <button
              v-for="m in incomingMentions"
              :key="`mention-in-${m.id}`"
              class="relation-pill back mention"
              type="button"
              :title="`跳转到${m.kind}设定「${m.title}」`"
              @click="emit('jump', m.id)"
            >
              <span class="pill-kind">{{ m.kind }}</span>
              <span class="pill-name">{{ m.title }}</span>
              <span class="pill-arrow">提及 {{ card.title }}</span>
            </button>
          </div>
        </div>

        <div v-if="unresolved.length" class="relation-group warn">
          <div class="relation-label">尚未找到对应卡片的引用</div>
          <div v-for="(u, i) in unresolved" :key="i" class="unresolved-line">{{ u }}</div>
          <div class="relation-hint">补建同名卡片后会自动连线；也可以点「编辑卡片」改成已有卡片的名称。</div>
        </div>
      </section>
      <div v-else class="relation-empty">
        这张卡片还没有关联。编辑卡片时，点字段右侧的「关联」按钮挑选已有卡片（可跨设定类型），或在字段里写另一张卡片的完整名称（如「所属势力：青灯宗」），保存后就会自动连线并可点击跳转。
      </div>
    </div>

    <template #footer>
      <button class="btn" type="button" @click="emit('close')">关闭</button>
      <button class="btn" type="button" @click="emit('delete', card)">
        <Icon name="trash" :size="13" />
        删除
      </button>
      <button class="btn btn-primary" type="button" @click="emit('edit', card)">
        <Icon name="edit" :size="13" />
        编辑卡片
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.card-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-top {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.kind-badge,
.order-badge {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
  letter-spacing: 0.03em;
  border: 1px solid color-mix(in srgb, var(--accent) 42%, var(--border));
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.order-badge {
  border-color: var(--border);
  background: var(--bg-inset);
  color: var(--text-muted);
}

.detail-top .btn {
  margin-right: 4px;
}

.detail-updated {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-faint);
}

.detail-fields {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border);
  border-radius: 13px;
  overflow: hidden;
  background: var(--bg-inset);
}

.detail-field {
  display: grid;
  grid-template-columns: 122px 1fr;
  gap: 12px;
  padding: 11px 14px;
  border-bottom: 1px solid var(--border);
}

.detail-field:last-child {
  border-bottom: none;
}

.detail-key {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: var(--fs-12);
  color: var(--text-muted);
  line-height: 1.65;
}

.detail-index {
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-faint);
  padding-top: 2px;
}

.detail-value {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.detail-text {
  font-size: var(--fs-13);
  color: var(--text-strong);
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
}

.field-links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.jump-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 7px 0 5px;
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--accent) 38%, var(--border));
  background: var(--accent-softer);
  color: var(--text);
  font-size: 11px;
  transition: background-color var(--dur-fast) linear, border-color var(--dur-fast) linear;
}

.jump-chip:hover {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.jump-chip.mention {
  border-style: dashed;
  border-color: color-mix(in srgb, var(--blue) 34%, var(--border));
  background: var(--bg-panel);
}

.jump-chip.mention:hover {
  border-color: var(--blue);
  background: color-mix(in srgb, var(--blue) 10%, var(--bg-panel));
}

.mention-links {
  align-items: center;
}

.mention-label {
  font-size: 10.5px;
  color: var(--text-faint);
  letter-spacing: 0.03em;
}

.relation-pill.mention {
  border-style: dashed;
}

.jump-kind {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--bg-panel);
  color: var(--accent-strong);
}

.jump-name {
  color: var(--text-strong);
}

.detail-empty,
.relation-empty {
  padding: 16px;
  border-radius: 12px;
  border: 1px dashed var(--border-strong);
  font-size: var(--fs-12);
  line-height: 1.75;
  color: var(--text-muted);
  background: var(--bg-inset);
}

.relation-section {
  padding: 14px;
  border-radius: 13px;
  border: 1px solid var(--border);
  background: linear-gradient(180deg, color-mix(in srgb, var(--bg-elevated) 70%, transparent), color-mix(in srgb, var(--bg-inset) 82%, transparent));
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.section-title {
  margin: 0;
  font-size: var(--fs-13);
  color: var(--text-strong);
  letter-spacing: 0.03em;
}

.relation-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.relation-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.relation-label {
  font-size: 11px;
  color: var(--text-faint);
  letter-spacing: 0.03em;
}

.relation-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.relation-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 3px 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text);
  font-size: var(--fs-12);
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.relation-pill:hover {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.relation-pill.child {
  border-color: color-mix(in srgb, var(--green) 42%, var(--border));
}

.relation-pill.back {
  flex-wrap: wrap;
}

.pill-key,
.pill-arrow,
.pill-self {
  color: var(--text-muted);
  font-size: 11px;
}

.pill-kind {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.pill-name {
  color: var(--text-strong);
  font-weight: 500;
}

.relation-group.warn {
  padding: 9px 10px;
  border-radius: 9px;
  background: var(--amber-soft);
  border: 1px solid color-mix(in srgb, var(--amber) 30%, var(--border));
}

.unresolved-line {
  font-size: var(--fs-12);
  color: var(--amber);
}

.relation-hint {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.6;
}

@media (max-width: 640px) {
  .detail-field {
    grid-template-columns: 1fr;
    gap: 4px;
  }
  .detail-updated {
    margin-left: 0;
    width: 100%;
  }
}
</style>