/**
 * 全局应用状态：启动引导、书架、当前书稿、编辑器保存链路
 * 服务需求：REQ-001、REQ-012、REQ-018、REQ-020、REQ-031 → REQ-037、REQ-044、REQ-046、REQ-048、REQ-064、REQ-065、REQ-066、REQ-068、REQ-072；对应功能：FEAT-001、FEAT-014、FEAT-017、FEAT-025、FEAT-026、FEAT-027、FEAT-029、FEAT-038、FEAT-039、FEAT-051、FEAT-052、FEAT-053、FEAT-055、FEAT-059；依据：ADR-0008、ADR-0009、ADR-0011、ADR-0015
 */
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { editorBridge } from '../utils/editorBridge';
import {
  api,
  type AppSettings,
  type BookState,
  type BookStatus,
  type BookSummary,
  type EditorMode,
  type SettingCard,
  type CardType,
  type Inspiration,
} from '../api';
import { countWords } from '../utils/wordCount';
import { DEFAULT_SHORTCUT_MAP } from '../utils/shortcuts';
import { useToastStore } from './toast';

const FALLBACK_SETTINGS: AppSettings = {
  theme: 'ember',
  fontFamily: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", "STSong", SimSun, serif',
  fontFamilyPreset: 'serif',
  fontSize: 19,
  fontWeight: 400,
  lineHeight: 1.9,
  pageMargin: 72,
  editorWidth: 760,
  defaultSaveDir: '',
  shelfView: 'card',
  lastOpenedBookId: '',
  shortcuts: { ...DEFAULT_SHORTCUT_MAP },
  autoBackup: { enabled: false, intervalMinutes: 30, retention: 7 },
  dailyGoal: 2000,
};

const AUTOSAVE_DELAY = 700;
const LAST_CHAPTER_PREFIX = 'wenhuo:last-chapter:';
const DAILY_WORDS_KEY = 'wenhuo:daily-words';

/** 今日写作进度只存本机界面存储（按自然日重置），不进入书稿目录，也不随导出迁移。 */
function todayDateKey(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function readTodayLog(): { date: string; total: number } {
  try {
    const raw = window.localStorage.getItem(DAILY_WORDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === todayDateKey() && Number.isFinite(Number(parsed.total))) {
        return { date: parsed.date, total: Math.max(0, Math.floor(Number(parsed.total))) };
      }
    }
  } catch (_) {
    // 存储不可用时退回内存统计
  }
  return { date: todayDateKey(), total: 0 };
}

/** 每本书上次停留的章节只记在本机界面存储里，不进书稿数据，也不随导出迁移。 */
function readLastChapter(bookId: string): string {
  try {
    return window.localStorage.getItem(`${LAST_CHAPTER_PREFIX}${bookId}`) || '';
  } catch (_) {
    return '';
  }
}

function writeLastChapter(bookId: string, chapterId: string) {
  try {
    if (chapterId) window.localStorage.setItem(`${LAST_CHAPTER_PREFIX}${bookId}`, chapterId);
    else window.localStorage.removeItem(`${LAST_CHAPTER_PREFIX}${bookId}`);
  } catch (_) {
    // 忽略浏览器存储不可用的情况；仅作为恢复上次章节的便利，不影响书稿保存
  }
}

export const useAppStore = defineStore('app', () => {
  const toast = useToastStore();

  const booting = ref(true);
  const bootError = ref('');
  const bootstrapped = ref(false);
  const version = ref('1.0.0');
  const books = ref<BookSummary[]>([]);
  const settings = ref<AppSettings>({ ...FALLBACK_SETTINGS });
  const paths = ref({ userDataDir: '', defaultBooksDir: '' });

  const view = ref<'shelf' | 'writer'>('shelf');
  const currentBook = ref<BookState | null>(null);
  const currentChapterId = ref<string | null>(null);
  const chapterContent = ref('');
  const contentRevision = ref(0);
  const editorMode = ref<EditorMode>('preview');
  const focusMode = ref(false);
  const leftOpen = ref(true);
  const rightOpen = ref(true);
  const rightTab = ref<'settings' | 'inspiration'>('settings');

  const saveState = ref<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const lastSavedAt = ref('');
  const pendingMarkdown = ref<string | null>(null);
  let pendingWordCount: number | null = null;
  const currentWordCount = ref(0);

  // 今日写作进度：只在正文落盘成功后按新增字数累计，避免每次按键写状态/写存储
  const dailyLog = readTodayLog();
  const todayWords = ref(dailyLog.total);
  const dailyGoal = computed(() => Math.max(0, Number(settings.value.dailyGoal) || 0));

  // 章纲独立保存链路：与正文并行，互不覆盖；内容存于 05_章纲 下的独立 Markdown
  const outlineContent = ref('');
  const outlineRevision = ref(0);
  const outlineWordCount = ref(0);
  const outlineSaveState = ref<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const lastOutlineSavedAt = ref('');
  const pendingOutline = ref<string | null>(null);

  // 卷纲独立保存链路：每卷 05_章纲/第NN卷/_卷纲.md，独立于正文与章纲
  const volumeOutlineVolumeId = ref<string | null>(null);
  const volumeOutlineContent = ref('');
  const volumeOutlineRevision = ref(0);
  const volumeOutlineWordCount = ref(0);
  const volumeOutlineSaveState = ref<'saved' | 'dirty' | 'saving' | 'error'>('saved');
  const lastVolumeOutlineSavedAt = ref('');
  const pendingVolumeOutline = ref<string | null>(null);

  const cards = ref<SettingCard[]>([]);
  const cardTypes = ref<CardType[]>([]);
  const inspirations = ref<Inspiration[]>([]);
  const auxLoading = ref(false);
  const auxLoadError = ref('');
  let auxLoadPromise: Promise<void> | null = null;
  let auxLoadSeq = 0;
  let auxLoadedBookId = '';
  let bookOpenSeq = 0;

  let saveTimer: number | null = null;
  let savingPromise: Promise<boolean> | null = null;
  let outlineSaveTimer: number | null = null;
  let outlineSavingPromise: Promise<boolean> | null = null;
  let volumeOutlineSaveTimer: number | null = null;
  let volumeOutlineSavingPromise: Promise<boolean> | null = null;

  const currentBookId = computed(() => currentBook.value?.info.id || null);
  const currentChapter = computed(
    () => currentBook.value?.chapters.find((c) => c.id === currentChapterId.value) || null
  );
  const currentVolume = computed(() => {
    const ch = currentChapter.value;
    if (!ch || !currentBook.value) return null;
    return currentBook.value.volumes.find((v) => v.id === ch.volumeId) || null;
  });
  const volumeOutlineVolume = computed(
    () => currentBook.value?.volumes.find((v) => v.id === volumeOutlineVolumeId.value) || null
  );
  // 当前正在编辑的章节尚未落盘，书稿索引里的 wordCount 还是上次保存值；
  // 用“实时字数 − 已保存字数”的差量补偿本卷/全书合计，避免每敲一键都改 chapters 触发侧栏整树重绘。
  const liveWordDelta = computed(() => {
    const ch = currentChapter.value;
    if (!ch) return 0;
    return currentWordCount.value - (ch.wordCount || 0);
  });
  const currentVolumeWords = computed(() => {
    if (!currentBook.value || !currentChapter.value) return 0;
    const vid = currentChapter.value.volumeId;
    const saved = currentBook.value.chapters
      .filter((c) => c.volumeId === vid)
      .reduce((s, c) => s + (c.wordCount || 0), 0);
    return Math.max(0, saved + liveWordDelta.value);
  });
  const bookWords = computed(() => {
    if (!currentBook.value) return 0;
    const saved = currentBook.value.chapters.reduce((s, c) => s + (c.wordCount || 0), 0);
    return Math.max(0, saved + liveWordDelta.value);
  });

  function addDailyWords(delta: number) {
    if (!Number.isFinite(delta) || delta <= 0) return;
    const today = todayDateKey();
    if (dailyLog.date !== today) {
      dailyLog.date = today;
      dailyLog.total = 0;
    }
    dailyLog.total += Math.round(delta);
    todayWords.value = dailyLog.total;
    try {
      window.localStorage.setItem(DAILY_WORDS_KEY, JSON.stringify(dailyLog));
    } catch (_) {
      // 忽略存储失败，内存中仍保留本次会话的统计
    }
  }

  function syncTodayWordsDate() {
    const today = todayDateKey();
    if (dailyLog.date === today) return;
    dailyLog.date = today;
    dailyLog.total = 0;
    todayWords.value = 0;
    try {
      window.localStorage.setItem(DAILY_WORDS_KEY, JSON.stringify(dailyLog));
    } catch (_) {
      // ignore
    }
  }

  function clearSaveTimer() {
    if (saveTimer !== null) {
      window.clearTimeout(saveTimer);
      saveTimer = null;
    }
  }

  function clearOutlineSaveTimer() {
    if (outlineSaveTimer !== null) {
      window.clearTimeout(outlineSaveTimer);
      outlineSaveTimer = null;
    }
  }

  function clearVolumeOutlineSaveTimer() {
    if (volumeOutlineSaveTimer !== null) {
      window.clearTimeout(volumeOutlineSaveTimer);
      volumeOutlineSaveTimer = null;
    }
  }

  function updateChapterInBook(
    chapterId: string,
    patch: Partial<{ wordCount: number; outlineWordCount: number; hasOutline: boolean; title: string; updatedAt: string }>
  ) {
    const ch = currentBook.value?.chapters.find((c) => c.id === chapterId);
    if (ch) Object.assign(ch, patch);
  }

  function updateVolumeInBook(
    volumeId: string,
    patch: Partial<{ outlineWordCount: number; hasOutline: boolean; title: string; updatedAt: string }>
  ) {
    const vol = currentBook.value?.volumes.find((v) => v.id === volumeId);
    if (vol) Object.assign(vol, patch);
  }

  function resetVolumeOutlineState(clearTarget = true) {
    clearVolumeOutlineSaveTimer();
    if (clearTarget) volumeOutlineVolumeId.value = null;
    volumeOutlineContent.value = '';
    pendingVolumeOutline.value = null;
    volumeOutlineRevision.value += 1;
    volumeOutlineWordCount.value = 0;
    volumeOutlineSaveState.value = 'saved';
    lastVolumeOutlineSavedAt.value = '';
  }

  async function bootstrap() {
    booting.value = true;
    bootError.value = '';
    try {
      const data = await api.bootstrap();
      books.value = data.books;
      settings.value = data.settings;
      paths.value = data.paths;
      version.value = data.version;
      bootstrapped.value = true;
    } catch (err) {
      bootError.value = err instanceof Error ? err.message : String(err);
    } finally {
      booting.value = false;
    }
  }

  async function refreshAll() {
    try {
      const data = await api.bootstrap();
      books.value = data.books;
      settings.value = data.settings;
      paths.value = data.paths;
      version.value = data.version;
      bootstrapped.value = true;
    } catch (err) {
      toast.error(`刷新数据失败：${err instanceof Error ? err.message : String(err)}`);
      throw err;
    }
  }

  async function refreshBooks() {
    try {
      books.value = await api.listBooks();
    } catch (err) {
      toast.error(`刷新书架失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
    const next = await api.updateSettings(partial);
    settings.value = next;
    return next;
  }

  async function setShelfView(mode: 'card' | 'list') {
    if (settings.value.shelfView === mode) return;
    try {
      settings.value = await api.updateSettings({ shelfView: mode });
    } catch (err) {
      toast.error(`视图切换失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  function clearCurrentBook() {
    bookOpenSeq += 1;
    auxLoadSeq += 1;
    auxLoading.value = false;
    auxLoadError.value = '';
    auxLoadPromise = null;
    auxLoadedBookId = '';
    currentBook.value = null;
    currentChapterId.value = null;
    chapterContent.value = '';
    pendingMarkdown.value = null;
    pendingWordCount = null;
    contentRevision.value += 1;
    currentWordCount.value = 0;
    outlineContent.value = '';
    pendingOutline.value = null;
    outlineRevision.value += 1;
    outlineWordCount.value = 0;
    outlineSaveState.value = 'saved';
    lastOutlineSavedAt.value = '';
    resetVolumeOutlineState(true);
    cards.value = [];
    cardTypes.value = [];
    inspirations.value = [];
    saveState.value = 'saved';
  }

  async function closeBook() {
    const ok = await flushSave();
    if (!ok) return;
    if (focusMode.value) {
      focusMode.value = false;
      try {
        await api.setFullscreen(false);
      } catch (_) {
        // ignore
      }
    }
    clearCurrentBook();
    view.value = 'shelf';
    await refreshBooks();
  }

  async function loadCurrentChapter() {
    const bookId = currentBookId.value;
    const chapterId = currentChapterId.value;
    if (!bookId || !chapterId) {
      chapterContent.value = '';
      contentRevision.value += 1;
      currentWordCount.value = 0;
      pendingMarkdown.value = null;
      pendingWordCount = null;
      saveState.value = 'saved';
      outlineContent.value = '';
      outlineRevision.value += 1;
      outlineWordCount.value = 0;
      pendingOutline.value = null;
      outlineSaveState.value = 'saved';
      lastOutlineSavedAt.value = '';
      return;
    }
    const [res, outline] = await Promise.all([api.readChapter(bookId, chapterId), api.readOutline(bookId, chapterId)]);
    if (currentChapterId.value !== chapterId || currentBookId.value !== bookId) return;
    chapterContent.value = res.content;
    contentRevision.value += 1;
    pendingMarkdown.value = null;
    pendingWordCount = null;
    currentWordCount.value = res.wordCount;
    updateChapterInBook(chapterId, {
      wordCount: res.wordCount,
      outlineWordCount: outline.wordCount,
      hasOutline: outline.hasOutline,
    });
    saveState.value = 'saved';
    writeLastChapter(bookId, chapterId);
    lastSavedAt.value = res.wordCount >= 0 ? new Date().toISOString() : lastSavedAt.value;
    outlineContent.value = outline.content;
    outlineRevision.value += 1;
    pendingOutline.value = null;
    outlineWordCount.value = outline.wordCount;
    outlineSaveState.value = 'saved';
    lastOutlineSavedAt.value = outline.updatedAt || new Date().toISOString();
  }

  async function selectChapter(chapterId: string | null) {
    const same = chapterId === currentChapterId.value;
    // 点在正在写的这一章上也不应该卡在章纲视图里，应回到正文预览
    if (same && editorMode.value !== 'volume-outline' && editorMode.value !== 'outline') return;
    const ok = await flushSave();
    if (!ok) return;
    if (editorMode.value === 'volume-outline') {
      editorMode.value = 'preview';
      resetVolumeOutlineState(true);
    } else if (same && editorMode.value === 'outline') {
      // 只有点在当前章本身时才退出章纲回正文；切到别的章仍停留在章纲视图，方便连续写多章大纲
      editorMode.value = 'preview';
    }
    if (same) return;
    currentChapterId.value = chapterId;
    pendingMarkdown.value = null;
    pendingWordCount = null;
    await loadCurrentChapter();
  }

  /**
   * 后台加载设定卡片、类型与灵感碎片：只发一次 books:aux IPC，主进程卡片目录只扫描一次。
   * 不阻塞写作页出现；结果回来时若用户已切到别的书稿则丢弃，避免串书。
   * 服务需求：REQ-072；对应功能：FEAT-059；依据：ADR-0015
   */
  async function loadAuxData(bookId: string): Promise<void> {
    const seq = ++auxLoadSeq;
    auxLoading.value = true;
    auxLoadError.value = '';
    const task = (async () => {
      try {
        const data = await api.loadBookAux(bookId);
        if (seq !== auxLoadSeq || currentBookId.value !== bookId) return;
        cards.value = data.cards;
        cardTypes.value = data.cardTypes;
        inspirations.value = data.inspirations;
        auxLoadedBookId = bookId;
        auxLoadError.value = '';
      } catch (err) {
        if (seq !== auxLoadSeq || currentBookId.value !== bookId) return;
        auxLoadError.value = err instanceof Error ? err.message : String(err);
      } finally {
        if (seq === auxLoadSeq) {
          auxLoading.value = false;
          auxLoadPromise = null;
        }
      }
    })();
    auxLoadPromise = task;
    await task;
  }

  /** 新建/编辑卡片、打开关系图谱前调用，确保后台加载已结束（失败时自动重试一次） */
  async function ensureAuxLoaded(): Promise<void> {
    const bookId = currentBookId.value;
    if (!bookId) return;
    if (auxLoadedBookId === bookId) return;
    if (auxLoadPromise) {
      await auxLoadPromise;
      if (auxLoadedBookId === bookId) return;
    }
    if (auxLoading.value) return;
    await loadAuxData(bookId);
  }

  async function openBookById(bookId: string) {
    const ok = await flushSave();
    if (!ok) return;
    const seq = ++bookOpenSeq;
    syncTodayWordsDate();
    // 从专注模式里开新书 / 切换书稿时，同步退出原生全屏，避免界面已退出专注但窗口仍全屏
    if (focusMode.value) await setFocusMode(false);
    try {
      const state = await api.openBook(bookId);
      if (seq !== bookOpenSeq) return;
      currentBook.value = state;
      settings.value = { ...settings.value, lastOpenedBookId: bookId };
      const remembered = readLastChapter(bookId);
      const first = state.chapters.some((c) => c.id === remembered)
        ? remembered
        : state.chapters[0]?.id || null;
      currentChapterId.value = first;
      pendingMarkdown.value = null;
      pendingWordCount = null;
      currentWordCount.value = 0;
      outlineContent.value = '';
      pendingOutline.value = null;
      outlineWordCount.value = 0;
      outlineSaveState.value = 'saved';
      lastOutlineSavedAt.value = '';
      resetVolumeOutlineState(true);
      editorMode.value = 'preview';
      focusMode.value = false;
      leftOpen.value = true;
      rightOpen.value = true;
      saveState.value = 'saved';
      // 先只等书稿状态与当前章节正文（打开即所见），设定/灵感随后台加载，不拖住写作页切换
      await loadCurrentChapter();
      if (seq !== bookOpenSeq) return;
      cards.value = [];
      cardTypes.value = [];
      inspirations.value = [];
      auxLoadedBookId = '';
      auxLoading.value = true;
      auxLoadSeq += 1;
      view.value = 'writer';
      void loadAuxData(bookId);
    } catch (err) {
      if (seq !== bookOpenSeq) return;
      toast.error(`打开书稿失败：${err instanceof Error ? err.message : String(err)}`);
      // 书稿文件夹可能在软件外部被删除/移动：顺手刷新书架，让失效记录被自动清理
      await refreshBooks();
    }
  }

  function applyBookState(state: BookState) {
    const editingId = currentChapterId.value;
    currentBook.value = state;
    if (
      editorMode.value === 'volume-outline' &&
      (!volumeOutlineVolumeId.value || !state.volumes.some((v) => v.id === volumeOutlineVolumeId.value))
    ) {
      editorMode.value = 'preview';
      resetVolumeOutlineState(true);
    }
    if (editingId && state.chapters.some((c) => c.id === editingId)) {
      currentChapterId.value = editingId;
    } else {
      const fallback = state.chapters[0]?.id || null;
      if (fallback !== editingId) {
        currentChapterId.value = fallback;
        void loadCurrentChapter();
      }
    }
  }

  async function applyBookStateEnsureChapter(state: BookState) {
    currentBook.value = state;
    if (
      editorMode.value === 'volume-outline' &&
      (!volumeOutlineVolumeId.value || !state.volumes.some((v) => v.id === volumeOutlineVolumeId.value))
    ) {
      editorMode.value = 'preview';
      resetVolumeOutlineState(true);
    }
    if (!currentChapterId.value || !state.chapters.some((c) => c.id === currentChapterId.value)) {
      currentChapterId.value = state.chapters[0]?.id || null;
      await loadCurrentChapter();
    }
  }

  function queueSave(markdown: string, wordCount?: number) {
    if (!currentChapterId.value || !currentBook.value) return;
    const wc = typeof wordCount === 'number' ? wordCount : countWords(markdown);
    chapterContent.value = markdown;
    pendingMarkdown.value = markdown;
    pendingWordCount = wc;
    currentWordCount.value = wc;
    // 性能：输入期间只更新当前章节实时字数，章节索引与侧栏在 700ms 落盘后再一次性更新
    saveState.value = 'dirty';
    clearSaveTimer();
    saveTimer = window.setTimeout(() => {
      void flushSave();
    }, AUTOSAVE_DELAY);
  }

  function queueOutlineSave(markdown: string) {
    if (!currentChapterId.value || !currentBook.value) return;
    const wc = markdown.trim() ? countWords(markdown) : 0;
    outlineContent.value = markdown;
    pendingOutline.value = markdown;
    outlineWordCount.value = wc;
    // 性能：章纲输入期间不写章节索引，落盘成功后由 flushOutlineSave 统一更新字数与“有纲”标记
    outlineSaveState.value = 'dirty';
    clearOutlineSaveTimer();
    outlineSaveTimer = window.setTimeout(() => {
      void flushOutlineSave();
    }, AUTOSAVE_DELAY);
  }

  async function flushOutlineSave(): Promise<boolean> {
    clearOutlineSaveTimer();
    while (outlineSavingPromise) {
      const ok = await outlineSavingPromise;
      if (!ok) return false;
      clearOutlineSaveTimer();
    }
    while (pendingOutline.value !== null && currentBook.value && currentChapterId.value) {
      const bookId = currentBook.value.info.id;
      const chapterId = currentChapterId.value;
      const md = pendingOutline.value;
      pendingOutline.value = null;
      outlineSaveState.value = 'saving';
      const task = (async (): Promise<boolean> => {
        try {
          const res = await api.saveOutline(bookId, chapterId, md);
          const book = currentBook.value;
          if (book && book.info.id === bookId) {
            const ch = book.chapters.find((c) => c.id === chapterId);
            if (ch) {
              ch.outlineWordCount = res.wordCount;
              ch.hasOutline = res.hasOutline;
              ch.updatedAt = res.savedAt;
            }
            book.info.lastEditedAt = res.savedAt;
            book.info.updatedAt = res.savedAt;
            book.info.savedAt = res.savedAt;
            if (currentChapterId.value === chapterId) {
              outlineWordCount.value = res.wordCount;
              lastOutlineSavedAt.value = res.savedAt;
              outlineSaveState.value = pendingOutline.value === null ? 'saved' : 'dirty';
            }
          }
          return true;
        } catch (err) {
          if (pendingOutline.value === null) pendingOutline.value = md;
          outlineSaveState.value = 'error';
          toast.error(`章纲保存失败：${err instanceof Error ? err.message : String(err)}`);
          return false;
        }
      })();
      outlineSavingPromise = task;
      const ok = await task;
      outlineSavingPromise = null;
      if (!ok) return false;
    }
    if (currentBook.value && currentChapterId.value && pendingOutline.value === null && outlineSaveState.value !== 'error') {
      outlineSaveState.value = 'saved';
    }
    return true;
  }

  function queueVolumeOutlineSave(markdown: string) {
    if (!volumeOutlineVolumeId.value || !currentBook.value) return;
    const wc = markdown.trim() ? countWords(markdown) : 0;
    volumeOutlineContent.value = markdown;
    pendingVolumeOutline.value = markdown;
    volumeOutlineWordCount.value = wc;
    // 性能：卷纲输入期间不写卷索引，落盘成功后由 flushVolumeOutlineSave 统一回填
    volumeOutlineSaveState.value = 'dirty';
    clearVolumeOutlineSaveTimer();
    volumeOutlineSaveTimer = window.setTimeout(() => {
      void flushVolumeOutlineSave();
    }, AUTOSAVE_DELAY);
  }

  async function flushVolumeOutlineSave(): Promise<boolean> {
    clearVolumeOutlineSaveTimer();
    while (volumeOutlineSavingPromise) {
      const ok = await volumeOutlineSavingPromise;
      if (!ok) return false;
      clearVolumeOutlineSaveTimer();
    }
    while (pendingVolumeOutline.value !== null && currentBook.value && volumeOutlineVolumeId.value) {
      const bookId = currentBook.value.info.id;
      const volumeId = volumeOutlineVolumeId.value;
      const md = pendingVolumeOutline.value;
      pendingVolumeOutline.value = null;
      volumeOutlineSaveState.value = 'saving';
      const task = (async (): Promise<boolean> => {
        try {
          const res = await api.saveVolumeOutline(bookId, volumeId, md);
          const book = currentBook.value;
          if (book && book.info.id === bookId) {
            updateVolumeInBook(volumeId, {
              outlineWordCount: res.wordCount,
              hasOutline: res.hasOutline,
              updatedAt: res.savedAt,
            });
            book.info.lastEditedAt = res.savedAt;
            book.info.updatedAt = res.savedAt;
            book.info.savedAt = res.savedAt;
            if (volumeOutlineVolumeId.value === volumeId) {
              volumeOutlineWordCount.value = res.wordCount;
              lastVolumeOutlineSavedAt.value = res.savedAt;
              volumeOutlineSaveState.value = pendingVolumeOutline.value === null ? 'saved' : 'dirty';
            }
          }
          return true;
        } catch (err) {
          if (pendingVolumeOutline.value === null) pendingVolumeOutline.value = md;
          volumeOutlineSaveState.value = 'error';
          toast.error(`卷纲保存失败：${err instanceof Error ? err.message : String(err)}`);
          return false;
        }
      })();
      volumeOutlineSavingPromise = task;
      const ok = await task;
      volumeOutlineSavingPromise = null;
      if (!ok) return false;
    }
    if (
      currentBook.value &&
      volumeOutlineVolumeId.value &&
      pendingVolumeOutline.value === null &&
      volumeOutlineSaveState.value !== 'error'
    ) {
      volumeOutlineSaveState.value = 'saved';
    }
    return true;
  }

  async function loadVolumeOutline(volumeId: string) {
    const bookId = currentBookId.value;
    if (!bookId) return;
    try {
      const res = await api.readVolumeOutline(bookId, volumeId);
      if (currentBookId.value !== bookId || volumeOutlineVolumeId.value !== volumeId) return;
      volumeOutlineContent.value = res.content;
      volumeOutlineRevision.value += 1;
      pendingVolumeOutline.value = null;
      volumeOutlineWordCount.value = res.wordCount;
      volumeOutlineSaveState.value = 'saved';
      lastVolumeOutlineSavedAt.value = res.updatedAt || new Date().toISOString();
      updateVolumeInBook(volumeId, { outlineWordCount: res.wordCount, hasOutline: res.hasOutline });
    } catch (err) {
      toast.error(`读取卷纲失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function openVolumeOutline(volumeId: string) {
    if (!currentBookId.value || !currentBook.value) return;
    if (!currentBook.value.volumes.some((v) => v.id === volumeId)) return;
    if (editorMode.value === 'volume-outline' && volumeOutlineVolumeId.value === volumeId) return;
    const ok = await flushSave();
    if (!ok) return;
    editorMode.value = 'volume-outline';
    volumeOutlineVolumeId.value = volumeId;
    await loadVolumeOutline(volumeId);
  }

  async function flushSave(): Promise<boolean> {
    // 正文编辑器启用 80ms 序列化节流；任何落盘/切章/关窗前先把未提交的 ProseMirror 文档同步冲刷进待保存队列
    editorBridge.flushPendingEdit();
    clearSaveTimer();
    while (savingPromise) {
      const ok = await savingPromise;
      if (!ok) return false;
      clearSaveTimer();
    }
    while (pendingMarkdown.value !== null && currentBook.value && currentChapterId.value) {
      const bookId = currentBook.value.info.id;
      const chapterId = currentChapterId.value;
      const md = pendingMarkdown.value;
      const wc = pendingWordCount ?? countWords(md);
      pendingMarkdown.value = null;
      pendingWordCount = null;
      saveState.value = 'saving';
      const task = (async (): Promise<boolean> => {
        try {
          const res = await api.saveChapter(bookId, chapterId, md, wc);
          const book = currentBook.value;
          if (book && book.info.id === bookId) {
            const ch = book.chapters.find((c) => c.id === chapterId);
            const prevWords = ch ? ch.wordCount || 0 : 0;
            if (ch) {
              ch.wordCount = res.wordCount;
              ch.updatedAt = res.savedAt;
            }
            if (res.wordCount > prevWords) addDailyWords(res.wordCount - prevWords);
            book.info.lastEditedAt = res.savedAt;
            book.info.updatedAt = res.savedAt;
            book.info.savedAt = res.savedAt;
            if (currentChapterId.value === chapterId) {
              currentWordCount.value = res.wordCount;
              lastSavedAt.value = res.savedAt;
              saveState.value = pendingMarkdown.value === null ? 'saved' : 'dirty';
            }
          }
          return true;
        } catch (err) {
          if (pendingMarkdown.value === null) {
            pendingMarkdown.value = md;
            pendingWordCount = wc;
          }
          saveState.value = 'error';
          toast.error(`自动保存失败：${err instanceof Error ? err.message : String(err)}`);
          return false;
        }
      })();
      savingPromise = task;
      const ok = await task;
      savingPromise = null;
      if (!ok) return false;
    }
    if (currentBook.value && currentChapterId.value && pendingMarkdown.value === null && saveState.value !== 'error') {
      saveState.value = 'saved';
    }
    const outlineOk = await flushOutlineSave();
    if (!outlineOk) return false;
    const volumeOutlineOk = await flushVolumeOutlineSave();
    if (!volumeOutlineOk) return false;
    return true;
  }

  async function saveNow() {
    const ok = await flushSave();
    if (ok) toast.success('已保存到本地 Markdown 文件');
  }

  function markExternalContent(content: string, state: BookState) {
    currentBook.value = state;
    if (currentChapterId.value && !state.chapters.some((c) => c.id === currentChapterId.value)) {
      currentChapterId.value = state.chapters[0]?.id || null;
    }
    chapterContent.value = content;
    pendingMarkdown.value = null;
    pendingWordCount = null;
    contentRevision.value += 1;
    currentWordCount.value = countWords(content);
    if (currentChapterId.value) {
      updateChapterInBook(currentChapterId.value, { wordCount: currentWordCount.value, updatedAt: new Date().toISOString() });
    }
    saveState.value = 'saved';
    lastSavedAt.value = new Date().toISOString();
  }

  async function reloadCurrentChapter() {
    const ok = await flushSave();
    if (!ok) return;
    await loadCurrentChapter();
  }

  async function setEditorMode(mode: EditorMode) {
    if (editorMode.value === mode) return;
    const ok = await flushSave();
    if (!ok) return;
    if (mode === 'volume-outline') {
      const targetId = currentVolume.value?.id || currentBook.value?.volumes[0]?.id || null;
      if (!targetId) {
        toast.info('这本书还没有卷，先新建一卷再写卷纲。');
        return;
      }
      editorMode.value = 'volume-outline';
      volumeOutlineVolumeId.value = targetId;
      await loadVolumeOutline(targetId);
      return;
    }
    if (editorMode.value === 'volume-outline') resetVolumeOutlineState(true);
    editorMode.value = mode;
  }

  async function toggleEditorMode() {
    await setEditorMode(editorMode.value === 'preview' ? 'source' : 'preview');
  }

  async function setFocusMode(flag: boolean) {
    if (focusMode.value === flag) return;
    focusMode.value = flag;
    try {
      await api.setFullscreen(flag);
    } catch (_) {
      // ignore; 页面内隐藏 chrome 仍然生效
    }
  }

  async function toggleFocusMode() {
    await setFocusMode(!focusMode.value);
  }

  async function refreshCards() {
    if (!currentBookId.value) return;
    const [cardList, typeList] = await Promise.all([
      api.listCards(currentBookId.value),
      api.listCardTypes(currentBookId.value),
    ]);
    cards.value = cardList;
    cardTypes.value = typeList;
  }

  async function refreshCardTypes() {
    if (!currentBookId.value) return;
    cardTypes.value = await api.listCardTypes(currentBookId.value);
  }

  async function refreshInspirations() {
    if (!currentBookId.value) return;
    inspirations.value = await api.listInspirations(currentBookId.value);
  }

  async function addChapter(volumeId: string) {
    if (!currentBookId.value) return null;
    const ok = await flushSave();
    if (!ok) return null;
    const res = await api.createChapter(currentBookId.value, volumeId);
    currentBook.value = res.state;
    if (editorMode.value === 'volume-outline') {
      editorMode.value = 'preview';
      resetVolumeOutlineState(true);
    }
    currentChapterId.value = res.chapterId;
    await loadCurrentChapter();
    return res.chapterId;
  }

  async function addVolume() {
    if (!currentBookId.value) return null;
    const ok = await flushSave();
    if (!ok) return null;
    const res = await api.createVolume(currentBookId.value);
    currentBook.value = res.state;
    if (editorMode.value === 'volume-outline') {
      editorMode.value = 'preview';
      resetVolumeOutlineState(true);
    }
    currentChapterId.value = res.chapterId;
    await loadCurrentChapter();
    return { volumeId: res.volumeId, chapterId: res.chapterId };
  }

  async function updateBookMetaRemote(patch: { title?: string; status?: BookStatus; tags?: string[]; archived?: boolean }) {
    if (!currentBookId.value) return;
    const state = await api.updateBook(currentBookId.value, patch);
    currentBook.value = state;
    await refreshBooks();
  }

  function markAllSavedState() {
    saveState.value = 'saved';
  }

  return {
    booting,
    bootError,
    bootstrapped,
    version,
    books,
    settings,
    paths,
    view,
    currentBook,
    currentBookId,
    currentChapterId,
    currentChapter,
    currentVolume,
    volumeOutlineVolumeId,
    volumeOutlineVolume,
    volumeOutlineContent,
    volumeOutlineRevision,
    volumeOutlineWordCount,
    volumeOutlineSaveState,
    lastVolumeOutlineSavedAt,
    pendingVolumeOutline,
    chapterContent,
    contentRevision,
    editorMode,
    focusMode,
    leftOpen,
    rightOpen,
    rightTab,
    saveState,
    lastSavedAt,
    pendingMarkdown,
    currentWordCount,
    todayWords,
    dailyGoal,
    currentVolumeWords,
    bookWords,
    outlineContent,
    outlineRevision,
    outlineWordCount,
    outlineSaveState,
    lastOutlineSavedAt,
    pendingOutline,
    cards,
    cardTypes,
    inspirations,
    auxLoading,
    auxLoadError,
    loadAuxData,
    ensureAuxLoaded,
    bootstrap,
    refreshAll,
    refreshBooks,
    updateSettings,
    setShelfView,
    closeBook,
    clearCurrentBook,
    selectChapter,
    openBookById,
    applyBookState,
    applyBookStateEnsureChapter,
    queueSave,
    queueOutlineSave,
    queueVolumeOutlineSave,
    flushSave,
    flushOutlineSave,
    flushVolumeOutlineSave,
    loadVolumeOutline,
    openVolumeOutline,
    saveNow,
    markExternalContent,
    reloadCurrentChapter,
    loadCurrentChapter,
    setEditorMode,
    toggleEditorMode,
    setFocusMode,
    toggleFocusMode,
    refreshCards,
    refreshCardTypes,
    refreshInspirations,
    addChapter,
    addVolume,
    updateBookMetaRemote,
    markAllSavedState,
  };
});