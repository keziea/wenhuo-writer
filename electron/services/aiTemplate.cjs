/**
 * AI 书稿模板包：模板工程生成、单文件文本包解析与 wenhuo-book.json 校验
 * 服务需求：REQ-069；对应功能：FEAT-056；依据：ADR-0012（AI 书稿模板包与导入）
 * 本模块只处理纯文本与目录校验，不联网、不调用任何 AI；书稿落盘由 library.cjs / bookStore.cjs 完成。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { normalizeTags } = require('./text.cjs');

const AI_TEMPLATE_KIND = 'wenhuo-ai-book-template';
const AI_TEMPLATE_SCHEMA = 1;
const AI_TEMPLATE_DIR_NAME = '文火AI书稿模板';
const AI_TEMPLATE_ROOT = path.join(__dirname, '..', 'templates', 'ai-book');
const AI_TEMPLATE_MANIFEST = 'wenhuo-book.json';
const AI_TEMPLATE_README = '先读我-给AI的完整说明.md';
const AI_TEMPLATE_PROMPT_FILE = '给AI的一句话提示词.txt';
const AI_CARD_LIST_FILE = '02_设定资料/卡片清单.md';
const AI_CARD_TYPES_FILE = '02_设定资料/_types.json';

const MAX_VOLUMES = 200;
const MAX_CHAPTERS = 5000;
const MAX_INSPIRATIONS = 500;
const MAX_INSPIRATION_LEN = 8000;
const STATUSES = new Set(['serializing', 'paused', 'completed']);
const VOLUME_FOLDER_RE = /^第\d{2,3}卷$/;
const CHAPTER_FILE_RE = /^第\d{4,5}章\.md$/;

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function cleanText(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function normalizeNewlines(text) {
  return String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function walkTemplateFiles(dir, rel = '', out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) walkTemplateFiles(abs, childRel, out);
    else if (entry.isFile()) out.push({ relPath: childRel, abs });
  }
  return out;
}

/** 返回模板工程内的全部文件（relPath 为相对书稿根目录的 POSIX 路径） */
function listTemplateEntries() {
  return walkTemplateFiles(AI_TEMPLATE_ROOT)
    .sort((a, b) => a.relPath.localeCompare(b.relPath, 'zh-CN'))
    .map((item) => ({ relPath: item.relPath, buffer: fs.readFileSync(item.abs) }));
}

/** 给 AI 的一句话提示词（读取模板内同一份文本，保证与导出内容一致） */
function readAiTemplatePrompt() {
  return fs.readFileSync(path.join(AI_TEMPLATE_ROOT, AI_TEMPLATE_PROMPT_FILE), 'utf8').replace(/^\uFEFF/, '').trim();
}

function assertSafeRelPath(raw, label = '路径') {
  const posix = String(raw == null ? '' : raw).trim().replace(/\\/g, '/');
  if (!posix) throw new Error(`${label}不能为空`);
  if (/^[A-Za-z]:/.test(posix) || posix.startsWith('/') || posix.startsWith('//')) {
    throw new Error(`${label}必须是书稿根目录内的相对路径，不能以盘符或 / 开头：「${posix}」`);
  }
  if (posix.includes('\u0000')) throw new Error(`${label}包含非法字符`);
  const parts = posix.split('/');
  for (const part of parts) {
    if (!part || part === '.' || part === '..') {
      throw new Error(`${label}不能包含空段、. 或 ..：「${posix}」`);
    }
  }
  if (parts.length > 16) throw new Error(`${label}层级过深：「${posix}」`);
  return parts.join('/');
}

/** 校验并规范化 wenhuo-book.json；任何结构性问题直接抛出可读中文错误 */
function normalizeManifest(raw) {
  if (!isPlainObject(raw)) throw new Error('wenhuo-book.json 必须是一个 JSON 对象');
  if (raw.kind !== AI_TEMPLATE_KIND) {
    throw new Error(`wenhuo-book.json 的 kind 必须是「${AI_TEMPLATE_KIND}」，请使用文火导出的 AI 书稿模板`);
  }
  const schemaVersion = Number(raw.schemaVersion);
  if (!Number.isFinite(schemaVersion) || schemaVersion < 1) {
    throw new Error('wenhuo-book.json 缺少有效的 schemaVersion（应为 1）');
  }
  if (schemaVersion > AI_TEMPLATE_SCHEMA) {
    throw new Error(`模板版本较新（schemaVersion ${schemaVersion}），请先升级文火后再导入`);
  }

  const bookRaw = isPlainObject(raw.book) ? raw.book : {};
  const title = cleanText(bookRaw.title, 120);
  const status = STATUSES.has(bookRaw.status) ? bookRaw.status : 'serializing';
  const tags = normalizeTags(bookRaw.tags);

  if (!Array.isArray(raw.volumes) || !raw.volumes.length) {
    throw new Error('wenhuo-book.json 缺少 volumes：至少需要 1 卷、每卷至少 1 章');
  }
  if (raw.volumes.length > MAX_VOLUMES) {
    throw new Error(`卷数量超过上限（最多 ${MAX_VOLUMES} 卷）`);
  }

  const volumeFolders = new Set();
  const chapterFiles = new Set();
  let chapterTotal = 0;
  const volumes = [];

  raw.volumes.forEach((volumeRaw, vi) => {
    const vLabel = `第 ${vi + 1} 卷`;
    if (!isPlainObject(volumeRaw)) throw new Error(`${vLabel}不是对象`);
    let folderName = cleanText(volumeRaw.folderName, 40).replace(/\\/g, '/');
    if (!folderName) folderName = `第${String(vi + 1).padStart(2, '0')}卷`;
    if (!VOLUME_FOLDER_RE.test(folderName)) {
      throw new Error(`${vLabel}的 folderName「${folderName}」不合法：必须形如「第01卷」（第NN卷，数字至少两位）`);
    }
    if (volumeFolders.has(folderName)) throw new Error(`卷目录名重复：「${folderName}」`);
    volumeFolders.add(folderName);

    if (!Array.isArray(volumeRaw.chapters) || !volumeRaw.chapters.length) {
      throw new Error(`${vLabel}（${folderName}）缺少 chapters：每卷至少需要 1 章`);
    }
    const chapters = [];
    volumeRaw.chapters.forEach((chapterRaw, ci) => {
      const cLabel = `${vLabel}第 ${ci + 1} 章`;
      if (!isPlainObject(chapterRaw)) throw new Error(`${cLabel}不是对象`);
      const chapterTitle = cleanText(chapterRaw.title, 150);
      let file = chapterRaw.file == null ? '' : String(chapterRaw.file).trim().replace(/\\/g, '/');
      if (!file) file = `01_正文/${folderName}/第${String(ci + 1).padStart(4, '0')}章.md`;
      file = assertSafeRelPath(file, `${cLabel}的 file`);
      const prefix = `01_正文/${folderName}/`;
      if (!file.startsWith(prefix)) {
        throw new Error(`${cLabel}的 file 必须位于 ${prefix} 下，当前为「${file}」`);
      }
      const baseName = file.slice(prefix.length);
      if (baseName.includes('/') || !CHAPTER_FILE_RE.test(baseName)) {
        throw new Error(`${cLabel}的正文文件名必须形如「第0001章.md」（第NNNN章.md），当前为「${file}」`);
      }
      if (chapterFiles.has(file)) throw new Error(`正文文件路径重复：「${file}」`);
      chapterFiles.add(file);
      chapterTotal += 1;
      if (chapterTotal > MAX_CHAPTERS) throw new Error(`章节数量超过上限（最多 ${MAX_CHAPTERS} 章）`);
      chapters.push({
        title: chapterTitle,
        contentPath: file,
        outlinePath: `05_章纲/${folderName}/${baseName}`,
      });
    });

    volumes.push({
      title: cleanText(volumeRaw.title, 120),
      folderName,
      volumeOutlinePath: `05_章纲/${folderName}/_卷纲.md`,
      chapters,
    });
  });

  const inspirations = [];
  if (raw.inspirations != null) {
    if (!Array.isArray(raw.inspirations)) throw new Error('wenhuo-book.json 的 inspirations 必须是数组');
    if (raw.inspirations.length > MAX_INSPIRATIONS) {
      throw new Error(`灵感数量超过上限（最多 ${MAX_INSPIRATIONS} 条）`);
    }
    for (const item of raw.inspirations) {
      let text = '';
      let pinned = false;
      if (typeof item === 'string') text = item;
      else if (isPlainObject(item)) {
        text = item.text == null ? '' : String(item.text);
        pinned = !!item.pinned;
      }
      const cleaned = text.trim().slice(0, MAX_INSPIRATION_LEN);
      if (!cleaned) continue;
      inspirations.push({ text: cleaned, pinned });
    }
  }

  return { title, status, tags, volumes, inspirations };
}

/**
 * 解析 AI 单文件文本包：每个文件用 ===WENHUO-FILE: 相对路径=== 开头，===WENHUO-END=== 结束。
 * 返回 { files: {relPath: content}, skipped: [] }；无文件标记时抛出中文错误。
 */
function parseBundle(text) {
  let raw = normalizeNewlines(text);
  if (!raw.trim()) throw new Error('内容为空：请把 AI 的完整回复粘贴进来');
  let lines = raw.split('\n');
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (
    lines.length >= 2 &&
    /^```[A-Za-z0-9_-]*\s*$/.test(lines[0].trim()) &&
    /^```\s*$/.test(lines[lines.length - 1].trim())
  ) {
    lines = lines.slice(1, -1);
  }

  const startRe = /^===\s*(?:WENHUO-FILE|FILE)\s*[:：]\s*(.+?)\s*===\s*$/i;
  const endRe = /^===\s*WENHUO-END\s*===\s*$/i;
  const files = {};
  const skipped = [];
  let currentPath = '';
  let currentLabel = '';
  let buf = [];
  let started = false;

  const flush = () => {
    if (!currentPath) return;
    const content = buf.join('\n').replace(/^\n+/, '').replace(/\n+$/, '');
    files[currentPath] = content;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const endMatch = line.match(endRe);
    if (endMatch) {
      flush();
      currentPath = '';
      buf = [];
      break;
    }
    const m = line.match(startRe);
    if (m) {
      flush();
      started = true;
      currentLabel = `第 ${i + 1} 行`;
      const rel = assertSafeRelPath(m[1], `${currentLabel}文件标记中的路径`);
      const lower = rel.toLowerCase();
      if (rel.startsWith('.meta/') || lower.endsWith('.sqlite') || lower.endsWith('.sqlite3')) {
        skipped.push(rel);
        currentPath = '';
        buf = [];
        continue;
      }
      if (Object.prototype.hasOwnProperty.call(files, rel)) {
        throw new Error(`单文件包中重复出现同一路径：「${rel}」（${currentLabel}）`);
      }
      currentPath = rel;
      buf = [];
      continue;
    }
    if (currentPath) buf.push(line);
  }
  flush();

  const names = Object.keys(files);
  if (!started || !names.length) {
    throw new Error(
      '没有找到文件标记：请确认 AI 按模板的单文件文本包格式回复（每个文件用 ===WENHUO-FILE: 相对路径=== 开头，最后一行 ===WENHUO-END===）；也可以改选 AI 给出的 ZIP 或文件夹导入'
    );
  }
  return { files, skipped };
}

/** 把单文件包解析出的纯文本文件安全写入目标目录 */
function writeBundleFiles(files, destDir) {
  const root = path.resolve(destDir);
  fs.mkdirSync(root, { recursive: true });
  for (const rel of Object.keys(files)) {
    const safeRel = assertSafeRelPath(rel, '文件路径');
    const abs = path.resolve(root, ...safeRel.split('/'));
    if (abs !== root && !abs.startsWith(`${root}${path.sep}`)) {
      throw new Error(`文件路径越界：「${rel}」`);
    }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, String(files[rel] == null ? '' : files[rel]), 'utf8');
  }
}

/** 在解压目录或用户选择的文件夹中定位含 wenhuo-book.json 的书稿工程根目录（最多向下 4 层） */
function locateProjectRoot(dir) {
  const root = path.resolve(dir);
  const queue = [{ dir: root, depth: 0 }];
  const seen = new Set();
  while (queue.length) {
    const { dir: cur, depth } = queue.shift();
    if (seen.has(cur)) continue;
    seen.add(cur);
    if (fs.existsSync(path.join(cur, AI_TEMPLATE_MANIFEST))) return cur;
    if (depth >= 4) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(cur, { withFileTypes: true });
    } catch (_) {
      entries = [];
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name === '__MACOSX' || entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.meta') {
        continue;
      }
      queue.push({ dir: path.join(cur, entry.name), depth: depth + 1 });
    }
  }
  return '';
}

/** 卡片清单是否只有注释/分隔线、没有任何卡片内容 */
function isEmptyCardMarkdown(text) {
  return !normalizeNewlines(text)
    .split('\n')
    .some((line) => {
      const t = line.trim();
      if (!t) return false;
      if (/^(#|\/\/|>)/.test(t)) return false;
      if (/^-{3,}$/.test(t)) return false;
      return true;
    });
}

module.exports = {
  AI_TEMPLATE_KIND,
  AI_TEMPLATE_SCHEMA,
  AI_TEMPLATE_DIR_NAME,
  AI_TEMPLATE_ROOT,
  AI_TEMPLATE_MANIFEST,
  AI_TEMPLATE_README,
  AI_TEMPLATE_PROMPT_FILE,
  AI_CARD_LIST_FILE,
  AI_CARD_TYPES_FILE,
  MAX_VOLUMES,
  MAX_CHAPTERS,
  MAX_INSPIRATIONS,
  assertSafeRelPath,
  listTemplateEntries,
  readAiTemplatePrompt,
  normalizeManifest,
  parseBundle,
  writeBundleFiles,
  locateProjectRoot,
  isEmptyCardMarkdown,
};