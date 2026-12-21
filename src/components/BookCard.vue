<script setup lang="ts">
/**
 * 服务需求：REQ-002、REQ-004、REQ-011；对应功能：FEAT-001、FEAT-005、FEAT-006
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
const cardTitle = computed(() => props.book.title || '未命名书稿');

function openMenu(e: MouseEvent) {
  e.stopPropagation();
  const target = e.currentTarget as HTMLElement | null;
  const rect = target?.getBoundingClientRect();
  emit('menu', {
    book: props.book,
    x: rect ? rect.left : e.clientX,
    y: rect ? rect.bottom + 6 : e.clientY,
  });
}
</script>

<template>
  <article
    class="book-card"
    :data-book-id="props.book.id"
    tabindex="0"
    role="button"
    :aria-label="`打开书稿 ${cardTitle}`"
    @click="emit('open', props.book)"
    @keydown.enter.self="emit('open', props.book)"
    @keydown.space.self.prevent="emit('open', props.book)"
    @contextmenu.prevent="emit('menu', { book: props.book, x: $event.clientX, y: $event.clientY })"
  >
    <div class="cover" :class="{ custom: !!props.book.coverDataUrl }" :style="props.book.coverDataUrl ? undefined : gradient">
      <img v-if="props.book.coverDataUrl" :src="props.book.coverDataUrl" alt="" draggable="false" />
      <template v-else>
        <span class="cover-initial" aria-hidden="true">{{ initial }}</span>
        <div class="cover-type">
          <span class="cover-kicker">文火 · 书稿</span>
          <span class="cover-title">{{ title }}</span>
        </div>
        <span class="cover-spine" aria-hidden="true" />
      </template>
      <span v-if="props.book.archived" class="cover-flag">已归档</span>
      <span v-if="props.book.broken" class="cover-status badge broken">无法读取</span>
      <span v-else class="cover-status badge" :class="props.book.status">{{ statusLabel(props.book.status) }}</span>
      <button class="cover-more icon-btn sm" type="button" title="更多操作" @click="openMenu">
        <Icon name="more" :size="16" />
      </button>
    </div>

    <div class="card-body">
      <h3 class="card-title" :class="{ untitled: !props.book.title }">{{ title }}</h3>
      <div class="card-meta">
        <template v-if="props.book.broken">
          <span>元数据无法读取</span>
        </template>
        <template v-else>
          <span>{{ formatWords(props.book.totalWords) }}</span>
          <i aria-hidden="true" />
          <span class="time">{{ formatDateTime(props.book.lastEditedAt) }}</span>
        </template>
      </div>
      <div class="card-tags">
        <span v-if="props.book.broken" class="card-no-tag">右键可删除，或从备份恢复</span>
        <template v-else-if="props.book.tags.length">
          <span v-for="tag in props.book.tags.slice(0, 2)" :key="tag" class="tag">{{ tag }}</span>
          <span v-if="props.book.tags.length > 2" class="tag more">+{{ props.book.tags.length - 2 }}</span>
        </template>
        <span v-else class="card-no-tag">{{ props.book.archived ? '位于归档区' : '尚未添加标签' }}</span>
      </div>
    </div>
  </article>
</template>

<style scoped>
.book-card {
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  padding: 12px;
  border-radius: var(--radius-md);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    transform var(--dur-base) var(--ease-lift),
    background-color var(--dur-base) linear,
    border-color var(--dur-base) linear,
    box-shadow var(--dur-base) var(--ease-out);
  outline: none;
}

.book-card::after {
  content: '';
  position: absolute;
  inset: 6px;
  z-index: -1;
  border-radius: 18px;
  box-shadow: var(--shadow-2);
  opacity: 0;
  transition: opacity var(--dur-base) linear;
  pointer-events: none;
}

.book-card:hover,
.book-card:focus-visible {
  transform: translateY(-4px);
  background: color-mix(in srgb, var(--bg-panel) 88%, var(--accent) 4%);
  border-color: var(--border);
}

.book-card:hover::after,
.book-card:focus-visible::after {
  opacity: 1;
}

.book-card:active {
  transform: translateY(-1px) scale(0.994);
  transition-duration: 90ms;
}

.cover {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3.25;
  flex: none;
  border-radius: 11px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  isolation: isolate;
  transition:
    transform var(--dur-slow) var(--ease-lift),
    box-shadow var(--dur-slow) var(--ease-out);
}

.cover::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.13), transparent 36%, rgba(0, 0, 0, 0.1));
  opacity: 0.65;
  pointer-events: none;
}

.book-card:hover .cover,
.book-card:focus-visible .cover {
  transform: translateY(-1px) scale(1.012);
  box-shadow:
    0 18px 38px rgba(0, 0, 0, 0.24),
    inset 0 0 0 1px rgba(255, 255, 255, 0.13);
}

.cover.custom img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cover-initial {
  position: absolute;
  right: -2px;
  bottom: -30px;
  font-family: var(--font-editor);
  font-size: 148px;
  font-weight: 600;
  line-height: 1;
  opacity: 0.13;
  transform: rotate(-6deg);
  pointer-events: none;
}

.cover-spine {
  position: absolute;
  left: 14px;
  top: 16px;
  bottom: 16px;
  width: 1px;
  background: linear-gradient(to bottom, transparent, rgba(255, 255, 255, 0.24), transparent);
  opacity: 0.7;
}

.cover-type {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 7px;
  max-width: 76%;
  margin-right: 6%;
  color: inherit;
}

.cover-kicker {
  font-size: 10px;
  letter-spacing: 0.22em;
  opacity: 0.58;
}

.cover-title {
  font-family: var(--font-editor);
  font-size: 21px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: 0.04em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.18);
}

.cover-flag {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 2;
  height: 21px;
  padding: 0 7px;
  display: inline-flex;
  align-items: center;
  border-radius: 6px;
  background: rgba(12, 13, 15, 0.52);
  color: #f2eee5;
  font-size: 10.5px;
  backdrop-filter: blur(4px);
}

.cover-status {
  position: absolute;
  left: 10px;
  bottom: 10px;
  z-index: 2;
  background: rgba(12, 13, 15, 0.64);
  backdrop-filter: blur(5px);
  color: #e7e2d8;
}

.cover-status.serializing {
  color: #b5d3be;
}

.cover-status.paused {
  color: #e3c797;
}

.cover-status.completed {
  color: #b8c7e2;
}

.cover-more {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  background: rgba(12, 13, 15, 0.46);
  color: #f1ede4;
  opacity: 0;
  transform: translateY(-3px);
  transition:
    opacity var(--dur-fast) linear,
    transform var(--dur-base) var(--ease-lift),
    background-color var(--dur-fast) linear;
  backdrop-filter: blur(5px);
}

.book-card:hover .cover-more,
.book-card:focus-within .cover-more,
.cover-more:focus-visible {
  opacity: 1;
  transform: translateY(0);
}

.cover-more:hover {
  background: rgba(12, 13, 15, 0.7);
  color: #fff;
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 11px 4px 2px;
  min-height: 0;
}

.card-title {
  margin: 0;
  color: var(--text-strong);
  font-size: var(--fs-15);
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: var(--font-editor);
}

.card-title.untitled {
  color: var(--text-muted);
  font-family: var(--font-ui);
  font-weight: 500;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
}

.card-meta i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text-faint);
  flex: none;
}

.card-meta .time {
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-tags {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 21px;
  overflow: hidden;
}

.card-no-tag {
  color: var(--text-faint);
  font-size: var(--fs-11);
}
</style>