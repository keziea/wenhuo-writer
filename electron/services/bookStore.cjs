/**
 * 单本书稿存储：局部 sqlite 元数据 + 书稿目录内的 Markdown 正文
 * 铁律：正文只写入 01_正文/卷/章.md；本文件绝不把正文写入数据库。
 * 服务需求：REQ-015、REQ-016、REQ-019 → REQ-025、REQ-030、REQ-034、REQ-035、REQ-045、REQ-055、REQ-064、REQ-066、REQ-072、REQ-074；对应功能：FEAT-008、FEAT-009、FEAT-011 → FEAT-013、FEAT-024、FEAT-026、FEAT-027、FEAT-036、FEAT-044、FEAT-051、FEAT-053、FEAT-059、FEAT-061；依据：ADR-0001、ADR-0004、ADR-0005、ADR-0006、ADR-0007、ADR-0009、ADR-0015、ADR-0019
 */
'use strict';

const fs = require('fs');
const path = require('path');
const {
  BOOK_SCHEMA_VERSION,
  nowIso,
  createId,
  queryAll,
  queryOne,
  run,
  readSchemaVersion,
  runMigrations,
  loadDatabaseFile,
  createEmptyDatabase,
  persistDatabase,
  atomicWriteFile,
} = require('./db.cjs');
const { countWords, normalizeTags } = require('./text.cjs');

const AUTO_SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;
const MAX_SNAPSHOTS_PER_CHAPTER = 60;
const STATUSES = new Set(['serializing', 'paused', 'completed']);
const COVER_TYPES = new Map([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.bmp', 'image/bmp'],
]);

function pad(num, len) {
  return String(num).padStart(len, '0');
}

function toPosix(rel) {
  return rel.split(path.sep).join('/');
}

function safeUnlink(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {
    // 删除失败不阻塞主流程，后续打开时仍可人工处理
  }
}

function parseTags(json) {
  try {
    const parsed = JSON.parse(json || '[]');
    return normalizeTags(parsed);
  } catch (_) {
    return [];
  }
}

function timeMs(iso) {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) ? t : 0;
}

class BookStore {
  constructor(folderPath, db) {
    this.folderPath = folderPath;
    this.db = db;
    this.dbFile = path.join(folderPath, '.meta', 'book.sqlite');
    this._coverCache = null;
  }

  static structureDirs() {
    return [
      '01_正文',
      '02_设定资料',
      '03_灵感碎片池',
      '04_导出备份',
      '05_章纲',
      path.join('04_导出备份', '版本快照'),
      path.join('04_导出备份', '自动备份'),
      path.join('04_导出备份', '导出'),
      path.join('04_导出备份', '数据库迁移备份'),
      '.meta',
    ];
  }

  static async create({ folderPath, bookId, title, template, coverSourcePath }) {
    const id = bookId || createId('b');
    const tpl = template === 'short' ? 'short' : 'long';
    fs.mkdirSync(folderPath, { recursive: true });
    for (const dir of BookStore.structureDirs()) {
      fs.mkdirSync(path.join(folderPath, dir), { recursive: true });
    }
    const db = await createEmptyDatabase('book');
    const now = nowIso();
    let coverFile = null;
    if (coverSourcePath) {
      const ext = path.extname(coverSourcePath).toLowerCase();
      if (!COVER_TYPES.has(ext)) throw new Error('仅支持 PNG / JPG / WEBP / GIF / BMP 封面图片');
      const name = `cover${ext}`;
      fs.copyFileSync(coverSourcePath, path.join(folderPath, '.meta', name));
      coverFile = name;
    }
    run(
      db,
      'INSERT INTO book_info (id, title, status, tags_json, template, archived, cover_file, created_at, updated_at, last_edited_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
      [id, String(title || '').trim(), 'serializing', '[]', tpl, coverFile, now, now, now]
    );

    const store = new BookStore(folderPath, db);
    const volumeCount = tpl === 'short' ? 1 : 3;
    for (let i = 0; i < volumeCount; i += 1) {
      store._insertVolumeWithChapter(i, '');
    }
    store._persist();
    return store;
  }

  /**
   * 从已校验的 AI 书稿模板工程一次性建立书稿：卷/章结构与顺序取自 manifest，
   * 正文写 01_正文/...、章纲写 05_章纲/...、卷纲写 05_章纲/.../_卷纲.md，元数据只存 sqlite。
   * 服务需求：REQ-069；对应功能：FEAT-056；依据：ADR-0012
   */
  static async createFromProject({ folderPath, bookId, title, status, tags, volumes }) {
    const id = bookId || createId('b');
    const statusValue = STATUSES.has(status) ? status : 'serializing';
    fs.mkdirSync(folderPath, { recursive: true });
    for (const dir of BookStore.structureDirs()) {
      fs.mkdirSync(path.join(folderPath, dir), { recursive: true });
    }
    const db = await createEmptyDatabase('book');
    const now = nowIso();
    run(
      db,
      'INSERT INTO book_info (id, title, status, tags_json, template, archived, cover_file, created_at, updated_at, last_edited_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)',
      [id, String(title || '').trim().slice(0, 120), statusValue, JSON.stringify(normalizeTags(tags)), 'long', null, now, now, now]
    );
    const store = new BookStore(folderPath, db);
    const list = Array.isArray(volumes) ? volumes : [];
    list.forEach((volume, vi) => {
      const volumeId = createId('v');
      const folderName = String(volume.folderName || '').trim();
      run(
        db,
        'INSERT INTO volumes (id, title, folder_name, position, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
        [volumeId, String(volume.title || '').trim().slice(0, 120), folderName, vi, now, now]
      );
      store._ensureVolumeOutlineRow(volumeId, 0, now);
      const volumeOutline = String(volume.outlineContent || '').replace(/\r\n?/g, '\n');
      if (volumeOutline.trim()) {
        atomicWriteFile(store._abs(store._volumeOutlineRelFor(folderName)), volumeOutline);
        store._ensureVolumeOutlineRow(volumeId, countWords(volumeOutline), now);
      }
      const chapters = Array.isArray(volume.chapters) ? volume.chapters : [];
      chapters.forEach((chapter, ci) => {
        const chapterId = createId('c');
        const contentPath = String(chapter.contentPath || '').replace(/\\/g, '/');
        const content = String(chapter.content || '').replace(/\r\n?/g, '\n');
        const words = content.trim() ? countWords(content) : 0;
        atomicWriteFile(store._abs(contentPath), content);
        run(
          db,
          'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)',
          [chapterId, volumeId, String(chapter.title || '').trim().slice(0, 150), ci, contentPath, words, now, now]
        );
        store._ensureOutlineRow(chapterId, 0, now);
        const outline = String(chapter.outlineContent || '').replace(/\r\n?/g, '\n');
        if (outline.trim()) {
          atomicWriteFile(store._abs(store._outlineRelFor(contentPath)), outline);
          store._ensureOutlineRow(chapterId, countWords(outline), now);
        }
      });
    });
    store._persist();
    return store;
  }

  static async open(folderPath) {
    const dbFile = path.join(folderPath, '.meta', 'book.sqlite');
    if (!fs.existsSync(folderPath)) throw new Error('书稿文件夹不存在');
    if (!fs.existsSync(dbFile)) {
      const err = new Error('书稿文件夹缺少 .meta/book.sqlite，无法作为书稿打开');
      err.code = 'BOOK_DB_MISSING';
      throw err;
    }
    let db;
    try {
      db = await loadDatabaseFile(dbFile);
    } catch (err) {
      const wrapped = new Error(`书稿元数据损坏，无法读取：${err.message}`);
      wrapped.code = 'BOOK_DB_BROKEN';
      throw wrapped;
    }
    const version = readSchemaVersion(db);
    if (version > BOOK_SCHEMA_VERSION) {
      const err = new Error(`该书稿由更高版本软件创建（数据库版本 ${version}），请升级软件后再打开。`);
      err.code = 'SCHEMA_TOO_NEW';
      throw err;
    }
    runMigrations(db, 'book', {
      beforeUpgrade: (fromVersion) => {
        const backupDir = path.join(folderPath, '04_导出备份', '数据库迁移备份');
        fs.mkdirSync(backupDir, { recursive: true });
        const backupName = `book-v${fromVersion}-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`;
        fs.copyFileSync(dbFile, path.join(backupDir, backupName));
      },
    });
    const store = new BookStore(folderPath, db);
    for (const dir of BookStore.structureDirs()) {
      fs.mkdirSync(path.join(folderPath, dir), { recursive: true });
    }
    if (version !== BOOK_SCHEMA_VERSION) store._persist();
    if (!store._infoRow()) {
      db.close();
      const err = new Error('书稿元数据缺少 book_info 记录');
      err.code = 'BOOK_INFO_MISSING';
      throw err;
    }
    return store;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    try {
      this.db.close();
    } catch (_) {
      // ignore
    }
  }

  _persist() {
    persistDatabase(this.db, this.dbFile);
  }

  _abs(relPosix) {
    return path.join(this.folderPath, ...String(relPosix).split('/'));
  }

  _outlineRelFor(contentPath) {
    const p = String(contentPath || '').replace(/\\/g, '/');
    const prefix = '01_正文/';
    if (!p.startsWith(prefix)) throw new Error('章节路径不在正文目录内');
    return `05_章纲/${p.slice(prefix.length)}`;
  }

  _ensureOutlineRow(chapterId, wordCount = 0, updatedAt = nowIso()) {
    run(
      this.db,
      'INSERT INTO chapter_outlines (chapter_id, word_count, updated_at) VALUES (?, ?, ?) ' +
        'ON CONFLICT(chapter_id) DO UPDATE SET word_count = excluded.word_count, updated_at = excluded.updated_at',
      [chapterId, wordCount, updatedAt]
    );
  }

  _volumeOutlineRelFor(folderName) {
    const folder = String(folderName || '').replace(/\\/g, '/');
    if (!folder || folder.includes('/') || folder.includes('..')) throw new Error('卷目录名不合法');
    return `05_章纲/${folder}/_卷纲.md`;
  }

  _ensureVolumeOutlineRow(volumeId, wordCount = 0, updatedAt = nowIso()) {
    run(
      this.db,
      'INSERT INTO volume_outlines (volume_id, word_count, updated_at) VALUES (?, ?, ?) ' +
        'ON CONFLICT(volume_id) DO UPDATE SET word_count = excluded.word_count, updated_at = excluded.updated_at',
      [volumeId, wordCount, updatedAt]
    );
  }

  _infoRow() {
    return queryOne(this.db, 'SELECT * FROM book_info LIMIT 1');
  }

  /** 轻量读取书稿内部真实编号（只查一列，避免为了校验编号而构造整份状态与封面 base64） */
  getInfoId() {
    const row = queryOne(this.db, 'SELECT id FROM book_info LIMIT 1');
    return row && typeof row.id === 'string' ? row.id.trim() : '';
  }

  _bumpUpdated() {
    const now = nowIso();
    run(this.db, 'UPDATE book_info SET updated_at = ?', [now]);
  }

  _bumpEdited() {
    const now = nowIso();
    run(this.db, 'UPDATE book_info SET updated_at = ?, last_edited_at = ?', [now, now]);
  }

  _coverDataUrl() {
    const row = this._infoRow();
    const file = row && row.cover_file ? path.join(this.folderPath, '.meta', row.cover_file) : '';
    if (!file) return null;
    let stat;
    try {
      stat = fs.statSync(file);
      if (!stat.isFile()) return null;
    } catch (_) {
      this._coverCache = null;
      return null;
    }
    const cache = this._coverCache;
    if (cache && cache.file === file && cache.mtimeMs === stat.mtimeMs && cache.size === stat.size) {
      return cache.dataUrl;
    }
    const ext = path.extname(file).toLowerCase();
    const mime = COVER_TYPES.get(ext) || 'image/png';
    try {
      const base64 = fs.readFileSync(file).toString('base64');
      const dataUrl = `data:${mime};base64,${base64}`;
      this._coverCache = { file, mtimeMs: stat.mtimeMs, size: stat.size, dataUrl };
      return dataUrl;
    } catch (_) {
      return null;
    }
  }

  _nextVolumeFolderName() {
    const base = path.join(this.folderPath, '01_正文');
    fs.mkdirSync(base, { recursive: true });
    const used = new Set(
      fs
        .readdirSync(base, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    );
    let n = 1;
    while (used.has(`第${pad(n, 2)}卷`)) n += 1;
    return `第${pad(n, 2)}卷`;
  }

  _allocChapterRelPath(folderName) {
    const folderAbs = path.join(this.folderPath, '01_正文', folderName);
    fs.mkdirSync(folderAbs, { recursive: true });
    let max = 0;
    for (const name of fs.readdirSync(folderAbs)) {
      const m = /^第(\d+)章\.md$/.exec(name);
      if (m) max = Math.max(max, Number(m[1]));
    }
    let next = max + 1;
    let fileName = `第${pad(next, 4)}章.md`;
    while (fs.existsSync(path.join(folderAbs, fileName))) {
      next += 1;
      fileName = `第${pad(next, 4)}章.md`;
    }
    return `01_正文/${folderName}/${fileName}`;
  }

  _insertVolumeWithChapter(position, title) {
    const now = nowIso();
    const volumeId = createId('v');
    const folderName = this._nextVolumeFolderName();
    run(
      this.db,
      'INSERT INTO volumes (id, title, folder_name, position, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
      [volumeId, title || '', folderName, position, now, now]
    );
    this._ensureVolumeOutlineRow(volumeId, 0, now);
    const chapterId = createId('c');
    const rel = this._allocChapterRelPath(folderName);
    atomicWriteFile(this._abs(rel), '');
    run(
      this.db,
      'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, 0, ?, 0, ?, ?, NULL)',
      [chapterId, volumeId, '', rel, now, now]
    );
    this._ensureOutlineRow(chapterId, 0, now);
    return { volumeId, chapterId };
  }

  _activeVolumes() {
    return queryAll(this.db, 'SELECT * FROM volumes WHERE deleted_at IS NULL ORDER BY position ASC, id ASC');
  }

  _activeChapters(volumeId) {
    if (volumeId) {
      return queryAll(
        this.db,
        'SELECT * FROM chapters WHERE volume_id = ? AND deleted_at IS NULL ORDER BY position ASC, id ASC',
        [volumeId]
      );
    }
    return queryAll(
      this.db,
      'SELECT c.* FROM chapters c JOIN volumes v ON v.id = c.volume_id WHERE c.deleted_at IS NULL AND v.deleted_at IS NULL ORDER BY v.position ASC, c.position ASC, c.id ASC'
    );
  }

  _reindexVolumes() {
    const rows = this._activeVolumes();
    rows.forEach((row, index) => run(this.db, 'UPDATE volumes SET position = ? WHERE id = ?', [index, row.id]));
  }

  _reindexChapters(volumeId) {
    const rows = this._activeChapters(volumeId);
    rows.forEach((row, index) => run(this.db, 'UPDATE chapters SET position = ? WHERE id = ?', [index, row.id]));
  }

  _getVolume(volumeId) {
    return queryOne(this.db, 'SELECT * FROM volumes WHERE id = ?', [volumeId]);
  }

  _getChapter(chapterId) {
    return queryOne(this.db, 'SELECT * FROM chapters WHERE id = ?', [chapterId]);
  }

  getState() {
    const infoRow = this._infoRow();
    const now = nowIso();
    const volumeOutlineMap = new Map(
      queryAll(this.db, 'SELECT volume_id, word_count FROM volume_outlines').map((o) => [
        o.volume_id,
        o.word_count || 0,
      ])
    );
    const volumes = this._activeVolumes().map((v) => {
      const outlineWords = volumeOutlineMap.get(v.id) || 0;
      return {
        id: v.id,
        title: v.title || '',
        folderName: v.folder_name,
        position: v.position,
        outlineWordCount: outlineWords,
        hasOutline: outlineWords > 0,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      };
    });
    const outlineMap = new Map(
      queryAll(this.db, 'SELECT chapter_id, word_count FROM chapter_outlines').map((o) => [o.chapter_id, o.word_count || 0])
    );
    const chapters = this._activeChapters().map((c) => {
      const outlineWords = outlineMap.get(c.id) || 0;
      return {
        id: c.id,
        volumeId: c.volume_id,
        title: c.title || '',
        position: c.position,
        contentPath: c.content_path,
        wordCount: c.word_count || 0,
        outlineWordCount: outlineWords,
        hasOutline: outlineWords > 0,
        createdAt: c.created_at,
        updatedAt: c.updated_at,
      };
    });

    const trashVolumes = queryAll(
      this.db,
      'SELECT * FROM volumes WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC, id ASC'
    ).map((v) => {
      const outlineWords = volumeOutlineMap.get(v.id) || 0;
      return {
        id: v.id,
        title: v.title || '',
        folderName: v.folder_name,
        position: v.position,
        outlineWordCount: outlineWords,
        hasOutline: outlineWords > 0,
        deletedAt: v.deleted_at,
        chapters: queryAll(this.db, 'SELECT * FROM chapters WHERE volume_id = ? ORDER BY position ASC, id ASC', [v.id]).map(
          (c) => ({
            id: c.id,
            title: c.title || '',
            position: c.position,
            wordCount: c.word_count || 0,
            deletedAt: c.deleted_at,
          })
        ),
      };
    });

    const trashChapters = queryAll(
      this.db,
      'SELECT c.*, v.title AS volume_title FROM chapters c JOIN volumes v ON v.id = c.volume_id WHERE c.deleted_at IS NOT NULL AND v.deleted_at IS NULL ORDER BY c.deleted_at DESC, c.id ASC'
    ).map((c) => {
      const outlineWords = outlineMap.get(c.id) || 0;
      return {
        id: c.id,
        volumeId: c.volume_id,
        volumeTitle: c.volume_title || '',
        title: c.title || '',
        position: c.position,
        wordCount: c.word_count || 0,
        outlineWordCount: outlineWords,
        hasOutline: outlineWords > 0,
        deletedAt: c.deleted_at,
      };
    });

    const totalWords = chapters.reduce((sum, c) => sum + (c.wordCount || 0), 0);
    return {
      info: {
        id: infoRow.id,
        title: infoRow.title || '',
        status: infoRow.status,
        tags: parseTags(infoRow.tags_json),
        template: infoRow.template,
        archived: !!infoRow.archived,
        coverFile: infoRow.cover_file || null,
        coverDataUrl: this._coverDataUrl(),
        createdAt: infoRow.created_at,
        updatedAt: infoRow.updated_at,
        lastEditedAt: infoRow.last_edited_at,
        totalWords,
        chapterCount: chapters.length,
        volumeCount: volumes.length,
        savedAt: now,
      },
      volumes,
      chapters,
      trash: { volumes: trashVolumes, chapters: trashChapters },
    };
  }

  getSummary() {
    const state = this.getState();
    return {
      ...state.info,
      folderPath: this.folderPath,
    };
  }

  /** 轻量读取当前有效正文字数合计（排除回收站章与回收站卷），供写作统计对账使用 */
  getActiveWordTotal() {
    const row = queryOne(
      this.db,
      'SELECT COALESCE(SUM(c.word_count), 0) AS total FROM chapters c JOIN volumes v ON v.id = c.volume_id WHERE c.deleted_at IS NULL AND v.deleted_at IS NULL'
    );
    return Math.max(0, Math.round(Number(row && row.total) || 0));
  }

  /** 轻量读取书稿统计行（不构造整份卷章状态，不读取封面 base64） */
  getStatsSummary() {
    const info = queryOne(this.db, 'SELECT id, title, archived FROM book_info LIMIT 1');
    return {
      id: info && info.id ? String(info.id) : '',
      title: info && info.title ? String(info.title) : '',
      archived: !!(info && info.archived),
      totalWords: this.getActiveWordTotal(),
    };
  }

  updateInfo(patch = {}) {
    const current = this._infoRow();
    if (!current) throw new Error('书稿信息不存在');
    const next = {
      title: current.title,
      status: current.status,
      tags_json: current.tags_json,
      archived: current.archived,
    };
    if (Object.prototype.hasOwnProperty.call(patch, 'title')) {
      next.title = String(patch.title == null ? '' : patch.title).trim().slice(0, 120);
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'status')) {
      if (!STATUSES.has(patch.status)) throw new Error('无效的书稿状态');
      next.status = patch.status;
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'tags')) {
      next.tags_json = JSON.stringify(normalizeTags(patch.tags));
    }
    if (Object.prototype.hasOwnProperty.call(patch, 'archived')) {
      next.archived = patch.archived ? 1 : 0;
    }
    run(
      this.db,
      'UPDATE book_info SET title = ?, status = ?, tags_json = ?, archived = ?, updated_at = ?',
      [next.title, next.status, next.tags_json, next.archived, nowIso()]
    );
    this._persist();
    return this.getState();
  }

  setCoverFromPath(sourcePath) {
    if (!sourcePath || !fs.existsSync(sourcePath)) throw new Error('所选封面文件不存在');
    const ext = path.extname(sourcePath).toLowerCase();
    if (!COVER_TYPES.has(ext)) throw new Error('仅支持 PNG / JPG / WEBP / GIF / BMP 封面图片');
    const current = this._infoRow();
    const oldFile = current.cover_file ? path.join(this.folderPath, '.meta', current.cover_file) : null;
    const fileName = `cover${ext}`;
    const dest = path.join(this.folderPath, '.meta', fileName);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(sourcePath, dest);
    if (oldFile && path.resolve(oldFile) !== path.resolve(dest)) safeUnlink(oldFile);
    run(this.db, 'UPDATE book_info SET cover_file = ?, updated_at = ?', [fileName, nowIso()]);
    this._persist();
    return this.getState();
  }

  createVolume() {
    const active = this._activeVolumes();
    const position = active.length;
    const created = this._insertVolumeWithChapter(position, '');
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), ...created };
  }

  updateVolume(volumeId, patch = {}) {
    const row = this._getVolume(volumeId);
    if (!row || row.deleted_at) throw new Error('卷不存在');
    const title = Object.prototype.hasOwnProperty.call(patch, 'title') ? String(patch.title == null ? '' : patch.title).trim().slice(0, 120) : row.title;
    run(this.db, 'UPDATE volumes SET title = ?, updated_at = ? WHERE id = ?', [title, nowIso(), volumeId]);
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  moveVolume(volumeId, targetIndex) {
    const list = this._activeVolumes();
    const index = list.findIndex((v) => v.id === volumeId);
    if (index < 0) throw new Error('卷不存在');
    const [item] = list.splice(index, 1);
    const clamped = Math.max(0, Math.min(Number(targetIndex) || 0, list.length));
    list.splice(clamped, 0, item);
    list.forEach((v, i) => run(this.db, 'UPDATE volumes SET position = ?, updated_at = ? WHERE id = ?', [i, nowIso(), v.id]));
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  createChapter(volumeId) {
    const volume = this._getVolume(volumeId);
    if (!volume || volume.deleted_at) throw new Error('目标卷不存在');
    const now = nowIso();
    const chapterId = createId('c');
    const list = this._activeChapters(volumeId);
    const position = list.length;
    const rel = this._allocChapterRelPath(volume.folder_name);
    atomicWriteFile(this._abs(rel), '');
    run(
      this.db,
      'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, NULL)',
      [chapterId, volumeId, '', position, rel, now, now]
    );
    this._ensureOutlineRow(chapterId, 0, now);
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), chapterId, volumeId };
  }

  updateChapter(chapterId, patch = {}) {
    const row = this._getChapter(chapterId);
    if (!row || row.deleted_at) throw new Error('章节不存在');
    const title = Object.prototype.hasOwnProperty.call(patch, 'title') ? String(patch.title == null ? '' : patch.title).trim().slice(0, 150) : row.title;
    run(this.db, 'UPDATE chapters SET title = ?, updated_at = ? WHERE id = ?', [title, nowIso(), chapterId]);
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  moveChapter(chapterId, targetVolumeId, targetIndex) {
    const chapter = this._getChapter(chapterId);
    if (!chapter || chapter.deleted_at) throw new Error('章节不存在');
    const sourceVolume = this._getVolume(chapter.volume_id);
    const targetVolume = this._getVolume(targetVolumeId);
    if (!targetVolume || targetVolume.deleted_at) throw new Error('目标卷不存在');

    const oldVolumeId = chapter.volume_id;
    const now = nowIso();
    if (oldVolumeId !== targetVolumeId) {
      const newRel = this._allocChapterRelPath(targetVolume.folder_name);
      const oldAbs = this._abs(chapter.content_path);
      const newAbs = this._abs(newRel);
      fs.mkdirSync(path.dirname(newAbs), { recursive: true });
      if (fs.existsSync(oldAbs)) fs.renameSync(oldAbs, newAbs);
      else atomicWriteFile(newAbs, '');
      // 章跨卷移动时，同步移动同构的章纲文件（若已写）
      const oldOutlineAbs = this._abs(this._outlineRelFor(chapter.content_path));
      const newOutlineAbs = this._abs(this._outlineRelFor(newRel));
      if (fs.existsSync(oldOutlineAbs)) {
        fs.mkdirSync(path.dirname(newOutlineAbs), { recursive: true });
        safeUnlink(newOutlineAbs);
        fs.renameSync(oldOutlineAbs, newOutlineAbs);
      }
      run(this.db, 'UPDATE chapters SET volume_id = ?, content_path = ?, updated_at = ? WHERE id = ?', [targetVolumeId, newRel, now, chapterId]);
      this._reindexChapters(oldVolumeId);
    }

    const targetList = this._activeChapters(targetVolumeId).filter((c) => c.id !== chapterId);
    const clamped = Math.max(0, Math.min(Number(targetIndex) || 0, targetList.length));
    const moved = this._getChapter(chapterId);
    targetList.splice(clamped, 0, moved);
    targetList.forEach((c, i) => run(this.db, 'UPDATE chapters SET position = ? WHERE id = ?', [i, c.id]));
    if (oldVolumeId !== targetVolumeId) this._reindexChapters(oldVolumeId);
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  duplicateChapter(chapterId) {
    const row = this._getChapter(chapterId);
    const volume = row ? this._getVolume(row.volume_id) : null;
    if (!row || row.deleted_at || !volume || volume.deleted_at) throw new Error('章节不存在');
    const now = nowIso();
    const newId = createId('c');
    const rel = this._allocChapterRelPath(volume.folder_name);
    const content = fs.existsSync(this._abs(row.content_path)) ? fs.readFileSync(this._abs(row.content_path), 'utf8') : '';
    atomicWriteFile(this._abs(rel), content);
    const srcOutlineAbs = this._abs(this._outlineRelFor(row.content_path));
    const dstOutlineAbs = this._abs(this._outlineRelFor(rel));
    let outlineWords = 0;
    if (fs.existsSync(srcOutlineAbs)) {
      const outlineContent = fs.readFileSync(srcOutlineAbs, 'utf8');
      if (outlineContent.trim()) {
        atomicWriteFile(dstOutlineAbs, outlineContent);
        outlineWords = countWords(outlineContent);
      }
    }
    const list = this._activeChapters(row.volume_id);
    const idx = list.findIndex((c) => c.id === chapterId);
    const title = row.title ? `${row.title}（副本）`.slice(0, 150) : '';
    run(
      this.db,
      'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)',
      [newId, row.volume_id, title, 0, rel, countWords(content), now, now]
    );
    this._ensureOutlineRow(newId, outlineWords, now);
    const after = this._activeChapters(row.volume_id).filter((c) => c.id !== newId);
    after.splice(Math.max(0, idx + 1), 0, this._getChapter(newId));
    after.forEach((c, i) => run(this.db, 'UPDATE chapters SET position = ? WHERE id = ?', [i, c.id]));
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), chapterId: newId };
  }

  duplicateVolume(volumeId) {
    const volume = this._getVolume(volumeId);
    if (!volume || volume.deleted_at) throw new Error('卷不存在');
    const now = nowIso();
    const newVolumeId = createId('v');
    const folderName = this._nextVolumeFolderName();
    const title = volume.title ? `${volume.title}（副本）`.slice(0, 120) : '';
    run(
      this.db,
      'INSERT INTO volumes (id, title, folder_name, position, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, NULL)',
      [newVolumeId, title, folderName, volume.position, now, now]
    );
    let volumeOutlineWords = 0;
    const srcVolOutlineAbs = this._abs(this._volumeOutlineRelFor(volume.folder_name));
    if (fs.existsSync(srcVolOutlineAbs)) {
      const volumeOutlineContent = fs.readFileSync(srcVolOutlineAbs, 'utf8');
      if (volumeOutlineContent.trim()) {
        atomicWriteFile(this._abs(this._volumeOutlineRelFor(folderName)), volumeOutlineContent);
        volumeOutlineWords = countWords(volumeOutlineContent);
      }
    }
    this._ensureVolumeOutlineRow(newVolumeId, volumeOutlineWords, now);
    const sourceChapters = queryAll(this.db, 'SELECT * FROM chapters WHERE volume_id = ? AND deleted_at IS NULL ORDER BY position ASC, id ASC', [volumeId]);
    let firstChapterId = null;
    sourceChapters.forEach((c, idx) => {
      const newId = createId('c');
      if (!firstChapterId) firstChapterId = newId;
      const rel = this._allocChapterRelPath(folderName);
      const content = fs.existsSync(this._abs(c.content_path)) ? fs.readFileSync(this._abs(c.content_path), 'utf8') : '';
      atomicWriteFile(this._abs(rel), content);
      const srcOutlineAbs = this._abs(this._outlineRelFor(c.content_path));
      const dstOutlineAbs = this._abs(this._outlineRelFor(rel));
      let outlineWords = 0;
      if (fs.existsSync(srcOutlineAbs)) {
        const outlineContent = fs.readFileSync(srcOutlineAbs, 'utf8');
        if (outlineContent.trim()) {
          atomicWriteFile(dstOutlineAbs, outlineContent);
          outlineWords = countWords(outlineContent);
        }
      }
      run(
        this.db,
        'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)',
        [newId, newVolumeId, c.title || '', idx, rel, countWords(content), now, now]
      );
      this._ensureOutlineRow(newId, outlineWords, now);
    });
    if (!firstChapterId) {
      const rel = this._allocChapterRelPath(folderName);
      atomicWriteFile(this._abs(rel), '');
      firstChapterId = createId('c');
      run(
        this.db,
        'INSERT INTO chapters (id, volume_id, title, position, content_path, word_count, created_at, updated_at, deleted_at) VALUES (?, ?, ?, 0, ?, 0, ?, ?, NULL)',
        [firstChapterId, newVolumeId, '', rel, now, now]
      );
      this._ensureOutlineRow(firstChapterId, 0, now);
    }
    const volumes = this._activeVolumes().filter((v) => v.id !== newVolumeId);
    const origIndex = volumes.findIndex((v) => v.id === volumeId);
    volumes.splice(Math.max(0, origIndex + 1), 0, this._getVolume(newVolumeId));
    volumes.forEach((v, i) => run(this.db, 'UPDATE volumes SET position = ? WHERE id = ?', [i, v.id]));
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), volumeId: newVolumeId, chapterId: firstChapterId };
  }

  deleteChapter(chapterId) {
    const row = this._getChapter(chapterId);
    if (!row || row.deleted_at) throw new Error('章节不存在');
    const now = nowIso();
    run(this.db, 'UPDATE chapters SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, chapterId]);
    this._reindexChapters(row.volume_id);
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  restoreChapter(chapterId) {
    const row = this._getChapter(chapterId);
    if (!row || !row.deleted_at) throw new Error('回收站中未找到该章节');
    const volume = this._getVolume(row.volume_id);
    if (!volume || volume.deleted_at) throw new Error('所属卷仍在回收站，请先恢复该卷');
    const list = this._activeChapters(row.volume_id);
    const now = nowIso();
    run(this.db, 'UPDATE chapters SET deleted_at = NULL, position = ?, updated_at = ? WHERE id = ?', [list.length, now, chapterId]);
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), chapterId };
  }

  _cleanupChapterFiles(chapter) {
    const snapshots = queryAll(this.db, 'SELECT file_path FROM snapshots WHERE chapter_id = ?', [chapter.id]);
    for (const s of snapshots) safeUnlink(this._abs(s.file_path));
    run(this.db, 'DELETE FROM snapshots WHERE chapter_id = ?', [chapter.id]);
    safeUnlink(this._abs(chapter.content_path));
    try {
      safeUnlink(this._abs(this._outlineRelFor(chapter.content_path)));
    } catch (_) {
      // 兼容异常路径，不让章纲清理阻断章节彻底删除
    }
    run(this.db, 'DELETE FROM chapter_outlines WHERE chapter_id = ?', [chapter.id]);
  }

  purgeChapter(chapterId) {
    const row = this._getChapter(chapterId);
    if (!row || !row.deleted_at) throw new Error('只能彻底删除回收站中的章节');
    this._cleanupChapterFiles(row);
    run(this.db, 'DELETE FROM chapters WHERE id = ?', [chapterId]);
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  deleteVolume(volumeId) {
    const row = this._getVolume(volumeId);
    if (!row || row.deleted_at) throw new Error('卷不存在');
    const now = nowIso();
    run(this.db, 'UPDATE volumes SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, volumeId]);
    run(this.db, 'UPDATE chapters SET deleted_at = ?, updated_at = ? WHERE volume_id = ? AND deleted_at IS NULL', [now, now, volumeId]);
    this._reindexVolumes();
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  restoreVolume(volumeId) {
    const row = this._getVolume(volumeId);
    if (!row || !row.deleted_at) throw new Error('回收站中未找到该卷');
    const oldDeletedAt = row.deleted_at;
    const now = nowIso();
    const active = this._activeVolumes();
    run(this.db, 'UPDATE volumes SET deleted_at = NULL, position = ?, updated_at = ? WHERE id = ?', [active.length, now, volumeId]);
    const chapters = queryAll(
      this.db,
      'SELECT * FROM chapters WHERE volume_id = ? AND deleted_at = ? ORDER BY position ASC, id ASC',
      [volumeId, oldDeletedAt]
    );
    chapters.forEach((c, idx) => {
      run(this.db, 'UPDATE chapters SET deleted_at = NULL, position = ?, updated_at = ? WHERE id = ?', [idx, now, c.id]);
    });
    this._bumpEdited();
    this._persist();
    return { state: this.getState(), volumeId };
  }

  purgeVolume(volumeId) {
    const row = this._getVolume(volumeId);
    if (!row || !row.deleted_at) throw new Error('只能彻底删除回收站中的卷');
    const chapters = queryAll(this.db, 'SELECT * FROM chapters WHERE volume_id = ?', [volumeId]);
    for (const c of chapters) this._cleanupChapterFiles(c);
    run(this.db, 'DELETE FROM chapters WHERE volume_id = ?', [volumeId]);
    safeUnlink(this._abs(this._volumeOutlineRelFor(row.folder_name)));
    run(this.db, 'DELETE FROM volume_outlines WHERE volume_id = ?', [volumeId]);
    run(this.db, 'DELETE FROM volumes WHERE id = ?', [volumeId]);
    const folderAbs = path.join(this.folderPath, '01_正文', row.folder_name);
    try {
      if (fs.existsSync(folderAbs) && fs.readdirSync(folderAbs).length === 0) fs.rmdirSync(folderAbs);
    } catch (_) {
      // ignore
    }
    const outlineFolderAbs = path.join(this.folderPath, '05_章纲', row.folder_name);
    try {
      if (fs.existsSync(outlineFolderAbs) && fs.readdirSync(outlineFolderAbs).length === 0) fs.rmdirSync(outlineFolderAbs);
    } catch (_) {
      // ignore
    }
    this._bumpEdited();
    this._persist();
    return this.getState();
  }

  readChapter(chapterId) {
    const row = this._getChapter(chapterId);
    if (!row) throw new Error('章节不存在');
    const abs = this._abs(row.content_path);
    const content = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    return {
      id: row.id,
      volumeId: row.volume_id,
      title: row.title || '',
      content,
      wordCount: countWords(content),
    };
  }

  _snapshotDir(chapterId) {
    return path.join(this.folderPath, '04_导出备份', '版本快照', chapterId);
  }

  createSnapshot(chapterId, content, reason = 'manual') {
    const row = this._getChapter(chapterId);
    if (!row) throw new Error('章节不存在');
    const text = String(content == null ? '' : content);
    if (!text.trim()) return null;
    const now = nowIso();
    const snapId = createId('s');
    const fileName = `${Date.now()}-${snapId}.md`;
    const rel = `04_导出备份/版本快照/${chapterId}/${fileName}`;
    atomicWriteFile(this._abs(rel), text);
    run(
      this.db,
      'INSERT INTO snapshots (id, chapter_id, file_path, word_count, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [snapId, chapterId, rel, countWords(text), reason, now]
    );
    this._pruneSnapshots(chapterId);
    return { id: snapId, createdAt: now, wordCount: countWords(text), reason };
  }

  _pruneSnapshots(chapterId) {
    const rows = queryAll(
      this.db,
      'SELECT id, file_path FROM snapshots WHERE chapter_id = ? ORDER BY created_at DESC, id DESC',
      [chapterId]
    );
    for (const extra of rows.slice(MAX_SNAPSHOTS_PER_CHAPTER)) {
      safeUnlink(this._abs(extra.file_path));
      run(this.db, 'DELETE FROM snapshots WHERE id = ?', [extra.id]);
    }
  }

  _maybeAutoSnapshot(chapterId, oldContent, force = false) {
    if (!oldContent || !oldContent.trim()) return null;
    const last = queryOne(
      this.db,
      'SELECT created_at FROM snapshots WHERE chapter_id = ? ORDER BY created_at DESC, id DESC LIMIT 1',
      [chapterId]
    );
    const due = force || !last || Date.now() - timeMs(last.created_at) >= AUTO_SNAPSHOT_INTERVAL_MS;
    if (!due) return null;
    return this.createSnapshot(chapterId, oldContent, force ? 'manual' : 'auto');
  }

  readOutline(chapterId) {
    const row = this._getChapter(chapterId);
    if (!row || row.deleted_at) throw new Error('章节不存在');
    const abs = this._abs(this._outlineRelFor(row.content_path));
    const content = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    const meta = queryOne(this.db, 'SELECT updated_at FROM chapter_outlines WHERE chapter_id = ?', [chapterId]);
    return {
      id: row.id,
      content,
      wordCount: content.trim() ? countWords(content) : 0,
      hasOutline: !!content.trim(),
      updatedAt: meta && meta.updated_at ? meta.updated_at : row.updated_at,
    };
  }

  saveOutline(chapterId, markdown) {
    const row = this._getChapter(chapterId);
    if (!row || row.deleted_at) throw new Error('章节不存在');
    const content = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    const abs = this._abs(this._outlineRelFor(row.content_path));
    const words = content.trim() ? countWords(content) : 0;
    const now = nowIso();
    if (words > 0) atomicWriteFile(abs, content);
    else safeUnlink(abs);
    this._ensureOutlineRow(chapterId, words, now);
    this._bumpEdited();
    this._persist();
    return { savedAt: now, wordCount: words, hasOutline: words > 0 };
  }

  readVolumeOutline(volumeId) {
    const row = this._getVolume(volumeId);
    if (!row || row.deleted_at) throw new Error('卷不存在');
    const abs = this._abs(this._volumeOutlineRelFor(row.folder_name));
    const content = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    const meta = queryOne(this.db, 'SELECT updated_at FROM volume_outlines WHERE volume_id = ?', [volumeId]);
    return {
      id: row.id,
      content,
      wordCount: content.trim() ? countWords(content) : 0,
      hasOutline: !!content.trim(),
      updatedAt: meta && meta.updated_at ? meta.updated_at : row.updated_at,
    };
  }

  saveVolumeOutline(volumeId, markdown) {
    const row = this._getVolume(volumeId);
    if (!row || row.deleted_at) throw new Error('卷不存在');
    const content = String(markdown == null ? '' : markdown).replace(/\r\n?/g, '\n');
    const abs = this._abs(this._volumeOutlineRelFor(row.folder_name));
    const words = content.trim() ? countWords(content) : 0;
    const now = nowIso();
    if (words > 0) atomicWriteFile(abs, content);
    else safeUnlink(abs);
    this._ensureVolumeOutlineRow(volumeId, words, now);
    run(this.db, 'UPDATE volumes SET updated_at = ? WHERE id = ?', [now, volumeId]);
    this._bumpEdited();
    this._persist();
    return { savedAt: now, wordCount: words, hasOutline: words > 0 };
  }

  saveChapter(chapterId, markdown, wordCount) {
    const row = this._getChapter(chapterId);
    if (!row || row.deleted_at) throw new Error('章节不存在');
    const content = String(markdown == null ? '' : markdown);
    const abs = this._abs(row.content_path);
    const oldContent = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : '';
    const counts = Number.isFinite(Number(wordCount)) ? Math.max(0, Math.round(Number(wordCount))) : countWords(content);
    let snapshot = null;
    if (oldContent !== content) snapshot = this._maybeAutoSnapshot(chapterId, oldContent, false);
    const now = nowIso();
    atomicWriteFile(abs, content);
    run(this.db, 'UPDATE chapters SET word_count = ?, updated_at = ? WHERE id = ?', [counts, now, chapterId]);
    this._bumpEdited();
    this._persist();
    return { savedAt: now, wordCount: counts, snapshotCreated: !!snapshot };
  }

  listSnapshots(chapterId) {
    return queryAll(
      this.db,
      'SELECT id, chapter_id, word_count, reason, created_at FROM snapshots WHERE chapter_id = ? ORDER BY created_at DESC, id DESC',
      [chapterId]
    ).map((s) => ({
      id: s.id,
      chapterId: s.chapter_id,
      wordCount: s.word_count || 0,
      reason: s.reason || 'auto',
      createdAt: s.created_at,
    }));
  }

  readSnapshot(snapshotId) {
    const row = queryOne(this.db, 'SELECT * FROM snapshots WHERE id = ?', [snapshotId]);
    if (!row) throw new Error('快照不存在');
    const abs = this._abs(row.file_path);
    if (!fs.existsSync(abs)) throw new Error('快照文件已丢失');
    return {
      id: row.id,
      chapterId: row.chapter_id,
      content: fs.readFileSync(abs, 'utf8'),
      createdAt: row.created_at,
      wordCount: row.word_count || 0,
      reason: row.reason || 'auto',
    };
  }

  restoreSnapshot(snapshotId) {
    const snap = queryOne(this.db, 'SELECT * FROM snapshots WHERE id = ?', [snapshotId]);
    if (!snap) throw new Error('快照不存在');
    const chapter = this._getChapter(snap.chapter_id);
    if (!chapter || chapter.deleted_at) throw new Error('快照所属章节不存在或在回收站中');
    const targetAbs = this._abs(snap.file_path);
    if (!fs.existsSync(targetAbs)) throw new Error('快照文件已丢失');
    const oldContent = fs.existsSync(this._abs(chapter.content_path)) ? fs.readFileSync(this._abs(chapter.content_path), 'utf8') : '';
    const targetContent = fs.readFileSync(targetAbs, 'utf8');
    if (oldContent.trim() && oldContent !== targetContent) this.createSnapshot(chapter.id, oldContent, 'before-rollback');
    const counts = countWords(targetContent);
    const now = nowIso();
    atomicWriteFile(this._abs(chapter.content_path), targetContent);
    run(this.db, 'UPDATE chapters SET word_count = ?, updated_at = ? WHERE id = ?', [counts, now, chapter.id]);
    this._bumpEdited();
    this._persist();
    return { content: targetContent, wordCount: counts, state: this.getState(), chapterId: chapter.id };
  }

  deleteSnapshot(snapshotId) {
    const row = queryOne(this.db, 'SELECT * FROM snapshots WHERE id = ?', [snapshotId]);
    if (!row) throw new Error('快照不存在');
    safeUnlink(this._abs(row.file_path));
    run(this.db, 'DELETE FROM snapshots WHERE id = ?', [snapshotId]);
    this._persist();
    return true;
  }

  getChapterRow(chapterId) {
    return this._getChapter(chapterId);
  }

  getActiveChapters() {
    return this._activeChapters();
  }

  readRelative(relPosix) {
    return fs.readFileSync(this._abs(relPosix), 'utf8');
  }

  relativeToAbs(relPosix) {
    return this._abs(relPosix);
  }
}

module.exports = { BookStore, pad, timeMs, COVER_TYPES };