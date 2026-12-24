/**
 * 渲染进程 API 契约：所有主进程能力都通过 window.wenhuo.invoke 调用
 * 服务需求：REQ-058、REQ-064、REQ-065、REQ-066、REQ-067、REQ-068、REQ-069、REQ-072、REQ-074、REQ-075；对应功能：FEAT-045、FEAT-051、FEAT-052、FEAT-053、FEAT-054、FEAT-055、FEAT-056、FEAT-059、FEAT-061、FEAT-062；依据：ADR-0002（前后端边界）、ADR-0007、ADR-0008、ADR-0009、ADR-0010、ADR-0011、ADR-0012、ADR-0015、ADR-0019、ADR-0021、20_技术架构
 */

export type BookStatus = 'serializing' | 'paused' | 'completed';
export type ThemeName = 'ember' | 'parchment' | 'ink' | 'mist';
export type EditorMode = 'preview' | 'source' | 'outline' | 'volume-outline';
export type TemplateId = 'long' | 'short';
export type ShortcutMap = Record<string, string>;

export interface AutoBackupSettings {
  enabled: boolean;
  intervalMinutes: number;
  retention: number;
}

export interface AppSettings {
  theme: ThemeName;
  fontFamily: string;
  fontFamilyPreset: 'serif' | 'sans' | 'kai' | 'custom';
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  pageMargin: number;
  editorWidth: number;
  defaultSaveDir: string;
  shelfView: 'card' | 'list';
  lastOpenedBookId: string;
  shortcuts: ShortcutMap;
  autoBackup: AutoBackupSettings;
  /** 每日写作字数目标；0 表示只显示今日字数、不显示目标进度 */
  dailyGoal: number;
}

export interface BookInfo {
  id: string;
  title: string;
  status: BookStatus;
  tags: string[];
  template: TemplateId;
  archived: boolean;
  coverFile: string | null;
  coverDataUrl: string | null;
  createdAt: string;
  updatedAt: string;
  lastEditedAt: string;
  totalWords: number;
  chapterCount: number;
  volumeCount: number;
  savedAt: string;
}

export interface BookSummary extends BookInfo {
  folderPath: string;
  /** 书稿元数据损坏、无法打开时的占位卡片标记；仍可在书架右键删除 */
  broken?: boolean;
  brokenReason?: string;
}

export interface Volume {
  id: string;
  title: string;
  folderName?: string;
  position: number;
  outlineWordCount?: number;
  hasOutline?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Chapter {
  id: string;
  volumeId: string;
  title: string;
  position: number;
  contentPath?: string;
  wordCount: number;
  outlineWordCount?: number;
  hasOutline?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TrashChapter {
  id: string;
  volumeId: string;
  volumeTitle: string;
  title: string;
  position: number;
  wordCount: number;
  deletedAt: string;
}

export interface TrashVolume {
  id: string;
  title: string;
  position: number;
  outlineWordCount?: number;
  hasOutline?: boolean;
  deletedAt: string;
  chapters: Array<{ id: string; title: string; position: number; wordCount: number; deletedAt: string }>;
}

export interface TrashData {
  volumes: TrashVolume[];
  chapters: TrashChapter[];
}

export interface BookState {
  info: BookInfo;
  volumes: Volume[];
  chapters: Chapter[];
  trash: TrashData;
}

export interface ChapterContent {
  id: string;
  volumeId: string;
  title: string;
  content: string;
  wordCount: number;
}

export interface ChapterOutline {
  id: string;
  content: string;
  wordCount: number;
  hasOutline: boolean;
  updatedAt: string;
}

export interface VolumeOutline {
  id: string;
  content: string;
  wordCount: number;
  hasOutline: boolean;
  updatedAt: string;
}

export interface Snapshot {
  id: string;
  chapterId: string;
  wordCount: number;
  reason: string;
  createdAt: string;
}

export interface SnapshotDetail extends Snapshot {
  content: string;
}

export interface SearchMatch {
  chapterId: string;
  volumeId: string;
  volumeLabel: string;
  chapterLabel: string;
  lineNumber: number;
  before: string;
  matched: string;
  after: string;
  matchStart: number;
  matchEnd: number;
  lineText: string;
}

export interface SearchResult {
  total: number;
  matches: SearchMatch[];
  truncated: boolean;
}

export interface ReplaceResult {
  replaced: number;
  changedChapters: number;
  state: BookState;
}

export interface SettingCardField {
  key: string;
  value: string;
}

export interface SettingCard {
  id: string;
  kind: string;
  title: string;
  fields: SettingCardField[];
  order?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CardType {
  name: string;
  fields: string[];
  order: number;
}

export interface ParsedCardDraft {
  kind: string;
  title: string;
  order: number | null;
  fields: SettingCardField[];
}

export interface CardTemplateParseResult {
  cards: ParsedCardDraft[];
  errors: string[];
  warnings: string[];
}

export interface Inspiration {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookAuxData {
  cards: SettingCard[];
  cardTypes: CardType[];
  inspirations: Inspiration[];
}

export interface WritingDailyRecord {
  date: string;
  /** 当日书稿正文净增减字数：新增为正，删除为负 */
  words: number;
  /** 当日实际输入写作时长（秒） */
  seconds: number;
}

export interface WritingBookStat {
  id: string;
  title: string;
  archived: boolean;
  totalWords: number;
}

export interface WritingStats {
  today: string;
  todayWords: number;
  todaySeconds: number;
  totalWords: number;
  daily: WritingDailyRecord[];
  books: WritingBookStat[];
  reconcileError?: string;
}

export interface BootstrapData {
  settings: AppSettings;
  books: BookSummary[];
  stats: WritingStats | null;
  paths: { userDataDir: string; defaultBooksDir: string };
  version: string;
  platform: string;
}

export interface PickedImage {
  path: string;
  dataUrl: string;
  name: string;
}

export interface ImportedFilesResult {
  state: BookState;
  createdChapterIds: string[];
  skipped: string[];
  volumeId: string;
}

export interface DataExportResult {
  path: string;
  bookCount: number;
  skippedCount: number;
  totalBytes: number;
}

export interface DataImportResult {
  sourceType: 'zip' | 'folder';
  booksImported: number;
  booksSkipped: number;
  importedBooks: { id: string; title: string }[];
  skippedBooks: { title: string; reason: string }[];
  settingsRestored: boolean;
  targetDir: string;
}

export interface AiTemplateExportResult {
  path: string;
  fileCount: number;
  totalBytes: number;
}

export interface AiTemplateImportResult {
  bookId: string;
  title: string;
  folderPath: string;
  volumeCount: number;
  chapterCount: number;
  cardCount: number;
  inspirationCount: number;
  warnings: string[];
  skippedFiles: string[];
}

function cleanError(error: unknown): Error {
  let message = error instanceof Error ? error.message : String(error ?? '未知错误');
  message = message.replace(/^Error invoking remote method '[^']+':\s*/i, '');
  message = message.replace(/^Error:\s*/i, '');
  return new Error(message);
}

async function call<T>(channel: string, payload?: unknown): Promise<T> {
  if (!window.wenhuo || typeof window.wenhuo.invoke !== 'function') {
    throw new Error('文火桌面桥接未就绪，请通过 Electron 客户端启动应用');
  }
  try {
    return await window.wenhuo.invoke<T>(channel, payload);
  } catch (error) {
    throw cleanError(error);
  }
}

export const api = {
  bootstrap: () => call<BootstrapData>('app:bootstrap'),
  updateSettings: (partial: Partial<AppSettings>) => call<AppSettings>('settings:update', partial),

  getWritingStats: () => call<WritingStats>('stats:get'),
  addWritingSeconds: (seconds: number) =>
    call<{ date: string; todaySeconds: number }>('stats:addSeconds', { seconds }),
  seedLegacyWritingWords: (words: number) => call<WritingStats>('stats:seedLegacyWords', { words }),
  addWritingSecondsSync: (seconds: number) => window.wenhuo?.addWritingSecondsSync?.(seconds) ?? null,

  listBooks: () => call<BookSummary[]>('books:list'),
  createBook: (options: { title?: string; template?: TemplateId; parentDir?: string; coverSourcePath?: string | null }) =>
    call<BookState>('books:create', options),
  openBook: (bookId: string) => call<BookState>('books:open', { bookId }),
  getBookState: (bookId: string) => call<BookState>('books:getState', { bookId }),
  updateBook: (bookId: string, patch: { title?: string; status?: BookStatus; tags?: string[]; archived?: boolean }) =>
    call<BookState>('books:update', { bookId, patch }),
  pickImage: () => call<PickedImage | null>('books:pickImage'),
  chooseCover: (bookId: string) => call<BookState | null>('books:chooseCover', { bookId }),
  setArchived: (bookId: string, archived: boolean) => call<BookState>('books:setArchived', { bookId, archived }),
  deleteBook: (bookId: string) =>
    call<{ deleted: boolean; missing?: boolean; incomplete?: boolean; orphan?: boolean; permanent?: boolean }>('books:delete', {
      bookId,
    }),
  importBook: () => call<BookState | null>('books:import'),
  pickDirectory: (defaultPath?: string) => call<string | null>('books:pickDirectory', { defaultPath }),
  backupBook: (bookId: string) => call<{ path: string; title: string } | null>('books:backup', { bookId }),
  exportAllData: () => call<DataExportResult | null>('data:exportAll'),
  importAllData: (mode: 'zip' | 'folder') => call<DataImportResult | null>('data:importAll', { mode }),
  getAiTemplatePrompt: () => call<string>('aiTemplate:prompt'),
  exportAiTemplate: () => call<AiTemplateExportResult | null>('aiTemplate:export'),
  importAiTemplateFile: () => call<AiTemplateImportResult | null>('aiTemplate:importFile'),
  importAiTemplateFolder: () => call<AiTemplateImportResult | null>('aiTemplate:importFolder'),
  importAiTemplatePaste: (text: string) => call<AiTemplateImportResult>('aiTemplate:importPaste', { text }),
  exportBook: (payload: {
    bookId: string;
    scope: 'book' | 'volume' | 'chapter';
    volumeId?: string | null;
    volumeIds?: string[];
    chapterIds?: string[];
    format: 'md' | 'txt' | 'epub' | 'html' | 'docx' | 'json';
    content?: 'book' | 'outline' | 'settings' | 'all';
    typeNames?: string[];
  }) => call<{ path: string } | null>('books:export', payload),
  searchBook: (bookId: string, query: string, options: { isRegex: boolean; caseSensitive: boolean }) =>
    call<SearchResult>('books:search', { bookId, query, options }),
  replaceBook: (
    bookId: string,
    query: string,
    replacement: string,
    options: { isRegex: boolean; caseSensitive: boolean }
  ) => call<ReplaceResult>('books:replace', { bookId, query, replacement, options }),

  createVolume: (bookId: string) =>
    call<{ state: BookState; volumeId: string; chapterId: string }>('volumes:create', { bookId }),
  updateVolume: (bookId: string, volumeId: string, patch: { title?: string }) =>
    call<BookState>('volumes:update', { bookId, volumeId, patch }),
  moveVolume: (bookId: string, volumeId: string, targetIndex: number) =>
    call<BookState>('volumes:move', { bookId, volumeId, targetIndex }),
  duplicateVolume: (bookId: string, volumeId: string) =>
    call<{ state: BookState; volumeId: string; chapterId: string }>('volumes:duplicate', { bookId, volumeId }),
  deleteVolume: (bookId: string, volumeId: string) => call<BookState>('volumes:delete', { bookId, volumeId }),
  restoreVolume: (bookId: string, volumeId: string) =>
    call<{ state: BookState; volumeId: string }>('volumes:restore', { bookId, volumeId }),
  purgeVolume: (bookId: string, volumeId: string) => call<BookState>('volumes:purge', { bookId, volumeId }),
  readVolumeOutline: (bookId: string, volumeId: string) =>
    call<VolumeOutline>('volumes:readOutline', { bookId, volumeId }),
  saveVolumeOutline: (bookId: string, volumeId: string, markdown: string) =>
    call<{ savedAt: string; wordCount: number; hasOutline: boolean }>('volumes:saveOutline', {
      bookId,
      volumeId,
      markdown,
    }),

  createChapter: (bookId: string, volumeId: string) =>
    call<{ state: BookState; chapterId: string; volumeId: string }>('chapters:create', { bookId, volumeId }),
  updateChapter: (bookId: string, chapterId: string, patch: { title?: string }) =>
    call<BookState>('chapters:update', { bookId, chapterId, patch }),
  moveChapter: (bookId: string, chapterId: string, targetVolumeId: string, targetIndex: number) =>
    call<BookState>('chapters:move', { bookId, chapterId, targetVolumeId, targetIndex }),
  duplicateChapter: (bookId: string, chapterId: string) =>
    call<{ state: BookState; chapterId: string }>('chapters:duplicate', { bookId, chapterId }),
  deleteChapter: (bookId: string, chapterId: string) => call<BookState>('chapters:delete', { bookId, chapterId }),
  restoreChapter: (bookId: string, chapterId: string) =>
    call<{ state: BookState; chapterId: string }>('chapters:restore', { bookId, chapterId }),
  purgeChapter: (bookId: string, chapterId: string) => call<BookState>('chapters:purge', { bookId, chapterId }),
  readChapter: (bookId: string, chapterId: string) => call<ChapterContent>('chapters:read', { bookId, chapterId }),
  readOutline: (bookId: string, chapterId: string) => call<ChapterOutline>('chapters:readOutline', { bookId, chapterId }),
  saveOutline: (bookId: string, chapterId: string, markdown: string) =>
    call<{ savedAt: string; wordCount: number; hasOutline: boolean }>('chapters:saveOutline', {
      bookId,
      chapterId,
      markdown,
    }),
  saveChapter: (bookId: string, chapterId: string, markdown: string, wordCount: number) =>
    call<{ savedAt: string; wordCount: number; snapshotCreated: boolean }>('chapters:save', {
      bookId,
      chapterId,
      markdown,
      wordCount,
    }),

  listSnapshots: (bookId: string, chapterId: string) =>
    call<Snapshot[]>('snapshots:list', { bookId, chapterId }),
  createSnapshot: (bookId: string, chapterId: string, markdown: string, reason = 'manual') =>
    call<Snapshot | null>('snapshots:create', { bookId, chapterId, markdown, reason }),
  readSnapshot: (bookId: string, snapshotId: string) => call<SnapshotDetail>('snapshots:read', { bookId, snapshotId }),
  restoreSnapshot: (bookId: string, snapshotId: string) =>
    call<{ content: string; wordCount: number; state: BookState; chapterId: string }>('snapshots:restore', {
      bookId,
      snapshotId,
    }),
  deleteSnapshot: (bookId: string, snapshotId: string) =>
    call<boolean>('snapshots:delete', { bookId, snapshotId }),

  loadBookAux: (bookId: string) => call<BookAuxData>('books:aux', { bookId }),
  listCards: (bookId: string) => call<SettingCard[]>('cards:list', { bookId }),
  saveCard: (bookId: string, card: Partial<SettingCard>) =>
    call<SettingCard[]>('cards:save', { bookId, card: JSON.parse(JSON.stringify(card)) }),
  saveCards: (bookId: string, cards: Partial<SettingCard>[]) =>
    call<SettingCard[]>('cards:saveBatch', { bookId, cards: JSON.parse(JSON.stringify(cards)) }),
  deleteCard: (bookId: string, cardId: string) => call<SettingCard[]>('cards:delete', { bookId, cardId }),
  listCardTypes: (bookId: string) => call<CardType[]>('cards:listTypes', { bookId }),
  saveCardTypes: (bookId: string, types: CardType[]) =>
    call<CardType[]>('cards:saveTypes', { bookId, types: JSON.parse(JSON.stringify(types)) }),
  parseCardTemplate: (bookId: string, text: string, fallbackKind?: string) =>
    call<CardTemplateParseResult>('cards:parseTemplate', { bookId, text, fallbackKind }),
  listInspirations: (bookId: string) => call<Inspiration[]>('inspirations:list', { bookId }),
  saveInspiration: (bookId: string, item: Partial<Inspiration>) => call<Inspiration[]>('inspirations:save', { bookId, item }),
  deleteInspiration: (bookId: string, itemId: string) => call<Inspiration[]>('inspirations:delete', { bookId, itemId }),

  importDroppedFiles: (bookId: string, volumeId: string | null, files: Array<{ name: string; bytes: ArrayBuffer }>) =>
    call<ImportedFilesResult>('files:importDropped', { bookId, volumeId, files }),
  setFullscreen: (flag: boolean) => call<boolean>('window:setFullscreen', { flag }),
  saveChapterSync: (payload: { bookId: string; chapterId: string; markdown: string; wordCount: number }) =>
    window.wenhuo.saveChapterSync(payload),
  saveOutlineSync: (payload: { bookId: string; chapterId: string; markdown: string }) =>
    window.wenhuo.saveOutlineSync(payload),
  saveVolumeOutlineSync: (payload: { bookId: string; volumeId: string; markdown: string }) =>
    window.wenhuo.saveVolumeOutlineSync(payload),
  writeClipboardText: (text: string) => call<boolean>('clipboard:writeText', { text }),
  readClipboardText: () => call<string>('clipboard:readText'),
};