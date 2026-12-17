/**
 * SQLite 访问层（sql.js / WASM）
 * 约定：sqlite 永远只存元数据、索引与快照记录；正文 Markdown 不进入数据库。
 * 服务需求：REQ-055、REQ-056、REQ-057、REQ-064、REQ-066；对应功能：FEAT-044、FEAT-051、FEAT-053；依据：ADR-0005、ADR-0007、ADR-0009、21_数据结构与文件规范
 */
'use strict';

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const GLOBAL_SCHEMA_VERSION = 1;
const BOOK_SCHEMA_VERSION = 3;

let sqlPromise = null;

function findWasmPath() {
  const candidates = [];
  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
    candidates.push(path.join(process.resourcesPath, 'app', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
    candidates.push(path.join(process.resourcesPath, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
  }
  candidates.push(path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'));
  try {
    const pkgDir = path.dirname(require.resolve('sql.js/package.json'));
    candidates.push(path.join(pkgDir, 'dist', 'sql-wasm.wasm'));
  } catch (_) {
    // ignore
  }
  for (const file of candidates) {
    if (file && fs.existsSync(file)) return file;
  }
  throw new Error('找不到 sql.js 的 sql-wasm.wasm 运行文件');
}

function getSql() {
  if (!sqlPromise) {
    const wasmPath = findWasmPath();
    sqlPromise = initSqlJs({ locateFile: () => wasmPath });
  }
  return sqlPromise;
}

function nowIso() {
  return new Date().toISOString();
}

function createId(prefix) {
  const bytes = require('crypto').randomBytes(5).toString('hex');
  return `${prefix}_${bytes}`;
}

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  const rows = [];
  try {
    if (params && params.length) stmt.bind(params);
    while (stmt.step()) rows.push(stmt.getAsObject());
  } finally {
    stmt.free();
  }
  return rows;
}

function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows.length ? rows[0] : null;
}

function run(db, sql, params = []) {
  db.run(sql, params);
}

function tableExists(db, table) {
  const row = queryOne(db, "SELECT name FROM sqlite_master WHERE type='table' AND name=?", [table]);
  return !!row;
}

function readSchemaVersion(db) {
  if (!tableExists(db, 'schema_meta')) return 0;
  const row = queryOne(db, 'SELECT schema_version FROM schema_meta WHERE id = 1');
  return row ? Number(row.schema_version) || 0 : 0;
}

function writeSchemaVersion(db, version) {
  run(
    db,
    'INSERT INTO schema_meta (id, schema_version, updated_at) VALUES (1, ?, ?) ' +
      'ON CONFLICT(id) DO UPDATE SET schema_version = excluded.schema_version, updated_at = excluded.updated_at',
    [version, nowIso()]
  );
}

const GLOBAL_SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS schema_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS book_registry (
  book_id TEXT PRIMARY KEY,
  folder_path TEXT NOT NULL UNIQUE,
  added_at TEXT NOT NULL,
  last_opened_at TEXT
);
`;

const BOOK_SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS schema_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  schema_version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS book_info (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'serializing' CHECK (status IN ('serializing', 'paused', 'completed')),
  tags_json TEXT NOT NULL DEFAULT '[]',
  template TEXT NOT NULL DEFAULT 'long' CHECK (template IN ('long', 'short')),
  archived INTEGER NOT NULL DEFAULT 0,
  cover_file TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  last_edited_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS volumes (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  folder_name TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);
CREATE TABLE IF NOT EXISTS chapters (
  id TEXT PRIMARY KEY,
  volume_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL,
  content_path TEXT NOT NULL UNIQUE,
  word_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  FOREIGN KEY (volume_id) REFERENCES volumes(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS snapshots (
  id TEXT PRIMARY KEY,
  chapter_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  word_count INTEGER NOT NULL DEFAULT 0,
  reason TEXT NOT NULL DEFAULT 'auto',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_volumes_position ON volumes(position);
CREATE INDEX IF NOT EXISTS idx_chapters_volume ON chapters(volume_id, position);
CREATE INDEX IF NOT EXISTS idx_chapters_deleted ON chapters(deleted_at);
CREATE INDEX IF NOT EXISTS idx_snapshots_chapter ON snapshots(chapter_id, created_at);
`;

const BOOK_SCHEMA_V2 = `
CREATE TABLE IF NOT EXISTS chapter_outlines (
  chapter_id TEXT PRIMARY KEY,
  word_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_outlines_updated ON chapter_outlines(updated_at);
INSERT OR IGNORE INTO chapter_outlines (chapter_id, word_count, updated_at)
SELECT id, 0, updated_at FROM chapters;
`;

const BOOK_SCHEMA_V3 = `
CREATE TABLE IF NOT EXISTS volume_outlines (
  volume_id TEXT PRIMARY KEY,
  word_count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (volume_id) REFERENCES volumes(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_volume_outlines_updated ON volume_outlines(updated_at);
INSERT OR IGNORE INTO volume_outlines (volume_id, word_count, updated_at)
SELECT id, 0, updated_at FROM volumes;
`;

/**
 * 顺序迁移执行器。当前基线版本为 1；以后新增版本时在 MIGRATIONS 追加并写好 up 函数。
 * @param {object} db sql.js Database
 * @param {'global'|'book'} kind
 * @param {{beforeUpgrade?: (fromVersion:number, toVersion:number)=>void}} options
 */
function runMigrations(db, kind, options = {}) {
  const current = kind === 'global' ? GLOBAL_SCHEMA_VERSION : BOOK_SCHEMA_VERSION;
  const migrations = {
    global: [
      {
        version: 1,
        up: (database) => database.exec(GLOBAL_SCHEMA_V1),
      },
    ],
    book: [
      {
        version: 1,
        up: (database) => database.exec(BOOK_SCHEMA_V1),
      },
      {
        version: 2,
        up: (database) => database.exec(BOOK_SCHEMA_V2),
      },
      {
        version: 3,
        up: (database) => database.exec(BOOK_SCHEMA_V3),
      },
    ],
  }[kind];
  if (!migrations) throw new Error(`未知数据库类型：${kind}`);

  let version = readSchemaVersion(db);
  if (version > current) {
    const err = new Error(`书稿数据库版本 ${version} 高于当前软件支持的版本 ${current}，请升级软件后再打开。`);
    err.code = 'SCHEMA_TOO_NEW';
    throw err;
  }
  if (version === current) return version;

  for (const migration of migrations) {
    if (migration.version <= version) continue;
    if (version > 0 && typeof options.beforeUpgrade === 'function') {
      options.beforeUpgrade(version, migration.version);
    }
    db.run('BEGIN');
    try {
      migration.up(db);
      writeSchemaVersion(db, migration.version);
      db.run('COMMIT');
      version = migration.version;
    } catch (err) {
      try {
        db.run('ROLLBACK');
      } catch (_) {
        // ignore rollback failure
      }
      throw err;
    }
  }
  return version;
}

function loadDatabaseFile(filePath) {
  if (!fs.existsSync(filePath)) throw new Error(`数据库文件不存在：${filePath}`);
  const bytes = fs.readFileSync(filePath);
  return getSql().then((SQL) => new SQL.Database(new Uint8Array(bytes)));
}

async function createEmptyDatabase(kind) {
  const SQL = await getSql();
  const db = new SQL.Database();
  runMigrations(db, kind);
  return db;
}

/**
 * 原子写盘：先写同目录临时文件，再 rename 覆盖，避免写入中断损坏数据库。
 */
function persistDatabase(db, filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const data = Buffer.from(db.export());
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, data);
  try {
    fs.renameSync(tmp, filePath);
  } catch (err) {
    try {
      fs.writeFileSync(filePath, data);
      fs.unlinkSync(tmp);
    } catch (_) {
      throw err;
    }
  }
}

function atomicWriteFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  if (Buffer.isBuffer(content)) fs.writeFileSync(tmp, content);
  else fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

module.exports = {
  GLOBAL_SCHEMA_VERSION,
  BOOK_SCHEMA_VERSION,
  nowIso,
  createId,
  queryAll,
  queryOne,
  run,
  tableExists,
  readSchemaVersion,
  runMigrations,
  loadDatabaseFile,
  createEmptyDatabase,
  persistDatabase,
  atomicWriteFile,
  getSql,
};