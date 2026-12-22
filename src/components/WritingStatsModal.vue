<script setup lang="ts">
/**
 * 写作统计弹窗：今日净写字数、今日写作时长、全部书稿当前总字数与按日历史记录
 * 服务需求：REQ-038、REQ-074；对应功能：FEAT-018、FEAT-061；依据：ADR-0019、ADR-0020
 */
import { computed, onMounted, ref } from 'vue';
import Modal from './Modal.vue';
import Icon from './Icon.vue';
import { useAppStore } from '../stores/app';
import { formatDuration, formatNumber, formatSignedNumber, formatStatsDate } from '../utils/format';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const refreshing = ref(false);

const stats = computed(() => store.writingStats);
const todayKey = computed(() => stats.value.today || '');
const todayWords = computed(() => Number(stats.value.todayWords) || 0);
const todaySeconds = computed(() => Number(stats.value.todaySeconds) || 0);
const totalWords = computed(() => Math.max(0, Math.round(Number(stats.value.totalWords) || 0)));

const dailyRows = computed(() => {
  const base = Array.isArray(stats.value.daily) ? stats.value.daily : [];
  const rows = base.map((row) => ({ ...row }));
  const idx = rows.findIndex((row) => row.date === todayKey.value);
  if (idx >= 0) {
    rows[idx].words = todayWords.value;
    rows[idx].seconds = todaySeconds.value;
  } else if (todayKey.value) {
    rows.unshift({ date: todayKey.value, words: todayWords.value, seconds: todaySeconds.value });
  }
  return rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));
});

const hasActivity = computed(() => dailyRows.value.some((row) => Number(row.words) !== 0 || Number(row.seconds) > 0));

const bookRows = computed(() => {
  const list = Array.isArray(stats.value.books) ? stats.value.books.slice() : [];
  return list.sort((a, b) => (Number(b.totalWords) || 0) - (Number(a.totalWords) || 0));
});

function signedClass(n: number): string {
  if (n > 0) return 'positive';
  if (n < 0) return 'negative';
  return 'zero';
}

async function refreshAll() {
  refreshing.value = true;
  try {
    await store.flushWritingTime();
    await store.refreshWritingStats();
  } finally {
    refreshing.value = false;
  }
}

onMounted(async () => {
  // 先把正文编辑器里待保存的输入落盘，再把本地尚未落盘的写作秒数写入台账，最后取最新统计
  await store.flushSave();
  await refreshAll();
});
</script>

<template>
  <Modal title="写作统计" subtitle="按天记录净写字数与写作时长，删除正文或章节后会同步扣减" size="wide" @close="emit('close')">
    <div class="stats-modal" data-testid="writing-stats-modal">
      <div class="stats-overview">
        <div class="stats-card">
          <span class="stats-label"><Icon name="book" :size="14" /> 全部书稿当前总字数</span>
          <strong class="stats-value" data-testid="stats-total">{{ formatNumber(totalWords) }} <small>字</small></strong>
          <span class="stats-hint">只统计各书稿当前有效正文；删字、移入回收站或删除章节/书稿后会自动减少</span>
        </div>
        <div class="stats-card">
          <span class="stats-label"><Icon name="feather" :size="14" /> 今日净写字数</span>
          <strong class="stats-value" :class="signedClass(todayWords)" data-testid="stats-today-words">
            {{ formatSignedNumber(todayWords) }} <small>字</small>
          </strong>
          <span class="stats-hint">新增为正、删除为负；当天删掉的字不计入今日成果</span>
        </div>
        <div class="stats-card">
          <span class="stats-label"><Icon name="clock" :size="14" /> 今日写作时长</span>
          <strong class="stats-value" data-testid="stats-today-seconds">{{ formatDuration(todaySeconds) }}</strong>
          <span class="stats-hint">按编辑器实际输入活动累计；连续 60 秒没有输入自动暂停计时</span>
        </div>
      </div>

      <p v-if="stats.reconcileError" class="stats-error">统计对账暂时失败：{{ stats.reconcileError }}</p>

      <section class="stats-section">
        <header class="stats-section-head">
          <h3>每日记录</h3>
          <span class="stats-count">{{ dailyRows.length }} 天</span>
        </header>
        <div class="stats-table-wrap" data-testid="stats-daily-list">
          <table class="stats-table">
            <thead>
              <tr>
                <th>日期</th>
                <th class="num">净写字数</th>
                <th class="num">写作时长</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in dailyRows" :key="row.date" :class="{ today: row.date === todayKey }">
                <td>
                  <span class="day-label">{{ formatStatsDate(row.date, todayKey) }}</span>
                  <span class="day-key">{{ row.date }}</span>
                </td>
                <td class="num" :class="signedClass(Number(row.words) || 0)">{{ formatSignedNumber(row.words) }} 字</td>
                <td class="num">{{ formatDuration(row.seconds) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="!hasActivity" class="stats-empty">还没有写作记录。写下第一段文字并保存后，这里会自动开始按天累计。</p>
      </section>

      <section class="stats-section">
        <header class="stats-section-head">
          <h3>各书稿当前字数</h3>
          <span class="stats-count">{{ bookRows.length }} 本</span>
        </header>
        <div v-if="bookRows.length" class="book-stats" data-testid="stats-books-list">
          <div v-for="book in bookRows" :key="book.id || book.title" class="book-stat-row">
            <span class="book-stat-title">
              <Icon name="book" :size="14" />
              <span>{{ book.title || '未命名书稿' }}</span>
              <span v-if="book.archived" class="archived-badge">已归档</span>
            </span>
            <b>{{ formatNumber(book.totalWords) }} 字</b>
          </div>
        </div>
        <p v-else class="stats-empty">书架里还没有可统计的书稿。</p>
      </section>

      <p class="stats-footnote">
        口径说明：总字数为当前全部书稿有效正文之和；每日净写字数按总字数变化对账（新增为正、删除为负），首次升级时只建立基线，不把旧稿字数算作当天新增。统计数据只保存在本机，不随书稿导出或完整数据迁移。
      </p>
    </div>

    <template #footer>
      <button class="btn btn-ghost" type="button" :disabled="refreshing" @click="refreshAll">
        <Icon name="history" :size="15" /> {{ refreshing ? '刷新中…' : '刷新' }}
      </button>
      <button class="btn btn-primary" type="button" @click="emit('close')">关闭</button>
    </template>
  </Modal>
</template>

<style scoped>
.stats-modal {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.stats-overview {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.stats-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 14px 15px;
  border: 1px solid var(--border-soft, var(--border));
  border-radius: 12px;
  background: var(--bg-elevated, var(--bg-soft));
}

.stats-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: var(--fs-12);
}

.stats-value {
  font-family: var(--font-serif, inherit);
  font-size: 28px;
  line-height: 1.15;
  letter-spacing: 0.01em;
  color: var(--text-strong);
  font-variant-numeric: tabular-nums;
}

.stats-value small {
  font-size: 14px;
  font-weight: 400;
  color: var(--text-muted);
}

.stats-value.positive {
  color: var(--green);
}

.stats-value.negative {
  color: var(--danger);
}

.stats-hint {
  color: var(--text-faint);
  font-size: var(--fs-11);
  line-height: 1.55;
}

.stats-error {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  color: var(--danger);
  background: color-mix(in srgb, var(--danger) 12%, transparent);
  font-size: var(--fs-12);
}

.stats-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stats-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
}

.stats-section-head h3 {
  margin: 0;
  font-size: var(--fs-14);
  color: var(--text-strong);
  font-weight: 600;
}

.stats-count {
  color: var(--text-faint);
  font-size: var(--fs-11);
}

.stats-table-wrap {
  max-height: 270px;
  overflow: auto;
  border: 1px solid var(--border-soft, var(--border));
  border-radius: 10px;
}

.stats-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-13);
}

.stats-table th,
.stats-table td {
  padding: 8px 12px;
  text-align: left;
  border-bottom: 1px solid var(--border-soft, var(--border));
}

.stats-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--bg-elevated, var(--bg-soft));
  color: var(--text-muted);
  font-weight: 500;
  font-size: var(--fs-11);
}

.stats-table tbody tr:last-child td {
  border-bottom: 0;
}

.stats-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.stats-table .positive {
  color: var(--green);
}

.stats-table .negative {
  color: var(--danger);
}

.stats-table .zero {
  color: var(--text-muted);
}

.stats-table tr.today td {
  background: color-mix(in srgb, var(--accent) 7%, transparent);
}

.day-label {
  color: var(--text);
}

.day-key {
  margin-left: 7px;
  color: var(--text-faint);
  font-size: var(--fs-11);
  font-variant-numeric: tabular-nums;
}

.stats-empty {
  margin: 0;
  color: var(--text-faint);
  font-size: var(--fs-12);
  line-height: 1.6;
}

.book-stats {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 180px;
  overflow: auto;
}

.book-stat-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 12px;
  border: 1px solid var(--border-soft, var(--border));
  border-radius: 9px;
  font-size: var(--fs-13);
}

.book-stat-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  color: var(--text);
}

.book-stat-title > span:first-of-type {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.book-stat-row b {
  font-weight: 500;
  color: var(--text-strong);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.archived-badge {
  flex: none;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bg-soft);
  color: var(--text-faint);
  font-size: 10px;
}

.stats-footnote {
  margin: 0;
  color: var(--text-faint);
  font-size: var(--fs-11);
  line-height: 1.65;
}

@media (max-width: 760px) {
  .stats-overview {
    grid-template-columns: 1fr;
  }
}
</style>