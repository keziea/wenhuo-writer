<script setup lang="ts">
/**
 * 服务需求：REQ-003、REQ-051；对应功能：FEAT-002、FEAT-041
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { BookSummary } from '../api';
import BookCard from './BookCard.vue';
import BookRow from './BookRow.vue';

const props = defineProps<{ items: BookSummary[]; view: 'card' | 'list' }>();
const emit = defineEmits<{
  (e: 'open', book: BookSummary): void;
  (e: 'menu', payload: { book: BookSummary; x: number; y: number }): void;
}>();

const scroller = ref<HTMLElement | null>(null);
const viewportWidth = ref(1000);
const viewportHeight = ref(700);
const scrollTop = ref(0);
const overscanRows = 3;
let resizeObserver: ResizeObserver | null = null;
let rafId = 0;

const CARD_GAP = 18;
const CARD_MIN = 214;
const CARD_ROW_HEIGHT = 308;
const LIST_ROW_HEIGHT = 76;

const cols = computed(() => {
  if (props.view === 'list') return 1;
  const avail = Math.max(220, viewportWidth.value - 12);
  return Math.max(1, Math.floor((avail + CARD_GAP) / (CARD_MIN + CARD_GAP)));
});

const rowHeight = computed(() => (props.view === 'list' ? LIST_ROW_HEIGHT : CARD_ROW_HEIGHT));
const rowCount = computed(() => Math.ceil(props.items.length / cols.value));
const totalHeight = computed(() => Math.max(1, rowCount.value * rowHeight.value));

const startRow = computed(() => Math.max(0, Math.floor(scrollTop.value / rowHeight.value) - overscanRows));
const endRow = computed(() =>
  Math.min(rowCount.value, Math.ceil((scrollTop.value + viewportHeight.value) / rowHeight.value) + overscanRows)
);
const visibleItems = computed(() => {
  const start = startRow.value * cols.value;
  const end = Math.min(props.items.length, endRow.value * cols.value);
  return props.items.slice(start, end);
});

const visibleStyle = computed(() => ({
  transform: `translate3d(0, ${startRow.value * rowHeight.value}px, 0)`,
  gridTemplateColumns: `repeat(${cols.value}, minmax(0, 1fr))`,
  gridAutoRows: `${rowHeight.value}px`,
  columnGap: props.view === 'card' ? `${CARD_GAP}px` : '0px',
}));

function updateViewport() {
  const el = scroller.value;
  if (!el) return;
  viewportWidth.value = el.clientWidth;
  viewportHeight.value = el.clientHeight;
}

function onScroll() {
  if (rafId) return;
  rafId = window.requestAnimationFrame(() => {
    rafId = 0;
    if (scroller.value) scrollTop.value = scroller.value.scrollTop;
  });
}

watch(
  () => props.view,
  async () => {
    await nextTick();
    updateViewport();
  }
);

watch(
  () => props.items.length,
  () => {
    const maxScroll = Math.max(0, totalHeight.value - viewportHeight.value);
    if (scrollTop.value > maxScroll && scroller.value) {
      scroller.value.scrollTop = maxScroll;
      scrollTop.value = maxScroll;
    }
  }
);

onMounted(() => {
  updateViewport();
  resizeObserver = new ResizeObserver(updateViewport);
  if (scroller.value) resizeObserver.observe(scroller.value);
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  if (rafId) window.cancelAnimationFrame(rafId);
});
</script>

<template>
  <div ref="scroller" class="vgrid" :class="props.view" @scroll.passive="onScroll">
    <div class="sizer" :style="{ height: `${totalHeight}px` }">
      <div class="visible" :class="props.view" :style="visibleStyle">
        <div v-for="book in visibleItems" :key="book.id" class="cell" :class="props.view">
          <BookCard v-if="props.view === 'card'" :book="book" @open="emit('open', $event)" @menu="emit('menu', $event)" />
          <BookRow v-else :book="book" @open="emit('open', $event)" @menu="emit('menu', $event)" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.vgrid {
  position: relative;
  height: 100%;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 4px 2px 32px;
  contain: strict;
  overscroll-behavior: contain;
}

.sizer {
  position: relative;
  width: 100%;
}

.visible {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: grid;
  will-change: transform;
}

.visible.card {
  padding: 0 4px;
}

.cell {
  min-width: 0;
  overflow: hidden;
}

.cell.card {
  height: 100%;
  padding-bottom: 12px;
}

.cell.list {
  height: 100%;
  padding: 4px 0;
}
</style>