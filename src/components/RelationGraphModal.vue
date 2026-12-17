<script setup lang="ts">
/**
 * 服务需求：REQ-065；对应功能：FEAT-052（全屏关系图谱：类型筛选、节点点击跳转、关联字段列表）
 * 依据：ADR-0008
 */
import { computed, ref } from 'vue';
import type { CardType, SettingCard } from '../api';
import { buildCardRelations, getScopedGraph } from '../utils/cardRelations';
import { typeColorKey } from '../utils/cardTemplates';
import Modal from './Modal.vue';
import Icon from './Icon.vue';
import RelationGraph from './RelationGraph.vue';

const props = defineProps<{
  cards: SettingCard[];
  cardTypes: CardType[];
  initialKind?: string;
}>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'jump', id: string): void }>();

const filterKind = ref(props.initialKind || '全部');
const kinds = computed(() => {
  const names: string[] = [];
  for (const t of props.cardTypes) if (!names.includes(t.name)) names.push(t.name);
  for (const c of props.cards) if (c.kind && !names.includes(c.kind)) names.push(c.kind);
  return names;
});
const relations = computed(() => buildCardRelations(props.cards));
const scoped = computed(() => getScopedGraph(props.cards, filterKind.value, relations.value));
const connectedNodes = computed(() => {
  const ids = new Set<string>();
  for (const e of scoped.value.edges) {
    ids.add(e.fromId);
    ids.add(e.toId);
  }
  return scoped.value.nodes.filter((c) => ids.has(c.id));
});
const isolatedNodes = computed(() => {
  const ids = new Set(connectedNodes.value.map((c) => c.id));
  return scoped.value.nodes.filter((c) => !ids.has(c.id));
});
const kindCounts = computed(() => {
  const map = new Map<string, number>();
  for (const c of props.cards) map.set(c.kind, (map.get(c.kind) || 0) + 1);
  return map;
});

function jump(id: string) {
  emit('jump', id);
}
</script>

<template>
  <Modal
    title="关系图谱"
    :subtitle="`点击任意节点查看详情并沿关联跳转 · 当前 ${scoped.nodes.length} 张卡片、${connectedNodes.length} 张已连线、${scoped.edges.length} 条关系`"
    size="xwide"
    @close="emit('close')"
  >
    <div class="graph-modal">
      <div class="graph-toolbar">
        <div class="filter-bar">
          <button
            class="chip"
            :class="{ active: filterKind === '全部' }"
            type="button"
            @click="filterKind = '全部'"
          >
            全部 {{ cards.length }}
          </button>
          <button
            v-for="k in kinds"
            :key="k"
            class="chip kind-chip"
            :class="{ active: filterKind === k }"
            type="button"
            @click="filterKind = k"
          >
            <span class="chip-dot" :class="`tone-${typeColorKey(k)}`" />
            {{ k }} {{ kindCounts.get(k) || 0 }}
          </button>
        </div>
        <div class="graph-legend">
          <span><i class="legend-line" />字段关联</span>
          <span><i class="legend-line hierarchy" />地点上下级</span>
        </div>
      </div>

      <div class="graph-body">
        <div class="graph-stage">
          <RelationGraph
            v-if="connectedNodes.length"
            :nodes="connectedNodes"
            :edges="scoped.edges"
            :show-labels="false"
            @select="jump"
          />
          <div v-else class="graph-blank">
            <Icon name="graph" :size="22" />
            <strong>当前范围还没有字段关联</strong>
            <span>在任意卡片的字段里写另一张卡片的完整名称（如「所属势力：青灯宗」「上级地点：木川郡」），保存后就会自动连线。</span>
          </div>
        </div>

        <aside class="graph-side">
          <div v-if="scoped.edges.length" class="edge-panel">
            <div class="edge-panel-title">
              <Icon name="spark" :size="13" />
              关联明细（{{ scoped.edges.length }} 条，点击跳转）
            </div>
            <div class="edge-list">
              <button
                v-for="e in scoped.edges"
                :key="e.id"
                class="edge-item"
                :class="{ hierarchy: e.hierarchy }"
                type="button"
                @click="jump(e.toId)"
              >
                <span class="edge-from">{{ e.fromTitle }}</span>
                <span class="edge-key">—{{ e.key }}→</span>
                <span class="edge-to">{{ e.toTitle }}</span>
              </button>
            </div>
          </div>
          <div v-else class="graph-tip">
            字段值写另一张卡片的完整名称（如「所属势力：青灯宗」「上级地点：木川郡」），保存后就会在这里自动连线；同名多值用顿号分隔，也可写 [[卡片名称]]。
          </div>

          <div v-if="isolatedNodes.length" class="isolated-panel">
            <div class="edge-panel-title">
              <Icon name="book" :size="13" />
              暂未连线的卡片（{{ isolatedNodes.length }} 张）
            </div>
            <p class="isolated-hint">字段里写入其他卡片的名称后会自动连线；点击可直接查看详情。</p>
            <div class="isolated-list">
              <button
                v-for="c in isolatedNodes"
                :key="c.id"
                class="isolated-chip"
                type="button"
                :title="`${c.kind} · ${c.title}`"
                @click="jump(c.id)"
              >
                <span class="chip-dot" :class="`tone-${typeColorKey(c.kind)}`" />
                <span class="iso-title">{{ c.title }}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>

    <template #footer>
      <div class="left">离线本地关系图，不联网、不含 AI；关联随设定卡片 JSON 自动保存与迁移</div>
      <button class="btn btn-primary" type="button" @click="emit('close')">关闭图谱</button>
    </template>
  </Modal>
</template>

<style scoped>
.graph-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.graph-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 12px;
  align-items: start;
}

.graph-stage {
  min-width: 0;
}

.graph-side {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-height: 500px;
  overflow-y: auto;
  padding-right: 2px;
}

@media (max-width: 980px) {
  .graph-body {
    grid-template-columns: 1fr;
  }
  .graph-side {
    max-height: none;
  }
}

.graph-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  flex: 1 1 auto;
}

.kind-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--accent);
}

.chip-dot.tone-jade { background: var(--green); }
.chip-dot.tone-indigo { background: var(--blue); }
.chip-dot.tone-rose { background: var(--rose); }
.chip-dot.tone-clay { background: var(--danger); }
.chip-dot.tone-moss { background: color-mix(in srgb, var(--green) 55%, var(--amber)); }
.chip-dot.tone-plum { background: color-mix(in srgb, var(--rose) 55%, var(--blue)); }

.graph-legend {
  flex: none;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 4px;
  font-size: 11px;
  color: var(--text-faint);
}

.graph-legend span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.legend-line {
  display: inline-block;
  width: 18px;
  height: 0;
  border-top: 1.5px solid color-mix(in srgb, var(--accent) 60%, var(--border-strong));
}

.legend-line.hierarchy {
  border-top-style: dashed;
  border-top-color: color-mix(in srgb, var(--green) 62%, var(--accent) 38%);
}

.edge-panel {
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
}

.edge-panel-title {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-12);
  color: var(--text-muted);
  margin-bottom: 8px;
}

.edge-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 196px;
  overflow-y: auto;
}

.edge-item {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  min-height: 26px;
  padding: 3px 8px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text);
  font-size: 11px;
  text-align: left;
  line-height: 1.45;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.edge-item:hover {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.edge-item.hierarchy {
  border-color: color-mix(in srgb, var(--green) 40%, var(--border));
}

.edge-from,
.edge-to {
  color: var(--text-strong);
}

.edge-key {
  color: var(--text-faint);
  font-size: 10px;
}

.graph-tip {
  padding: 11px 13px;
  border-radius: 11px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-inset);
  color: var(--text-muted);
  font-size: 11.5px;
  line-height: 1.7;
}

.graph-blank {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 190px;
  padding: 24px;
  border-radius: 13px;
  border: 1px dashed var(--border-strong);
  background: var(--bg-inset);
  color: var(--text-muted);
  text-align: center;
}

.graph-blank strong {
  font-size: var(--fs-13);
  color: var(--text-strong);
}

.graph-blank span {
  max-width: 460px;
  font-size: var(--fs-12);
  line-height: 1.75;
  color: var(--text-faint);
}

.isolated-panel {
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
}

.isolated-hint {
  margin: -3px 0 8px;
  font-size: 10.5px;
  color: var(--text-faint);
  line-height: 1.55;
}

.isolated-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  max-height: 190px;
  overflow-y: auto;
}

.isolated-chip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 0;
  height: 26px;
  padding: 0 5px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text);
  font-size: 11px;
  transition: border-color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.isolated-chip:hover {
  border-color: var(--accent);
  background: var(--accent-softer);
}

.isolated-chip .chip-dot {
  flex: none;
  width: 5px;
  height: 5px;
}

.iso-title {
  color: var(--text-strong);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>