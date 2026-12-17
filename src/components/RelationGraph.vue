<script setup lang="ts">
/**
 * 服务需求：REQ-065；对应功能：FEAT-052（设定卡片关系图谱：节点按类型着色，连线显示关联字段）
 * 依据：ADR-0008
 */
import { computed } from 'vue';
import type { SettingCard } from '../api';
import type { CardRelationEdge } from '../utils/cardRelations';
import { typeColorKey } from '../utils/cardTemplates';

const props = withDefaults(
  defineProps<{
    nodes: SettingCard[];
    edges: CardRelationEdge[];
    compact?: boolean;
    showLabels?: boolean;
  }>(),
  { compact: false, showLabels: true }
);
const emit = defineEmits<{ (e: 'select', id: string): void }>();

const W = computed(() => (props.compact ? 380 : 760));
const H = computed(() => (props.compact ? 270 : 460));
const CX = computed(() => W.value / 2);
const CY = computed(() => H.value / 2);
const gridId = `graph-grid-${Math.random().toString(36).slice(2, 9)}`;

interface Pos {
  x: number;
  y: number;
}

const positions = computed<Map<string, Pos>>(() => {
  const map = new Map<string, Pos>();
  const list = props.nodes;
  const n = list.length;
  if (!n) return map;
  const cx = CX.value;
  const cy = CY.value;
  if (n === 1) {
    map.set(list[0].id, { x: cx, y: cy });
    return map;
  }
  const compactScale = props.compact ? 0.72 : 1;
  let rings: Array<{ count: number; rx: number; ry: number }>;
  if (n <= 4) rings = [{ count: n, rx: (props.compact ? 128 : 170) * compactScale, ry: (props.compact ? 82 : 100) * compactScale }];
  else if (n <= 6) rings = [{ count: n, rx: (props.compact ? 132 : 210) * compactScale, ry: (props.compact ? 84 : 126) * compactScale }];
  else if (n <= 10) rings = [{ count: n, rx: 235 * compactScale, ry: 145 * compactScale }];
  else if (n <= 18) {
    const inner = Math.floor(n * 0.36);
    rings = [
      { count: n - inner, rx: 268 * compactScale, ry: 168 * compactScale },
      { count: inner, rx: 126 * compactScale, ry: 78 * compactScale },
    ];
  } else {
    const inner = Math.floor(n * 0.2);
    const mid = Math.floor(n * 0.32);
    rings = [
      { count: n - inner - mid, rx: 286 * compactScale, ry: 178 * compactScale },
      { count: mid, rx: 178 * compactScale, ry: 110 * compactScale },
      { count: inner, rx: 76 * compactScale, ry: 48 * compactScale },
    ];
  }
  let cursor = 0;
  for (const ring of rings) {
    const chunk = list.slice(cursor, cursor + ring.count);
    cursor += chunk.length;
    const offset = -Math.PI / 2 + (ring.count < 6 ? 0 : Math.PI / ring.count);
    chunk.forEach((card, i) => {
      const angle = offset + (Math.PI * 2 * i) / Math.max(1, ring.count);
      map.set(card.id, {
        x: cx + Math.cos(angle) * ring.rx,
        y: cy + Math.sin(angle) * ring.ry,
      });
    });
  }
  return map;
});

const metrics = computed(() => {
  if (props.compact) return { fontSize: 14, height: 30, pad: 24, dotR: 3.2, maxW: 108, minW: 52 };
  return { fontSize: 13, height: 34, pad: 28, dotR: 3.6, maxW: 122, minW: 58 };
});

function nodeWidth(card: SettingCard) {
  const m = metrics.value;
  const len = Math.max(2, Math.min(7, (card.title || '未命名').length));
  return Math.min(m.maxW, Math.max(m.minW, len * m.fontSize + m.pad));
}

function nodeLabel(card: SettingCard) {
  const t = card.title || '未命名';
  const max = props.compact ? 6 : 7;
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

interface EdgeGeom {
  edge: CardRelationEdge;
  path: string;
  lx: number;
  ly: number;
  reversed: boolean;
}

const edgePairs = computed(() => new Set(props.edges.map((e) => `${e.fromId}>${e.toId}`)));

const edgeGeoms = computed<EdgeGeom[]>(() => {
  const out: EdgeGeom[] = [];
  const seenPair = new Map<string, number>();
  for (const edge of props.edges) {
    const a = positions.value.get(edge.fromId);
    const b = positions.value.get(edge.toId);
    if (!a || !b) continue;
    if (a.x === b.x && a.y === b.y) continue;
    const reversed = edgePairs.value.has(`${edge.toId}>${edge.fromId}`);
    const pairKey = [edge.fromId, edge.toId].sort().join('|');
    const idx = seenPair.get(pairKey) || 0;
    seenPair.set(pairKey, idx + 1);
    let mx = (a.x + b.x) / 2;
    let my = (a.y + b.y) / 2;
    let path = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    if (reversed || idx > 0) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const sign = edge.fromId < edge.toId ? 1 : -1;
      const bend = (props.compact ? 14 : 32) * sign + idx * (props.compact ? 8 : 14);
      const nx = -dy / len;
      const ny = dx / len;
      mx += nx * bend;
      my += ny * bend;
      path = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
    }
    out.push({ edge, path, lx: mx, ly: my, reversed });
  }
  return out;
});

const showEdgeLabels = computed(() => props.showLabels && !props.compact && props.edges.length <= 18);
</script>

<template>
  <div class="relation-graph" :class="{ compact, empty: !nodes.length }">
    <svg
      v-if="nodes.length"
      class="graph-svg"
      :class="{ compact }"
      :viewBox="`0 0 ${W} ${H}`"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="设定卡片关系图谱"
    >
      <defs>
        <pattern :id="gridId" width="38" height="38" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="1.2" r="1.1" fill="currentColor" opacity="0.08" />
        </pattern>
      </defs>
      <rect x="0" y="0" :width="W" :height="H" :fill="`url(#${gridId})`" class="graph-bg" />
      <g class="edges">
        <g v-for="g in edgeGeoms" :key="g.edge.id" class="edge" :class="{ hierarchy: g.edge.hierarchy }">
          <path :d="g.path" class="edge-line" />
          <text v-if="showEdgeLabels" :x="g.lx" :y="g.ly - 5" class="edge-label" text-anchor="middle">
            {{ g.edge.key }}
          </text>
          <title>{{ g.edge.fromTitle }} —{{ g.edge.key }}→ {{ g.edge.toTitle }}</title>
        </g>
      </g>
      <g class="nodes">
        <g
          v-for="card in nodes"
          :key="card.id"
          class="node"
          :class="`tone-${typeColorKey(card.kind)}`"
          :transform="`translate(${positions.get(card.id)?.x || CX} ${positions.get(card.id)?.y || CY})`"
          role="button"
          tabindex="0"
          :aria-label="`${card.kind}：${card.title}`"
          @click="emit('select', card.id)"
          @keydown.enter.prevent="emit('select', card.id)"
        >
          <title>{{ card.kind }} · {{ card.title }}</title>
          <rect
            :x="-nodeWidth(card) / 2"
            :y="-metrics.height / 2"
            :width="nodeWidth(card)"
            :height="metrics.height"
            :rx="metrics.height / 2"
            class="node-chip"
          />
          <circle :cx="-nodeWidth(card) / 2 + metrics.height * 0.44" cy="0" :r="metrics.dotR" class="node-dot" />
          <text :x="metrics.height * 0.34" y="0.5" text-anchor="middle" dominant-baseline="middle" class="node-label">
            {{ nodeLabel(card) }}
          </text>
        </g>
      </g>
      <text v-if="!edges.length" :x="CX" :y="H - 20" text-anchor="middle" class="graph-hint">
        在任意字段里填写另一张卡片的名称，就会自动连线
      </text>
    </svg>
    <div v-else class="graph-empty">
      <span>当前范围还没有卡片，添加两张以上即可看到关系连线。</span>
    </div>
  </div>
</template>

<style scoped>
.relation-graph {
  width: 100%;
  border-radius: 13px;
  overflow: hidden;
  background:
    radial-gradient(80% 80% at 50% 0%, color-mix(in srgb, var(--accent) 8%, transparent), transparent 70%),
    var(--bg-inset);
  border: 1px solid var(--border);
}

.graph-svg {
  display: block;
  width: 100%;
  height: auto;
  max-height: 500px;
  color: var(--text);
}

.relation-graph.compact .graph-svg {
  width: 100%;
  height: 208px;
  max-height: 208px;
}

.graph-bg {
  color: var(--text-faint);
}

.edge-line {
  fill: none;
  stroke: color-mix(in srgb, var(--accent) 55%, var(--border-strong));
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.72;
}

.edge.hierarchy .edge-line {
  stroke: color-mix(in srgb, var(--green) 62%, var(--accent) 38%);
  stroke-dasharray: 6 4;
}

.edge-label {
  font-size: 11.5px;
  fill: var(--text-muted);
  paint-order: stroke;
  stroke: var(--bg-panel);
  stroke-width: 4px;
  stroke-linejoin: round;
  pointer-events: none;
  user-select: none;
}

.graph-hint {
  font-size: 12px;
  fill: var(--text-faint);
}

.node {
  cursor: pointer;
  outline: none;
}

.node-chip {
  fill: var(--bg-elevated);
  stroke: color-mix(in srgb, var(--accent) 52%, var(--border-strong));
  stroke-width: 1.3;
  transition: filter var(--dur-fast) linear;
}

.node:hover .node-chip,
.node:focus-visible .node-chip {
  stroke-width: 2.2;
  filter: brightness(1.14);
}

.node-dot {
  fill: var(--accent-strong);
}

.node-label {
  font-size: 13px;
  font-weight: 500;
  fill: var(--text-strong);
  pointer-events: none;
  user-select: none;
}

.graph-svg.compact .node-label {
  font-size: 14px;
}

.graph-svg.compact .edge-line {
  stroke-width: 1.8;
}

/* 类型色调：文字色/边框色随类型变化 */
.node.tone-jade .node-chip { stroke: color-mix(in srgb, var(--green) 62%, var(--border-strong)); }
.node.tone-jade .node-dot { fill: var(--green); }
.node.tone-indigo .node-chip { stroke: color-mix(in srgb, var(--blue) 65%, var(--border-strong)); }
.node.tone-indigo .node-dot { fill: var(--blue); }
.node.tone-rose .node-chip { stroke: color-mix(in srgb, var(--rose) 68%, var(--border-strong)); }
.node.tone-rose .node-dot { fill: var(--amber); }
.node.tone-clay .node-chip { stroke: color-mix(in srgb, var(--danger) 55%, var(--border-strong)); }
.node.tone-clay .node-dot { fill: var(--danger); }
.node.tone-moss .node-chip { stroke: color-mix(in srgb, var(--green) 48%, var(--amber) 52%); }
.node.tone-moss .node-dot { fill: var(--green); }
.node.tone-plum .node-chip { stroke: color-mix(in srgb, var(--rose) 48%, var(--blue) 52%); }
.node.tone-plum .node-dot { fill: var(--rose); }

.graph-empty {
  padding: 22px 12px;
  text-align: center;
  font-size: var(--fs-11);
  color: var(--text-faint);
  line-height: 1.7;
}
</style>