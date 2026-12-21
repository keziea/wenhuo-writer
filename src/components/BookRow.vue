<script setup lang="ts">
/**
 * 服务需求：REQ-003；对应功能：FEAT-002
 */
import { computed } from 'vue';
import type { BookSummary } from '../api';
import { coverGradientStyle, coverInitial } from '../utils/gradient';
import { formatDateTime, formatWords, statusLabel } from '../utils/format';
import Icon from './Icon.vue';

const props = defineProps<{ book: BookSummary }>();
const emit = defineEmits<{ (e: 'open', book: BookSummary): void; (e: 'menu', payload: { book: BookSummary; x: number; y: number }): void }>();

const title = computed(() => props.book.title || '未命名书稿');
const gradient = computed(() => coverGradientStyle(props.book.id || props.book.title));
const initial = computed(() => coverInitial(props.book.title || '未命名书稿'));

function openMenu(e: MouseEvent) {
  e.stopPropagation();
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
  emit('menu', { book: props.book, x: rect.right - 180, y: rect.bottom + 6 });
}
</script>

<template>
  <article
    class="book-row"
    tabindex="0"
    role="button"
    :aria-label="`打开书稿 ${title}`"
    @click="emit('open', props.book)"
    @keydown.enter.self="emit('open', props.book)"
    @keydown.space.self.prevent="emit('open', props.book)"
    @contextmenu.prevent="emit('menu', { book: props.book, x: $event.clientX, y: $event.clientY })"
  >
    <div class="mini-cover" :style="props.book.coverDataUrl ? undefined : gradient">
      <img v-if="props.book.coverDataUrl" :src="props.book.coverDataUrl" alt="" draggable="false" />
      <span v-else>{{ initial }}</span>
    </div>
    <div class="row-main">
      <div class="row-title-line">
        <h3 :class="{ untitled: !props.book.title }">{{ title }}</h3>
        <span v-if="props.book.broken" class="badge broken">无法读取</span>
        <span v-else class="badge" :class="props.book.status">{{ statusLabel(props.book.status) }}</span>
        <span v-if="props.book.archived" class="badge archived">已归档</span>
      </div>
      <div class="row-tags">
        <span v-if="props.book.broken" class="no-tag">元数据无法读取 · 右键可删除或从备份恢复</span>
        <template v-else-if="props.book.tags.length">
          <span v-for="tag in props.book.tags.slice(0, 4)" :key="tag" class="tag">{{ tag }}</span>
          <span v-if="props.book.tags.length > 4" class="tag">+{{ props.book.tags.length - 4 }}</span>
        </template>
        <span v-else class="no-tag">无标签</span>
      </div>
    </div>
    <div class="row-words">{{ formatWords(props.book.totalWords) }}</div>
    <div class="row-time">{{ formatDateTime(props.book.lastEditedAt) }}</div>
    <button class="icon-btn sm row-more" type="button" title="更多操作" @click="openMenu">
      <Icon name="more" :size="16" />
    </button>
  </article>
</template>

<style scoped>
.book-row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  height: 100%;
  padding: 8px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    transform var(--dur-base) var(--ease-lift),
    background-color var(--dur-fast) linear,
    border-color var(--dur-fast) linear,
    box-shadow var(--dur-base) var(--ease-out);
  outline: none;
}

.book-row:hover,
.book-row:focus-visible {
  background: var(--bg-panel);
  border-color: var(--border);
  transform: translateX(2px);
  box-shadow: var(--shadow-1);
}

.book-row:active {
  background: var(--bg-hover);
  transform: translateX(1px) scale(0.997);
}

.mini-cover {
  width: 42px;
  height: 54px;
  flex: none;
  border-radius: 6px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-editor);
  font-size: 20px;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.08),
    0 4px 10px rgba(0, 0, 0, 0.16);
  transition: transform var(--dur-base) var(--ease-lift);
}

.book-row:hover .mini-cover {
  transform: scale(1.035) rotate(-1deg);
}

.mini-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.row-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.row-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.row-title-line h3 {
  margin: 0;
  font-family: var(--font-editor);
  font-size: var(--fs-15);
  font-weight: 600;
  color: var(--text-strong);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-title-line h3.untitled {
  color: var(--text-muted);
  font-family: var(--font-ui);
  font-weight: 500;
}

.row-tags {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 20px;
  overflow: hidden;
}

.no-tag {
  font-size: var(--fs-11);
  color: var(--text-faint);
}

.row-words {
  width: 110px;
  flex: none;
  text-align: right;
  color: var(--text-muted);
  font-size: var(--fs-12);
  font-variant-numeric: tabular-nums;
}

.row-time {
  width: 126px;
  flex: none;
  text-align: right;
  color: var(--text-faint);
  font-size: var(--fs-12);
  white-space: nowrap;
}

.row-more {
  opacity: 0;
  flex: none;
}

.book-row:hover .row-more,
.book-row:focus-within .row-more {
  opacity: 1;
}
</style>