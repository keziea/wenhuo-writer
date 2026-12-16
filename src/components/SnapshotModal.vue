<script setup lang="ts">
/**
 * 服务需求：REQ-034、REQ-035；对应功能：FEAT-026、FEAT-027
 */
import { computed, onMounted, ref, watch } from 'vue';
import { api, type Snapshot, type SnapshotDetail } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { formatFullDateTime, formatWords } from '../utils/format';
import Modal from './Modal.vue';
import ConfirmModal from './ConfirmModal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const snapshots = ref<Snapshot[]>([]);
const loading = ref(true);
const creating = ref(false);
const restoring = ref(false);
const preview = ref<SnapshotDetail | null>(null);
const previewLoadingId = ref('');
const confirmRestore = ref<Snapshot | null>(null);
const confirmDelete = ref<Snapshot | null>(null);
const error = ref('');

const chapterId = computed(() => store.currentChapterId || '');
const chapterLabel = computed(() => {
  const ch = store.currentChapter;
  if (!ch) return '未选择章节';
  const idx = (store.currentBook?.volumes || []).findIndex((v) => v.id === ch.volumeId) + 1;
  const vol = store.currentBook?.volumes.find((v) => v.id === ch.volumeId);
  const chs = (store.currentBook?.chapters || []).filter((c) => c.volumeId === ch.volumeId);
  const ci = chs.findIndex((c) => c.id === ch.id) + 1;
  return `${vol?.title || `第${Math.max(1, idx)}卷`} · ${ch.title || `第${Math.max(1, ci)}章`}`;
});

const canCreateSnapshot = computed(() => !!chapterId.value && !!store.chapterContent.trim() && !creating.value);
const createDisabledReason = computed(() => {
  if (!chapterId.value) return '请先选择一章';
  if (!store.chapterContent.trim()) return '当前章节还没有正文';
  return creating.value ? '正在创建快照' : '为当前内容存一份快照';
});

function reasonLabel(reason: string) {
  if (reason === 'manual') return '手动';
  if (reason === 'auto') return '自动';
  if (reason === 'before-rollback' || reason === 'before-restore') return '回滚前';
  if (reason === 'before-replace') return '替换前';
  return reason || '快照';
}

async function loadSnapshots() {
  const bookId = store.currentBookId;
  const cid = chapterId.value;
  if (!bookId || !cid) {
    snapshots.value = [];
    loading.value = false;
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    snapshots.value = await api.listSnapshots(bookId, cid);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    loading.value = false;
  }
}

async function createSnapshot() {
  const bookId = store.currentBookId;
  const cid = chapterId.value;
  if (!bookId || !cid || creating.value) return;
  if (!store.chapterContent.trim()) {
    toast.info('当前章节还没有正文，先写一点再存快照');
    return;
  }
  creating.value = true;
  error.value = '';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '保存当前内容失败，未创建快照。';
      return;
    }
    const res = await api.createSnapshot(bookId, cid, store.chapterContent, 'manual');
    if (!res) {
      toast.info('当前内容与上一份快照相同，未重复创建');
    } else {
      toast.success('已创建手动快照');
    }
    await loadSnapshots();
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    creating.value = false;
  }
}

async function openPreview(snap: Snapshot) {
  const bookId = store.currentBookId;
  if (!bookId) return;
  previewLoadingId.value = snap.id;
  error.value = '';
  try {
    preview.value = await api.readSnapshot(bookId, snap.id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    previewLoadingId.value = '';
  }
}

function askRestore(snap: Snapshot) {
  confirmRestore.value = snap;
}

async function doRestore() {
  const snap = confirmRestore.value;
  confirmRestore.value = null;
  const bookId = store.currentBookId;
  if (!snap || !bookId || restoring.value) return;
  restoring.value = true;
  error.value = '';
  try {
    const ok = await store.flushSave();
    if (!ok) {
      error.value = '当前内容保存失败，回滚已取消。';
      return;
    }
    const res = await api.restoreSnapshot(bookId, snap.id);
    if (res.chapterId !== store.currentChapterId) {
      store.currentBook = res.state;
      await store.selectChapter(res.chapterId);
      store.markExternalContent(res.content, res.state);
    } else {
      store.markExternalContent(res.content, res.state);
    }
    toast.success('已回滚到所选快照，回滚前的版本已自动存档');
    emit('close');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    restoring.value = false;
  }
}

async function doDelete() {
  const snap = confirmDelete.value;
  confirmDelete.value = null;
  const bookId = store.currentBookId;
  if (!snap || !bookId) return;
  try {
    await api.deleteSnapshot(bookId, snap.id);
    if (preview.value?.id === snap.id) preview.value = null;
    await loadSnapshots();
    toast.success('已删除该快照');
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  }
}

watch(chapterId, () => {
  preview.value = null;
  void loadSnapshots();
});

onMounted(() => {
  void loadSnapshots();
});
</script>

<template>
  <Modal title="版本快照" :subtitle="`当前章节：${chapterLabel}`" size="xwide" @close="emit('close')">
    <div class="snap-toolbar">
      <p class="snap-hint">自动快照在连续写作约 5 分钟后生成，每章最多保留 60 份；回滚与全书替换前也会自动留底。</p>
      <button class="btn btn-primary" type="button" :disabled="!canCreateSnapshot" :title="createDisabledReason" @click="createSnapshot">
        <Icon name="save" :size="14" />
        {{ creating ? '创建中…' : '为当前内容存一份快照' }}
      </button>
    </div>

    <p v-if="error" class="snap-error">{{ error }}</p>

    <div class="snap-cols">
      <div class="snap-list-wrap">
        <div v-if="loading" class="snap-empty">正在读取快照…</div>
        <div v-else-if="!snapshots.length" class="snap-empty">
          <Icon name="history" :size="22" />
          <p>本章还没有快照。写一段正文后，点上方「为当前内容存一份快照」即可留底。</p>
        </div>
        <div v-else class="snap-list">
          <div
            v-for="s in snapshots"
            :key="s.id"
            class="snap-item"
            :class="{ active: preview?.id === s.id }"
            role="button"
            tabindex="0"
            :aria-label="`查看 ${formatFullDateTime(s.createdAt)} 的快照`"
            @click="openPreview(s)"
            @keydown.enter.self="openPreview(s)"
            @keydown.space.self.prevent="openPreview(s)"
          >
            <span class="snap-reason" :class="s.reason">{{ reasonLabel(s.reason) }}</span>
            <span class="snap-meta">
              <strong>{{ formatFullDateTime(s.createdAt) }}</strong>
              <small>{{ formatWords(s.wordCount) }}</small>
            </span>
            <span class="snap-item-actions">
              <button class="mini-btn" type="button" title="回滚到此快照" @click.stop="askRestore(s)">
                <Icon name="restore" :size="13" />
              </button>
              <button class="mini-btn danger" type="button" title="删除快照" @click.stop="confirmDelete = s">
                <Icon name="trash" :size="13" />
              </button>
            </span>
          </div>
        </div>
      </div>

      <div class="snap-preview">
        <div v-if="previewLoadingId" class="snap-empty">正在读取快照内容…</div>
        <template v-else-if="preview">
          <header class="preview-head">
            <div>
              <strong>{{ formatFullDateTime(preview.createdAt) }}</strong>
              <span class="preview-sub">{{ reasonLabel(preview.reason) }}快照 · {{ formatWords(preview.wordCount) }}</span>
            </div>
            <button class="btn btn-sm btn-primary" type="button" :disabled="restoring" @click="askRestore(preview)">
              <Icon name="restore" :size="13" />回滚到这一版
            </button>
          </header>
          <pre class="preview-content">{{ preview.content || '（空内容）' }}</pre>
        </template>
        <div v-else class="snap-empty">
          <Icon name="file" :size="22" />
          <p>点左侧任意快照，在这里查看当时的正文。</p>
        </div>
      </div>
    </div>

    <template #footer>
      <button class="btn" type="button" @click="emit('close')">关闭</button>
    </template>

    <ConfirmModal
      v-if="confirmRestore"
      title="回滚到这份快照"
      :message="`将当前章节恢复为 ${formatFullDateTime(confirmRestore.createdAt)} 的版本？`"
      detail="当前内容会先自动存成一份「回滚前」快照，再被所选版本覆盖；已保存的 Markdown 文件同步更新。"
      confirm-text="确认回滚"
      @confirm="doRestore"
      @cancel="confirmRestore = null"
    />
    <ConfirmModal
      v-if="confirmDelete"
      title="删除快照"
      :message="`确定删除 ${formatFullDateTime(confirmDelete.createdAt)} 的快照？`"
      detail="只会删除这一份历史快照，不影响当前正文。"
      confirm-text="删除"
      danger
      @confirm="doDelete"
      @cancel="confirmDelete = null"
    />
  </Modal>
</template>

<style scoped>
.snap-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.snap-hint {
  margin: 0;
  font-size: var(--fs-11);
  line-height: 1.7;
  color: var(--text-faint);
}

.snap-toolbar .btn {
  flex: none;
}

.snap-error {
  margin: 0 0 10px;
  color: var(--danger);
  font-size: var(--fs-12);
}

.snap-cols {
  display: grid;
  grid-template-columns: minmax(260px, 0.95fr) minmax(300px, 1.25fr);
  gap: 16px;
  min-height: 380px;
  max-height: 56vh;
}

.snap-list-wrap,
.snap-preview {
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 11px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  overflow: hidden;
}

.snap-list {
  overflow-y: auto;
  padding: 7px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.snap-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  text-align: left;
  padding: 9px 9px;
  border-radius: 8px;
  border: 1px solid transparent;
  cursor: pointer;
  outline: none;
  transition: background-color var(--dur-fast) linear, border-color var(--dur-fast) linear;
}

.snap-item:hover,
.snap-item:focus-visible {
  background: var(--bg-hover);
}

.snap-item.active {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 35%, transparent);
}

.snap-reason {
  flex: none;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--bg-active);
  color: var(--text-muted);
}

.snap-reason.auto {
  background: var(--blue-soft, var(--bg-active));
  color: var(--blue, var(--text-muted));
}

.snap-reason.before-rollback,
.snap-reason.before-restore,
.snap-reason.before-replace {
  background: var(--amber-soft);
  color: var(--amber);
}

.snap-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.snap-meta strong {
  font-size: var(--fs-12);
  font-weight: 500;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.snap-meta small {
  font-size: 10.5px;
  color: var(--text-faint);
}

.snap-item-actions {
  flex: none;
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity var(--dur-fast) linear;
}

.snap-item:hover .snap-item-actions,
.snap-item.active .snap-item-actions,
.snap-item:focus-within .snap-item-actions {
  opacity: 1;
}

.mini-btn {
  width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  border-radius: 6px;
  color: var(--text-muted);
  cursor: pointer;
}

.mini-btn:hover {
  background: var(--bg-active);
  color: var(--text-strong);
}

.mini-btn.danger:hover {
  color: var(--danger);
  background: var(--danger-soft);
}

.preview-head {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 13px;
  border-bottom: 1px solid var(--border);
}

.preview-head > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.preview-head strong {
  font-size: var(--fs-12);
  color: var(--text-strong);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.preview-sub {
  font-size: 10.5px;
  color: var(--text-faint);
}

.preview-content {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 14px 16px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--font-editor);
  font-size: 14px;
  line-height: 1.85;
  color: var(--text);
  background: transparent;
}

.snap-empty {
  flex: 1;
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 24px;
  text-align: center;
  font-size: var(--fs-12);
  line-height: 1.7;
  color: var(--text-faint);
}

.snap-empty p {
  margin: 0;
  max-width: 240px;
}
</style>