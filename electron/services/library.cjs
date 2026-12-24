/**
 * 全局书库服务：全局 sqlite、设置、书稿注册表、检索替换、导出、备份与辅助文件
 * 全局库只保存“书稿目录在哪里”和软件设置；每本书自己的元数据在书稿 .meta/book.sqlite。
 * 服务需求：REQ-001 → REQ-017、REQ-034、REQ-036、REQ-037、REQ-040 → REQ-044、REQ-046 → REQ-048、REQ-055、REQ-057、REQ-062、REQ-064、REQ-065、REQ-066、REQ-068、REQ-069、REQ-070、REQ-071、REQ-072、REQ-074、REQ-075；对应功能：FEAT-003 → FEAT-005、FEAT-007、FEAT-009、FEAT-026、FEAT-028、FEAT-029、FEAT-031 → FEAT-035、FEAT-037、FEAT-038、FEAT-044、FEAT-049、FEAT-051、FEAT-052、FEAT-053、FEAT-055、FEAT-056、FEAT-057、FEAT-058、FEAT-059、FEAT-061、FEAT-062；依据：ADR-0005、ADR-0006、ADR-0007、ADR-0008、ADR-0009、ADR-0011、ADR-0012、ADR-0013、ADR-0014、ADR-0015、ADR-0019、ADR-0021
 */
'use strict';

const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const {
  GLOBAL_SCHEMA_VERSION,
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
const { countWords, decodeBuffer, txtToMarkdown, normalizeTags, escapeHtml, markdownToPlainText, markdownToHtml } = require('./text.cjs');
const { BookStore, pad } = require('./bookStore.cjs');
const { WritingStatsStore, localDateKey } = require('./stats.cjs');
const {
  normalizeFieldList,
  normalizeTypes,
  defaultCardTypes,
  cleanText,
  parseCardTemplate,
  TYPE_NAME_MAX,
  CARD_TITLE_MAX,
  BATCH_MAX,
} = require('./cards.cjs');
const {
  AI_TEMPLATE_DIR_NAME,
  AI_TEMPLATE_MANIFEST,
  AI_CARD_LIST_FILE,
  AI_CARD_TYPES_FILE,
  listTemplateEntries,
  normalizeManifest,
  parseBundle,
  writeBundleFiles,
  locateProjectRoot,
  isEmptyCardMarkdown,
} = require('./aiTemplate.cjs');

const CARD_TYPES_FILE = '_types.json';

const DEFAULT_SHORTCUTS = {
  'new-book': 'Ctrl+N',
  'open-help': 'F1',
  'open-command': 'Ctrl+K',
  'open-replace': 'Ctrl+Shift+F',
  'toggle-source': 'Ctrl+Shift+M',
  'toggle-focus': 'Ctrl+Alt+F',
  'toggle-left': 'Ctrl+Alt+L',
  'toggle-right': 'Ctrl+Alt+R',
  'manual-snapshot': 'Ctrl+Alt+S',
  'open-export': 'Ctrl+Alt+E',
  'open-settings': 'Ctrl+,',
  'next-chapter': 'Alt+ArrowDown',
  'prev-chapter': 'Alt+ArrowUp',
  'new-chapter': 'Ctrl+Alt+N',
  'new-volume': 'Ctrl+Alt+Shift+N',
  'back-shelf': 'Ctrl+Alt+Q',
  'save-now': 'Ctrl+S',
};

const DEFAULT_SETTINGS = {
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
  shortcuts: DEFAULT_SHORTCUTS,
  autoBackup: {
    enabled: false,
    intervalMinutes: 30,
    retention: 7,
  },
  dailyGoal: 2000,
};

const THEMES = new Set(['ember', 'parchment', 'ink', 'mist']);
const FULL_BACKUP_KIND = 'wenhuo-full-backup';
const FULL_BACKUP_SCHEMA = 1;
const MAX_ARCHIVE_ENTRIES = 100000;
const MAX_ARCHIVE_BYTES = 4 * 1024 * 1024 * 1024;

function isPlainObject(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function safeZipEntryPath(destDir, entryName) {
  const normalized = String(entryName || '').replace(/\\/g, '/').replace(/\/+$/g, '');
  if (!normalized) return '';
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    throw new Error(`数据包含有不安全的绝对路径：${entryName}`);
  }
  const parts = normalized.split('/');
  if (parts.some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`数据包含有不安全的相对路径：${entryName}`);
  }
  const abs = path.resolve(destDir, normalized);
  const base = path.resolve(destDir);
  if (abs !== base && !abs.startsWith(base + path.sep)) {
    throw new Error(`数据包路径越出解压目录：${entryName}`);
  }
  return abs;
}

function extractZipSafely(zipFile, destDir) {
  const zip = new AdmZip(zipFile);
  const entries = zip.getEntries();
  if (entries.length > MAX_ARCHIVE_ENTRIES) throw new Error('数据包文件数量过多，已拒绝导入');
  let totalBytes = 0;
  for (const entry of entries) {
    const size = Number(entry.header && entry.header.size) || 0;
    totalBytes += size;
    if (totalBytes > MAX_ARCHIVE_BYTES) throw new Error('数据包解压后体积过大，已拒绝导入');
    safeZipEntryPath(destDir, entry.entryName);
  }
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of entries) {
    const target = safeZipEntryPath(destDir, entry.entryName);
    if (!target) continue;
    if (entry.isDirectory) {
      fs.mkdirSync(target, { recursive: true });
    } else {
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, entry.getData());
    }
  }
}

function locateBackupRoot(dir) {
  if (fs.existsSync(path.join(dir, 'manifest.json'))) return dir;
  const subDirs = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dir, entry.name));
  for (const sub of subDirs) {
    if (fs.existsSync(path.join(sub, 'manifest.json'))) return sub;
  }
  return dir;
}

function copyDirRecursive(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const from = path.join(srcDir, entry.name);
    const to = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyDirRecursive(from, to);
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

function toPosix(rel) {
  return String(rel).split(path.sep).join('/');
}

function deepMerge(base, patch) {
  if (!isPlainObject(patch)) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (isPlainObject(value) && isPlainObject(base[key])) out[key] = deepMerge(base[key], value);
    else out[key] = value;
  }
  return out;
}

function sanitizeFileName(name, fallback = '未命名书稿') {
  let value = String(name == null ? '' : name)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
    .slice(0, 60)
    .replace(/[. ]+$/g, '');
  // Windows 保留设备名（CON/PRN/AUX/NUL/COM1-9/LPT1-9，含带扩展名写法）无法建文件夹，追加下划线规避
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(value)) value = `${value}_`;
  return value || fallback;
}

/**
 * 读取书稿文件夹内 .meta/book.sqlite 的真实书稿编号（book_info.id）。
 * 只读打开，用于校正全局登记表编号失配；文件缺失或损坏时抛错，由调用方决定保留或清理。
 * 服务需求：REQ-071；对应功能：FEAT-058；依据：ADR-0014
 */
async function readBookInfoIdFromFolder(folderPath) {
  const dbFile = path.join(folderPath, '.meta', 'book.sqlite');
  const db = await loadDatabaseFile(dbFile);
  try {
    const row = queryOne(db, 'SELECT id FROM book_info LIMIT 1');
    return row && typeof row.id === 'string' ? row.id.trim() : '';
  } finally {
    try {
      db.close();
    } catch (_) {
      // ignore
    }
  }
}

function pathKey(folderPath) {
  const resolved = path.resolve(String(folderPath || ''));
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * 重名自动序号：第一个保持原名，第二个起在末尾追加三位序号 002、003、004…
 * 服务需求：REQ-070；对应功能：FEAT-057；依据：ADR-0013
 */
function duplicateOrdinalSuffix(n) {
  return String(Math.max(2, Math.floor(Number(n) || 2))).padStart(3, '0');
}

function uniqueFolderPath(parentDir, baseName) {
  fs.mkdirSync(parentDir, { recursive: true });
  let candidate = path.join(parentDir, baseName);
  let n = 2;
  while (fs.existsSync(candidate)) {
    candidate = path.join(parentDir, `${baseName}${duplicateOrdinalSuffix(n)}`);
    n += 1;
  }
  return candidate;
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegex(query, options = {}) {
  const raw = String(query == null ? '' : query);
  if (!raw) throw new Error('检索内容不能为空');
  const source = options.isRegex ? raw : escapeRegExp(raw);
  try {
    return new RegExp(source, options.caseSensitive ? 'g' : 'gi');
  } catch (err) {
    throw new Error(`正则表达式无效：${err.message}`);
  }
}

function safeJsonRead(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return fallback;
  }
}

// ---------- V1.16.0 导出中心：设定资料 / 全部内容 ZIP / DOCX 辅助 ----------

function cardFieldsMarkdown(card) {
  const fields = Array.isArray(card && card.fields)
    ? card.fields.filter((f) => f && (String(f.key || '').trim() || String(f.value || '').trim()))
    : [];
  if (!fields.length) return '（暂无字段）\n';
  const lines = [];
  for (const field of fields) {
    const key = String(field.key || '备注').trim() || '备注';
    const value = String(field.value || '').trim();
    const valueLines = value.split(/\r?\n/);
    if (valueLines.length <= 1) {
      lines.push(`- **${key}**：${value}`);
    } else {
      lines.push(`- **${key}**：${valueLines[0]}`);
      for (let i = 1; i < valueLines.length; i += 1) lines.push(`  ${valueLines[i]}`);
    }
  }
  return lines.join('\n') + '\n';
}

/**
 * 按类型顺序整理设定卡片：类型取自 _types.json（order 升序），卡片按 order 升序、更新更晚在前。
 * typeNames 未传时导出全部类型；传空数组视为无效选择。
 */
function buildSettingsGroups(aux, typeNames) {
  const cards = Array.isArray(aux && aux.cards) ? aux.cards : [];
  const types = Array.isArray(aux && aux.cardTypes) ? [...aux.cardTypes] : [];
  types.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
  const byKind = new Map();
  for (const card of cards) {
    const kind = String((card && card.kind) || '未分类');
    if (!byKind.has(kind)) byKind.set(kind, []);
    byKind.get(kind).push(card);
  }
  for (const kind of byKind.keys()) {
    if (!types.some((t) => t.name === kind)) types.push({ name: kind, fields: [], order: types.length });
  }
  const selected = Array.isArray(typeNames) ? new Set(typeNames.map(String)) : null;
  if (selected && selected.size === 0) throw new Error('请至少选择一个设定类型');
  const groups = [];
  for (const type of types) {
    if (selected && !selected.has(type.name)) continue;
    const list = (byKind.get(type.name) || []).slice();
    if (!list.length) continue;
    list.sort((a, b) => {
      const ao = a.order != null && Number.isFinite(Number(a.order)) ? Number(a.order) : Number.POSITIVE_INFINITY;
      const bo = b.order != null && Number.isFinite(Number(b.order)) ? Number(b.order) : Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return (
        String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) ||
        String(a.id || '').localeCompare(String(b.id || ''))
      );
    });
    groups.push({ name: type.name, fields: Array.isArray(type.fields) ? type.fields : [], cards: list });
  }
  return groups;
}

function cleanHeadingText(value, fallback) {
  const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return text || fallback;
}

function buildSettingsMarkdown(bookName, groups) {
  const total = groups.reduce((n, g) => n + g.cards.length, 0);
  const lines = [`# ${bookName} · 设定资料`, '', `> 共 ${groups.length} 个设定类型 · ${total} 张卡片`, ''];
  for (const group of groups) {
    lines.push(`## ${cleanHeadingText(group.name, '未分类')}（${group.cards.length} 张）`, '');
    for (const card of group.cards) {
      lines.push(`### ${cleanHeadingText(card.title, '未命名卡片')}`, '');
      lines.push(cardFieldsMarkdown(card).trimEnd(), '');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function sortInspirationsForExport(inspirations) {
  return [...(Array.isArray(inspirations) ? inspirations : [])].sort((a, b) => {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  });
}

function buildInspirationsMarkdown(bookName, inspirations) {
  const list = sortInspirationsForExport(inspirations);
  const lines = [`# ${bookName} · 灵感碎片`, '', `> 共 ${list.length} 条`, ''];
  list.forEach((item, idx) => {
    lines.push(`## 灵感 ${idx + 1}${item.pinned ? '（置顶）' : ''}`, '');
    lines.push(String(item.text || '').trim() || '（空）', '');
  });
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

function buildInspirationsSections(inspirations) {
  const list = sortInspirationsForExport(inspirations);
  return [
    {
      label: '灵感碎片',
      volumeOutline: '',
      chapters: list.map((item, idx) => ({
        label: `灵感 ${idx + 1}${item.pinned ? '（置顶）' : ''}`,
        body: String(item.text || '').trim() || '（空）',
      })),
    },
  ];
}

function buildSimpleHtmlDocument(docTitle, markdown) {
  const css = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #efe6d6; color: #3a2c20; font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", SimSun, serif; font-size: 18px; line-height: 1.95; }
main { max-width: 760px; margin: 0 auto; padding: 48px 32px 80px; background: #fffaf0; box-shadow: 0 12px 40px rgba(70, 45, 20, 0.12); }
h1 { margin: 1.7em 0 0.8em; padding-bottom: 0.35em; border-bottom: 1px solid #d9c8ae; font-size: 1.65em; letter-spacing: 0.04em; }
h1:first-child { margin-top: 0; }
h2 { margin: 1.4em 0 0.7em; font-size: 1.3em; letter-spacing: 0.03em; }
h3, h4 { margin: 1.3em 0 0.6em; font-size: 1.12em; }
p { margin: 0 0 0.9em; text-indent: 2em; }
blockquote { margin: 1em 0; padding: 0.2em 0 0.2em 1em; border-left: 3px solid #c89b68; color: #6b5642; }
blockquote p { text-indent: 0; }
ul, ol { margin: 0 0 1.1em; padding-left: 1.5em; }
li { margin: 0.25em 0; }
li p { text-indent: 0; }
pre { padding: 14px 16px; overflow-x: auto; background: #f4ead9; border-radius: 8px; line-height: 1.65; text-indent: 0; }
code { font-family: Consolas, "Courier New", monospace; font-size: 0.88em; }
a { color: #a45a2a; }
hr { width: 36%; margin: 2em auto; border: none; border-top: 1px solid #cbb89c; }
`;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(docTitle)}</title>
<style>${css}</style>
</head>
<body>
<main>
${markdownToHtml(markdown)}
</main>
</body>
</html>
`;
}

function buildEpubBuffer({ title, identifier, sections, isOutline = false }) {
  const epubSections = sections.filter((s) => s.chapters.length || (isOutline && s.volumeOutline));
  if (!epubSections.length) {
    throw new Error(isOutline ? '所选范围内还没有大纲，无法导出 EPUB' : '所选范围内还没有正文，无法导出 EPUB');
  }
  const chapterFiles = [];
  const navGroups = [];
  let seq = 0;
  for (const section of epubSections) {
    const navItems = [];
    const buildPage = (pageTitle, bodyHtml, fallbackText) => {
      const markdownHtml = bodyHtml || `<p class="empty">${fallbackText}</p>`;
      return `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN" lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(pageTitle)}</title>
<link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
<p class="volume-label">${escapeHtml(section.label)}</p>
<h1 class="chapter-title">${escapeHtml(pageTitle)}</h1>
<div class="chapter-body">
${markdownHtml}
</div>
</body>
</html>
`;
    };
    if (isOutline && section.volumeOutline) {
      seq += 1;
      const fileBase = `chap-${String(seq).padStart(3, '0')}`;
      const fileName = `${fileBase}.xhtml`;
      chapterFiles.push({
        id: fileBase,
        fileName,
        xhtml: buildPage('卷纲', markdownToHtml(section.volumeOutline), '（本卷暂无卷纲）'),
      });
      navItems.push(`<li><a href="${fileName}">卷纲</a></li>`);
    }
    for (const c of section.chapters) {
      seq += 1;
      const fileBase = `chap-${String(seq).padStart(3, '0')}`;
      const fileName = `${fileBase}.xhtml`;
      const inner = c.body
        ? markdownToHtml(c.body)
        : `<p class="empty">${isOutline ? '（本章暂无章纲）' : '（本章暂无正文）'}</p>`;
      chapterFiles.push({
        id: fileBase,
        fileName,
        xhtml: buildPage(c.label, inner, isOutline ? '（本章暂无章纲）' : '（本章暂无正文）'),
      });
      navItems.push(`<li><a href="${fileName}">${escapeHtml(c.label)}</a></li>`);
    }
    navGroups.push(`<li><span>${escapeHtml(section.label)}</span><ol>${navItems.join('')}</ol></li>`);
  }
  const navXhtml = `<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="zh-CN" lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>目录</title>
<link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
<nav epub:type="toc" id="toc">
<h1>目录</h1>
<ol>${navGroups.join('')}</ol>
</nav>
</body>
</html>
`;
  const modified = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const manifestItems = [
    '<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>',
    '<item id="css" href="style.css" media-type="text/css"/>',
    ...chapterFiles.map((f) => `<item id="${f.id}" href="${f.fileName}" media-type="application/xhtml+xml"/>`),
  ].join('\n    ');
  const spineItems = chapterFiles.map((f) => `<itemref idref="${f.id}"/>`).join('\n    ');
  const contentOpf = `<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="pub-id" xml:lang="zh-CN">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="pub-id">${escapeHtml(identifier)}</dc:identifier>
    <dc:title>${escapeHtml(title)}</dc:title>
    <dc:language>zh-CN</dc:language>
    <meta property="dcterms:modified">${modified}</meta>
  </metadata>
  <manifest>
    ${manifestItems}
  </manifest>
  <spine>
    ${spineItems}
  </spine>
</package>
`;
  const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
`;
  const styleCss = `body { margin: 0; padding: 0; font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", SimSun, serif; line-height: 1.95; color: #33261b; }
.volume-label { margin: 0 0 0.4em; font-size: 0.82em; letter-spacing: 0.08em; color: #8a7460; }
.chapter-title { margin: 0 0 1.1em; padding-bottom: 0.4em; border-bottom: 1px solid #d9c8ae; font-size: 1.5em; line-height: 1.4; letter-spacing: 0.03em; }
.chapter-body p { margin: 0 0 0.85em; text-indent: 2em; }
.chapter-body h1, .chapter-body h2, .chapter-body h3, .chapter-body h4 { line-height: 1.45; margin: 1.3em 0 0.6em; text-indent: 0; }
.chapter-body blockquote { margin: 1em 0; padding: 0.2em 0 0.2em 1em; border-left: 2px solid #c89b68; color: #6b5642; }
.chapter-body blockquote p { text-indent: 0; }
.chapter-body pre { padding: 12px 14px; background: #f4ead9; border-radius: 6px; overflow-x: auto; text-indent: 0; }
.chapter-body code { font-family: monospace; font-size: 0.88em; }
.chapter-body a { color: #a45a2a; }
.chapter-body hr { width: 36%; margin: 1.8em auto; border: none; border-top: 1px solid #cbb89c; }
.chapter-body ul, .chapter-body ol { padding-left: 1.6em; }
.chapter-body li p { text-indent: 0; }
.empty { color: #8a7a67; text-indent: 0; }
${isOutline ? '.chapter-body p { text-indent: 0; }' : ''}
`;
  const zip = new AdmZip(null, { noSort: true });
  zip.addFile('mimetype', Buffer.from('application/epub+zip', 'utf8'));
  const mimeEntry = zip.getEntry('mimetype');
  if (mimeEntry) mimeEntry.header.method = 0;
  zip.addFile('META-INF/container.xml', Buffer.from(containerXml, 'utf8'));
  zip.addFile('OEBPS/content.opf', Buffer.from(contentOpf, 'utf8'));
  zip.addFile('OEBPS/nav.xhtml', Buffer.from(navXhtml, 'utf8'));
  zip.addFile('OEBPS/style.css', Buffer.from(styleCss, 'utf8'));
  chapterFiles.forEach((f) => zip.addFile(`OEBPS/${f.fileName}`, Buffer.from(f.xhtml, 'utf8')));
  return zip.toBuffer();
}

function docxInlineRuns(raw) {
  let text = String(raw == null ? '' : raw);
  text = text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1');
  const runs = [];
  const re = /\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\n]+)\*|_([^_\n]+)_/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) runs.push({ text: text.slice(last, m.index), bold: false, italic: false });
    if (m[1] || m[2]) runs.push({ text: m[1] || m[2], bold: true, italic: false });
    else runs.push({ text: m[3] || m[4], bold: false, italic: true });
    last = re.lastIndex;
  }
  if (last < text.length) runs.push({ text: text.slice(last), bold: false, italic: false });
  return runs.length ? runs : [{ text: '', bold: false, italic: false }];
}

function docxRunXml(text, opts = {}) {
  const props = [];
  if (opts.bold) props.push('<w:b/>');
  if (opts.italic) props.push('<w:i/>');
  const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${escapeHtml(text)}</w:t></w:r>`;
}

function docxParagraphXml(raw, style = 'Normal') {
  const runs = docxInlineRuns(raw);
  const pPr = style && style !== 'Normal' ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : '';
  return `<w:p>${pPr}${runs.map((r) => docxRunXml(r.text, r)).join('')}</w:p>`;
}

function markdownToDocxXml(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let inCode = false;
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (/^```/.test(trimmed)) {
      inCode = !inCode;
      continue;
    }
    if (!trimmed) continue;
    if (inCode) {
      out.push(docxParagraphXml(rawLine, 'Code'));
      continue;
    }
    const hm = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (hm) {
      const level = Math.min(hm[1].length, 3);
      out.push(docxParagraphXml(hm[2], level === 1 ? 'Heading1' : level === 2 ? 'Heading2' : 'Heading3'));
      continue;
    }
    if (/^>\s?/.test(trimmed)) {
      out.push(docxParagraphXml(trimmed.replace(/^>\s?/, ''), 'Quote'));
      continue;
    }
    if (/^([-*+]|\d+\.)\s+/.test(trimmed)) {
      out.push(docxParagraphXml(trimmed.replace(/^([-*+]|\d+\.)\s+/, '· '), 'Normal'));
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push(docxParagraphXml('— — —', 'Normal'));
      continue;
    }
    out.push(docxParagraphXml(trimmed, 'Normal'));
  }
  if (!out.length) out.push(docxParagraphXml('（暂无内容）', 'Normal'));
  return out.join('');
}

/**
 * 生成最小但结构完整的 WordprocessingML (.docx) 包，供作者投稿或二次排版。
 * 使用已有 adm-zip，不引入额外依赖，完全离线。
 */
function buildDocxBuffer(title, markdown) {
  const body = markdownToDocxXml(markdown);
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
${body}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>
</w:body>
</w:document>
`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="SimSun" w:hAnsi="SimSun" w:eastAsia="宋体"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:line="360" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="360" w:after="180"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="300" w:after="140"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="30"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:before="240" w:after="120"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:ind w:left="420"/></w:pPr><w:rPr><w:i/><w:color w:val="6B5642"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F4EAD9"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:eastAsia="宋体"/><w:sz w:val="20"/></w:rPr></w:style>
</w:styles>
`;
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>
`;
  const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>
`;
  const zip = new AdmZip(null, { noSort: true });
  zip.addFile('[Content_Types].xml', Buffer.from(contentTypes, 'utf8'));
  zip.addFile('_rels/.rels', Buffer.from(rootRels, 'utf8'));
  zip.addFile('word/document.xml', Buffer.from(documentXml, 'utf8'));
  zip.addFile('word/styles.xml', Buffer.from(stylesXml, 'utf8'));
  zip.addFile('word/_rels/document.xml.rels', Buffer.from(docRels, 'utf8'));
  void title;
  return zip.toBuffer();
}

class Library {
  constructor({ userDataDir, defaultBooksDir }) {
    if (!userDataDir) throw new Error('缺少 userDataDir');
    this.userDataDir = userDataDir;
    this.defaultBooksDir = defaultBooksDir || path.join(userDataDir, '书稿');
    this.globalDbFile = path.join(userDataDir, 'library.sqlite');
    this.db = null;
    this.settings = null;
    this.cache = new Map(); // bookId -> { folderPath, store }
    this._cardsCache = new Map(); // bookId -> { dir, files: Map<文件名, {mtimeMs,size,ctimeMs,card}> }
    this._verifyCache = new Map(); // folderPathKey -> { mtimeMs,size,ctimeMs,ok,id,message }
    this._statsSummaryCache = new Map(); // bookId -> { folderPath, mtimeMs, size, ctimeMs, summary }（ADR-0019 轻量统计缓存）
    this.autoBackupTimer = null;
    this.autoBackupErrorHandler = null;
    this.stats = new WritingStatsStore({ userDataDir: this.userDataDir });
  }

  async init() {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    let db;
    let needsPersist = false;
    if (fs.existsSync(this.globalDbFile)) {
      db = await loadDatabaseFile(this.globalDbFile);
    } else {
      db = await createEmptyDatabase('global');
      needsPersist = true;
    }
    const version = readSchemaVersion(db);
    if (version > GLOBAL_SCHEMA_VERSION) {
      db.close();
      const err = new Error(`全局书库数据库版本 ${version} 高于当前软件支持版本 ${GLOBAL_SCHEMA_VERSION}`);
      err.code = 'SCHEMA_TOO_NEW';
      throw err;
    }
    runMigrations(db, 'global', {
      beforeUpgrade: (fromVersion) => {
        const backupDir = path.join(this.userDataDir, 'database-backups');
        fs.mkdirSync(backupDir, { recursive: true });
        fs.copyFileSync(
          this.globalDbFile,
          path.join(backupDir, `library-v${fromVersion}-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`)
        );
      },
    });
    if (version !== GLOBAL_SCHEMA_VERSION) needsPersist = true;
    this.db = db;
    if (needsPersist) this._persistGlobal();
    this.settings = this._loadSettings();
    return this;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.stopAutoBackup();
    for (const item of this.cache.values()) {
      try {
        item.store.close();
      } catch (_) {
        // ignore
      }
    }
    this.cache.clear();
    this._cardsCache.clear();
    this._verifyCache.clear();
    this._statsSummaryCache.clear();
    try {
      if (this.db) this.db.close();
    } catch (_) {
      // ignore
    }
    this.db = null;
  }

  _persistGlobal() {
    persistDatabase(this.db, this.globalDbFile);
  }

  _loadSettings() {
    const row = queryOne(this.db, "SELECT value FROM app_settings WHERE key = 'settings'");
    let stored = {};
    if (row) {
      try {
        stored = JSON.parse(row.value) || {};
      } catch (_) {
        stored = {};
      }
    }
    return this._normalizeSettings(deepMerge(DEFAULT_SETTINGS, stored));
  }

  _normalizeSettings(raw) {
    const settings = deepMerge(DEFAULT_SETTINGS, raw || {});
    if (settings.theme === 'paper') settings.theme = 'parchment';
    if (!THEMES.has(settings.theme)) settings.theme = DEFAULT_SETTINGS.theme;
    if (!['card', 'list'].includes(settings.shelfView)) settings.shelfView = 'card';
    settings.fontSize = Math.min(30, Math.max(12, Number(settings.fontSize) || DEFAULT_SETTINGS.fontSize));
    settings.fontWeight = [300, 400, 500, 600, 700].includes(Number(settings.fontWeight))
      ? Number(settings.fontWeight)
      : DEFAULT_SETTINGS.fontWeight;
    settings.lineHeight = Math.min(2.6, Math.max(1.4, Number(settings.lineHeight) || DEFAULT_SETTINGS.lineHeight));
    settings.pageMargin = Math.min(180, Math.max(16, Number(settings.pageMargin) || DEFAULT_SETTINGS.pageMargin));
    settings.editorWidth = Math.min(1000, Math.max(520, Number(settings.editorWidth) || DEFAULT_SETTINGS.editorWidth));
    settings.dailyGoal = Math.min(20000, Math.max(0, Math.round(Number(settings.dailyGoal) || 0)));
    const shortcuts = { ...DEFAULT_SHORTCUTS };
    if (isPlainObject(raw && raw.shortcuts)) {
      for (const key of Object.keys(DEFAULT_SHORTCUTS)) {
        if (typeof raw.shortcuts[key] === 'string' && raw.shortcuts[key].trim()) shortcuts[key] = raw.shortcuts[key].trim();
        else if (raw.shortcuts[key] === '') shortcuts[key] = '';
      }
    }
    settings.shortcuts = shortcuts;
    settings.autoBackup = {
      enabled: !!(settings.autoBackup && settings.autoBackup.enabled),
      intervalMinutes: [15, 30, 60, 120, 240].includes(Number(settings.autoBackup && settings.autoBackup.intervalMinutes))
        ? Number(settings.autoBackup.intervalMinutes)
        : 30,
      retention: Math.min(50, Math.max(1, Number(settings.autoBackup && settings.autoBackup.retention) || 7)),
    };
    settings.defaultSaveDir = String(settings.defaultSaveDir || '');
    settings.lastOpenedBookId = String(settings.lastOpenedBookId || '');
    settings.fontFamily = String(settings.fontFamily || DEFAULT_SETTINGS.fontFamily);
    settings.fontFamilyPreset = ['serif', 'sans', 'kai', 'custom'].includes(settings.fontFamilyPreset)
      ? settings.fontFamilyPreset
      : 'serif';
    return settings;
  }

  _writeSettingsRow() {
    run(
      this.db,
      "INSERT INTO app_settings (key, value) VALUES ('settings', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      [JSON.stringify(this.settings)]
    );
  }

  _saveSettings() {
    this._writeSettingsRow();
    this._persistGlobal();
  }

  getSettings() {
    return JSON.parse(JSON.stringify(this.settings));
  }

  // ---------- 本机写作统计（REQ-074 / FEAT-061 / ADR-0019） ----------

  /**
   * 汇总全部已登记书稿的当前正文总字数（排除回收站章、回收站卷、缺失或损坏书稿），
   * 并与写作统计台账的旧总字数基线对齐：总字数差值记入当日净写字数。
   * 删除书稿/章卷、删改正文都会让总字数减少，当日净写字数同步减少。
   */
  async getWritingStats() {
    const books = [];
    let totalWords = 0;
    for (const row of this._registryRows()) {
      if (!this._isBookRegistrationUsable(row.folder_path)) continue;
      try {
        const summary = await this._readStatsSummary(row);
        if (summary && summary.id && summary.id !== row.book_id) continue;
        books.push(summary);
        totalWords += Math.max(0, Number(summary.totalWords) || 0);
      } catch (_) {
        // 元数据损坏或无法读取的书稿不计入总字数，但保留登记供删除或从备份恢复
      }
    }
    let reconcileError = null;
    try {
      this.stats.reconcileTotal(totalWords);
    } catch (err) {
      reconcileError = err;
      console.warn('[stats] 对齐总字数失败：', err && err.message ? err.message : err);
    }
    const today = localDateKey();
    const todayEntry = this.stats.getDay(today);
    books.sort((a, b) => b.totalWords - a.totalWords || String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN'));
    return {
      today,
      todayWords: todayEntry.words,
      todaySeconds: todayEntry.seconds,
      totalWords,
      daily: this.stats.getDailyList(),
      books,
      reconcileError: reconcileError ? String(reconcileError.message || reconcileError) : '',
    };
  }

  addWritingSeconds(seconds) {
    const today = localDateKey();
    const entry = this.stats.addSeconds(seconds, today);
    return { date: today, todaySeconds: entry.seconds };
  }

  /** 把 V1.9.0 本机 localStorage 的今日字数迁入台账（仅当日无记录时生效一次） */
  async seedLegacyWritingWords(words) {
    const today = localDateKey();
    this.stats.seedDayIfEmpty(words, today);
    return this.getWritingStats();
  }

  updateSettings(partial) {
    const merged = deepMerge(this.settings, partial || {});
    this.settings = this._normalizeSettings(merged);
    this._saveSettings();
    this._scheduleAutoBackup();
    return this.getSettings();
  }

  // ---------- 书稿注册表与缓存 ----------

  _registryRows() {
    return queryAll(this.db, 'SELECT * FROM book_registry ORDER BY added_at ASC, book_id ASC');
  }

  _registryRow(bookId) {
    return queryOne(this.db, 'SELECT * FROM book_registry WHERE book_id = ?', [bookId]);
  }

  getRegistryEntry(bookId) {
    return this._registryRow(bookId);
  }

  _isBookRegistrationUsable(folderPath) {
    if (!folderPath) return false;
    try {
      return fs.existsSync(path.join(folderPath, '.meta', 'book.sqlite'));
    } catch (_) {
      return false;
    }
  }

  /**
   * 登记表自愈（REQ-071 / FEAT-058 / ADR-0014）：
   * 1. 文件夹或 .meta/book.sqlite 在外部被删除/移动 → 移除失效登记、关闭缓存、清掉指向它的「上次书稿」；
   * 2. 登记编号与书稿内部 book_info.id 不一致（旧版外部删夹后同路径重建遗留）→ 以书稿内部编号为准重绑；
   * 3. 「上次打开」指向已不存在的登记 → 清空。
   * 只改全局库登记表，不触碰磁盘上的任何书稿文件。
   */
  pruneStaleRegistry() {
    return this.reconcileRegistry();
  }

  async reconcileRegistry() {
    let removed = 0;
    let repaired = 0;
    let settingsChanged = false;
    for (const row of this._registryRows()) {
      const folderPath = String(row.folder_path || '');
      if (!this._isBookRegistrationUsable(folderPath)) {
        const prevLast = this.settings ? this.settings.lastOpenedBookId : '';
        this._dropRegistrationRow(row);
        if (this.settings && this.settings.lastOpenedBookId !== prevLast) settingsChanged = true;
        removed += 1;
        console.warn('[library] 已移除失效的书稿登记（文件夹或元数据不存在）：', folderPath);
        continue;
      }
      let actualId = '';
      try {
        actualId = await this._readInfoIdForRegistry(folderPath);
      } catch (err) {
        console.warn('[library] 书稿元数据无法读取，保留登记并在书架显示可删除占位卡片：', folderPath, err.message);
        continue;
      }
      if (!actualId) {
        console.warn('[library] 书稿元数据缺少 book_info，保留登记并在书架显示可删除占位卡片：', folderPath);
        continue;
      }
      if (actualId === row.book_id) continue;
      console.warn(`[library] 修复书稿登记编号失配：${row.book_id} → ${actualId}（${folderPath}）`);
      if (this.settings && this.settings.lastOpenedBookId === row.book_id) {
        this.settings.lastOpenedBookId = actualId;
        settingsChanged = true;
      }
      this._rekeyRegistration(row, actualId);
      repaired += 1;
    }
    if (this.settings && this.settings.lastOpenedBookId && !this._registryRow(this.settings.lastOpenedBookId)) {
      this.settings.lastOpenedBookId = '';
      settingsChanged = true;
    }
    if (removed || repaired || settingsChanged) {
      if (settingsChanged) this._writeSettingsRow();
      this._persistGlobal();
    }
    return { removed, repaired };
  }

  /**
   * 登记校验缓存：按 .meta/book.sqlite 的 mtime/size/ctime 判断是否变化，
   * 书架反复刷新时不再每次都用 sql.js 打开并解析每一本书稿数据库。
   * 服务需求：REQ-072；对应功能：FEAT-059；依据：ADR-0015
   */
  _fileSignature(filePath) {
    try {
      const st = fs.statSync(filePath);
      if (!st.isFile()) return null;
      return { mtimeMs: st.mtimeMs, size: st.size, ctimeMs: st.ctimeMs };
    } catch (_) {
      return null;
    }
  }

  async _readInfoIdForRegistry(folderPath) {
    const dbFile = path.join(folderPath, '.meta', 'book.sqlite');
    const sig = this._fileSignature(dbFile);
    if (!sig) throw new Error('书稿文件夹缺少 .meta/book.sqlite');
    const key = pathKey(folderPath);
    const cached = this._verifyCache.get(key);
    if (cached && cached.mtimeMs === sig.mtimeMs && cached.size === sig.size && cached.ctimeMs === sig.ctimeMs) {
      if (cached.ok) return cached.id;
      throw new Error(cached.message || '书稿元数据无法读取');
    }
    try {
      const id = await readBookInfoIdFromFolder(folderPath);
      this._verifyCache.set(key, { ...sig, ok: true, id });
      return id;
    } catch (err) {
      this._verifyCache.set(key, { ...sig, ok: false, message: err && err.message ? err.message : String(err) });
      throw err;
    }
  }

  _dropRegistrationRow(row) {
    if (row && row.folder_path) this._verifyCache.delete(pathKey(row.folder_path));
    this._closeCache(row.book_id);
    run(this.db, 'DELETE FROM book_registry WHERE book_id = ?', [row.book_id]);
    if (this.settings && this.settings.lastOpenedBookId === row.book_id) {
      this.settings.lastOpenedBookId = '';
    }
  }

  /**
   * 把一条登记改绑到书稿内部真实编号：清掉旧编号缓存、同一路径或同一编号上的冲突登记后重建登记行。
   * 服务需求：REQ-071；对应功能：FEAT-058；依据：ADR-0014
   */
  _rekeyRegistration(row, actualId) {
    const folderPath = row.folder_path;
    this._verifyCache.delete(pathKey(folderPath));
    const conflicts = queryAll(this.db, 'SELECT book_id FROM book_registry WHERE book_id = ? OR folder_path = ?', [
      actualId,
      folderPath,
    ]);
    for (const c of conflicts) this._closeCache(c.book_id);
    this._closeCache(row.book_id);
    this._closeCache(actualId);
    run(this.db, 'DELETE FROM book_registry WHERE book_id = ? OR folder_path = ?', [actualId, folderPath]);
    run(this.db, 'INSERT INTO book_registry (book_id, folder_path, added_at, last_opened_at) VALUES (?, ?, ?, ?)', [
      actualId,
      folderPath,
      row.added_at || nowIso(),
      row.last_opened_at || null,
    ]);
    if (this.settings && this.settings.lastOpenedBookId === row.book_id) this.settings.lastOpenedBookId = actualId;
  }

  _register(bookId, folderPath) {
    const now = nowIso();
    // 同一路径若残留其他编号的旧登记（旧版异常产物），以新书稿为准替换，避免 UNIQUE 约束导致开新书失败
    const byPath = queryOne(this.db, 'SELECT book_id FROM book_registry WHERE folder_path = ?', [folderPath]);
    if (byPath && byPath.book_id !== bookId) {
      this._closeCache(byPath.book_id);
      run(this.db, 'DELETE FROM book_registry WHERE book_id = ?', [byPath.book_id]);
      if (this.settings && this.settings.lastOpenedBookId === byPath.book_id) this.settings.lastOpenedBookId = '';
    }
    const existing = this._registryRow(bookId);
    if (existing) {
      run(this.db, 'UPDATE book_registry SET folder_path = ? WHERE book_id = ?', [folderPath, bookId]);
    } else {
      run(this.db, 'INSERT INTO book_registry (book_id, folder_path, added_at, last_opened_at) VALUES (?, ?, ?, ?)', [
        bookId,
        folderPath,
        now,
        null,
      ]);
    }
    this._persistGlobal();
  }

  _closeCache(bookId) {
    const item = this.cache.get(bookId);
    if (item) {
      try {
        item.store.close();
      } catch (_) {
        // ignore
      }
      this.cache.delete(bookId);
    }
    if (bookId) this._statsSummaryCache.delete(bookId);
  }

  /**
   * 读取单本书稿的轻量统计数据（编号、书名、归档、有效正文总字数）。
   * 当前已缓存书稿直接读内存；其它书稿按 book.sqlite 文件指纹复用摘要缓存，
   * 未命中时临时打开并在读取后立即关闭，避免为了总字数把全部书稿常驻内存。
   */
  async _readStatsSummary(row) {
    const dbFile = path.join(row.folder_path, '.meta', 'book.sqlite');
    const cachedEntry = this.cache.get(row.book_id);
    if (cachedEntry && cachedEntry.folderPath === row.folder_path && fs.existsSync(dbFile)) {
      return cachedEntry.store.getStatsSummary();
    }
    const sig = this._fileSignature(dbFile);
    if (!sig) throw new Error('书稿元数据文件不存在');
    const hit = this._statsSummaryCache.get(row.book_id);
    if (hit && hit.folderPath === row.folder_path && hit.mtimeMs === sig.mtimeMs && hit.size === sig.size && hit.ctimeMs === sig.ctimeMs) {
      return { ...hit.summary };
    }
    const store = await BookStore.open(row.folder_path);
    try {
      const summary = store.getStatsSummary();
      this._statsSummaryCache.set(row.book_id, {
        folderPath: row.folder_path,
        mtimeMs: sig.mtimeMs,
        size: sig.size,
        ctimeMs: sig.ctimeMs,
        summary: { ...summary },
      });
      return summary;
    } finally {
      try {
        store.close();
      } catch (_) {
        // ignore
      }
    }
  }

  /**
   * 删除/清理书稿登记：按编号与文件夹路径清除所有关联登记行、关闭缓存并清空指向它们的「上次打开」。
   * 登记不存在时也安全返回，绝不抛错——保证「点删除一定删得掉」。
   * 服务需求：REQ-071；对应功能：FEAT-058；依据：ADR-0014
   */
  forgetBook(bookId, folderPath = '') {
    const targets = new Set();
    if (bookId) targets.add(bookId);
    const key = folderPath ? pathKey(folderPath) : '';
    if (key) this._verifyCache.delete(key);
    for (const row of this._registryRows()) {
      if (row.book_id === bookId || (key && pathKey(row.folder_path) === key)) targets.add(row.book_id);
    }
    for (const row of this._registryRows()) {
      if (targets.has(row.book_id)) this._verifyCache.delete(pathKey(row.folder_path));
    }
    for (const id of targets) {
      this._closeCache(id);
      this._cardsCache.delete(id);
    }
    for (const id of targets) run(this.db, 'DELETE FROM book_registry WHERE book_id = ?', [id]);
    if (this.settings && targets.has(this.settings.lastOpenedBookId)) {
      this.settings.lastOpenedBookId = '';
      this._saveSettings();
    } else {
      this._persistGlobal();
    }
  }

  unregisterBook(bookId) {
    this.forgetBook(bookId, '');
  }

  async getBook(bookId) {
    const row = this._registryRow(bookId);
    if (!row) throw new Error('书稿不在书库中，可能已被移除');
    const cached = this.cache.get(bookId);
    if (cached && cached.folderPath === row.folder_path && fs.existsSync(path.join(row.folder_path, '.meta', 'book.sqlite'))) {
      return cached.store;
    }
    if (cached) this._closeCache(bookId);
    if (!fs.existsSync(row.folder_path)) {
      const err = new Error('书稿文件夹不存在，可能已被移动或删除');
      err.code = 'BOOK_FOLDER_MISSING';
      throw err;
    }
    const store = await BookStore.open(row.folder_path);
    const actualId = store.getInfoId();
    if (actualId && actualId !== bookId) {
      // 旧版遗留的登记编号失配：立即按书稿内部编号重绑，调用方刷新后即可正常打开
      try {
        store.close();
      } catch (_) {
        // ignore
      }
      this._rekeyRegistration(row, actualId);
      if (this.settings && this.settings.lastOpenedBookId === actualId) this._saveSettings();
      else this._persistGlobal();
      const err = new Error('书稿登记编号已自动修复，请刷新书架后重新打开');
      err.code = 'BOOK_ID_REKEYED';
      throw err;
    }
    this.cache.set(bookId, { folderPath: row.folder_path, store });
    return store;
  }

  _fallbackSummary(row, err) {
    const now = row.added_at || nowIso();
    return {
      id: row.book_id,
      title: path.basename(row.folder_path || '') || '未命名书稿',
      status: 'serializing',
      tags: [],
      template: 'long',
      archived: false,
      coverFile: null,
      coverDataUrl: null,
      createdAt: now,
      updatedAt: row.last_opened_at || now,
      lastEditedAt: row.last_opened_at || now,
      totalWords: 0,
      chapterCount: 0,
      volumeCount: 0,
      savedAt: '',
      folderPath: row.folder_path,
      broken: true,
      brokenReason: err && err.message ? err.message : '书稿元数据无法读取',
    };
  }

  async listBooks() {
    await this.reconcileRegistry();
    const result = [];
    for (const row of this._registryRows()) {
      if (!this._isBookRegistrationUsable(row.folder_path)) continue;
      try {
        const store = await this.getBook(row.book_id);
        result.push(store.getSummary());
      } catch (err) {
        // 元数据损坏的书稿不再静默隐藏：显示为可删除的占位卡片，避免卡在书库里既看不到也删不掉
        console.warn('[library] 书稿元数据无法读取，显示占位卡片供删除或修复：', row.folder_path, err.message);
        result.push(this._fallbackSummary(row, err));
      }
    }
    return result;
  }

  // ---------- 书稿生命周期 ----------

  async createBook(options = {}) {
    // 先修复/清理外部删除或旧版遗留的失效、失配登记，使同名书稿可以安全复用原文件夹名
    await this.reconcileRegistry();
    const title = String(options.title == null ? '' : options.title).trim();
    const baseDir = String(options.parentDir || this.settings.defaultSaveDir || this.defaultBooksDir);
    const parentDir = path.resolve(baseDir);
    let stat = null;
    try {
      stat = fs.statSync(parentDir);
    } catch (_) {
      stat = null;
    }
    if (stat && !stat.isDirectory()) throw new Error('保存路径不是文件夹');
    try {
      fs.mkdirSync(parentDir, { recursive: true });
    } catch (err) {
      throw new Error(`无法创建或访问书稿保存目录：${parentDir}（${err.message}）`);
    }
    const folderName = sanitizeFileName(title || '未命名书稿');
    const folderPath = uniqueFolderPath(parentDir, folderName);
    const bookId = createId('b');
    try {
      const store = await BookStore.create({
        folderPath,
        bookId,
        title,
        template: options.template === 'short' ? 'short' : 'long',
        coverSourcePath: options.coverSourcePath || null,
      });
      this.cache.set(bookId, { folderPath, store });
      this._register(bookId, folderPath);
      return await this.openBook(bookId);
    } catch (err) {
      // 任何一步失败都完整回滚，避免留下“文件夹已建但登记失败”的半成品卡住后续创建
      this._closeCache(bookId);
      let settingsChanged = false;
      try {
        run(this.db, 'DELETE FROM book_registry WHERE book_id = ?', [bookId]);
        if (this.settings && this.settings.lastOpenedBookId === bookId) {
          this.settings.lastOpenedBookId = '';
          settingsChanged = true;
        }
      } catch (_) {
        // ignore
      }
      try {
        if (settingsChanged) this._saveSettings();
        else this._persistGlobal();
      } catch (_) {
        // ignore
      }
      try {
        if (fs.existsSync(folderPath)) fs.rmSync(folderPath, { recursive: true, force: true });
      } catch (_) {
        // ignore
      }
      throw err;
    }
  }

  async openBook(bookId) {
    const row = this._registryRow(bookId);
    if (!row) throw new Error('书稿不在书库中');
    const store = await this.getBook(bookId);
    const state = store.getState();
    if (this.settings.lastOpenedBookId !== bookId) {
      this.settings.lastOpenedBookId = bookId;
      this._writeSettingsRow();
    }
    run(this.db, 'UPDATE book_registry SET last_opened_at = ? WHERE book_id = ?', [nowIso(), bookId]);
    // 「上次打开」与登记时间一次性落盘，避免每次打开书稿都整库序列化写两次
    this._persistGlobal();
    return state;
  }

  async updateBook(bookId, patch) {
    const store = await this.getBook(bookId);
    return store.updateInfo(patch || {});
  }

  async setBookCover(bookId, sourcePath) {
    const store = await this.getBook(bookId);
    return store.setCoverFromPath(sourcePath);
  }

  async importBookFolder(folderPath) {
    const abs = path.resolve(folderPath);
    const dbFile = path.join(abs, '.meta', 'book.sqlite');
    if (!fs.existsSync(dbFile)) throw new Error('所选文件夹不是文火书稿：缺少 .meta/book.sqlite');
    await this.reconcileRegistry();
    const store = await BookStore.open(abs);
    const state = store.getState();
    const bookId = state.info.id;
    const byPath = queryOne(this.db, 'SELECT book_id FROM book_registry WHERE folder_path = ?', [abs]);
    if (byPath && byPath.book_id !== bookId) {
      store.close();
      throw new Error('该文件夹已登记为另一本书稿，无法重复导入');
    }
    this._closeCache(bookId);
    this._register(bookId, abs);
    this.cache.set(bookId, { folderPath: abs, store });
    return this.openBook(bookId);
  }

  // ---------- 章节、卷、快照转发 ----------

  async createVolume(bookId) {
    return (await this.getBook(bookId)).createVolume();
  }

  async updateVolume(bookId, volumeId, patch) {
    return (await this.getBook(bookId)).updateVolume(volumeId, patch);
  }

  async moveVolume(bookId, volumeId, targetIndex) {
    return (await this.getBook(bookId)).moveVolume(volumeId, targetIndex);
  }

  async duplicateVolume(bookId, volumeId) {
    return (await this.getBook(bookId)).duplicateVolume(volumeId);
  }

  async deleteVolume(bookId, volumeId) {
    return (await this.getBook(bookId)).deleteVolume(volumeId);
  }

  async restoreVolume(bookId, volumeId) {
    return (await this.getBook(bookId)).restoreVolume(volumeId);
  }

  async purgeVolume(bookId, volumeId) {
    return (await this.getBook(bookId)).purgeVolume(volumeId);
  }

  async createChapter(bookId, volumeId) {
    return (await this.getBook(bookId)).createChapter(volumeId);
  }

  async updateChapter(bookId, chapterId, patch) {
    return (await this.getBook(bookId)).updateChapter(chapterId, patch);
  }

  async moveChapter(bookId, chapterId, targetVolumeId, targetIndex) {
    return (await this.getBook(bookId)).moveChapter(chapterId, targetVolumeId, targetIndex);
  }

  async duplicateChapter(bookId, chapterId) {
    return (await this.getBook(bookId)).duplicateChapter(chapterId);
  }

  async deleteChapter(bookId, chapterId) {
    return (await this.getBook(bookId)).deleteChapter(chapterId);
  }

  async restoreChapter(bookId, chapterId) {
    return (await this.getBook(bookId)).restoreChapter(chapterId);
  }

  async purgeChapter(bookId, chapterId) {
    return (await this.getBook(bookId)).purgeChapter(chapterId);
  }

  async readChapter(bookId, chapterId) {
    return (await this.getBook(bookId)).readChapter(chapterId);
  }

  async saveChapter(bookId, chapterId, markdown, wordCount) {
    return (await this.getBook(bookId)).saveChapter(chapterId, markdown, wordCount);
  }

  async readOutline(bookId, chapterId) {
    return (await this.getBook(bookId)).readOutline(chapterId);
  }

  async saveOutline(bookId, chapterId, markdown) {
    return (await this.getBook(bookId)).saveOutline(chapterId, markdown);
  }

  async readVolumeOutline(bookId, volumeId) {
    return (await this.getBook(bookId)).readVolumeOutline(volumeId);
  }

  async saveVolumeOutline(bookId, volumeId, markdown) {
    return (await this.getBook(bookId)).saveVolumeOutline(volumeId, markdown);
  }

  async createSnapshot(bookId, chapterId, markdown, reason = 'manual') {
    const store = await this.getBook(bookId);
    const snap = store.createSnapshot(chapterId, markdown, reason);
    persistDatabase(store.db, store.dbFile);
    return snap;
  }

  async listSnapshots(bookId, chapterId) {
    return (await this.getBook(bookId)).listSnapshots(chapterId);
  }

  async readSnapshot(bookId, snapshotId) {
    return (await this.getBook(bookId)).readSnapshot(snapshotId);
  }

  async restoreSnapshot(bookId, snapshotId) {
    return (await this.getBook(bookId)).restoreSnapshot(snapshotId);
  }

  async deleteSnapshot(bookId, snapshotId) {
    return (await this.getBook(bookId)).deleteSnapshot(snapshotId);
  }

  // ---------- 全书检索与替换 ----------

  async searchBook(bookId, query, options = {}) {
    const store = await this.getBook(bookId);
    const state = store.getState();
    const regex = buildRegex(query, options);
    const matches = [];
    let total = 0;
    const volumeMap = new Map(state.volumes.map((v, idx) => [v.id, { ...v, index: idx }]));
    const chaptersByVolume = new Map();
    for (const c of state.chapters) {
      if (!chaptersByVolume.has(c.volumeId)) chaptersByVolume.set(c.volumeId, []);
      chaptersByVolume.get(c.volumeId).push(c);
    }

    for (const chapter of state.chapters) {
      const raw = store.readRelative(chapter.contentPath);
      const lines = raw.split(/\r?\n/);
      const vol = volumeMap.get(chapter.volumeId);
      const volIdx = vol ? vol.index : 0;
      const siblings = chaptersByVolume.get(chapter.volumeId) || [];
      const chIdx = siblings.findIndex((c) => c.id === chapter.id);
      const volumeLabel = vol && vol.title ? vol.title : `第${volIdx + 1}卷`;
      const chapterLabel = chapter.title ? chapter.title : `第${chIdx + 1}章`;
      for (let lineNo = 0; lineNo < lines.length; lineNo += 1) {
        const line = lines[lineNo];
        regex.lastIndex = 0;
        let m;
        while ((m = regex.exec(line)) !== null) {
          if (m[0].length === 0) {
            regex.lastIndex += 1;
            if (regex.lastIndex > line.length) break;
            continue;
          }
          total += 1;
          if (matches.length < 400) {
            const start = m.index;
            const end = start + m[0].length;
            matches.push({
              chapterId: chapter.id,
              volumeId: chapter.volumeId,
              volumeLabel,
              chapterLabel,
              lineNumber: lineNo + 1,
              before: line.slice(Math.max(0, start - 28), start),
              matched: m[0],
              after: line.slice(end, end + 28),
              matchStart: start,
              matchEnd: end,
              lineText: line,
            });
          }
          if (total > 100000) break;
        }
      }
    }
    return { total, matches, truncated: total > matches.length };
  }

  async replaceBook(bookId, query, replacement, options = {}) {
    const store = await this.getBook(bookId);
    const regex = buildRegex(query, options);
    const replaceValue = String(replacement == null ? '' : replacement);
    const state = store.getState();
    let totalReplaced = 0;
    let changedChapters = 0;
    for (const chapter of state.chapters) {
      const oldContent = store.readRelative(chapter.contentPath);
      regex.lastIndex = 0;
      const count = (oldContent.match(regex) || []).length;
      if (!count) continue;
      const newContent = oldContent.replace(regex, options.isRegex ? replaceValue : () => replaceValue);
      if (newContent === oldContent) continue;
      if (oldContent.trim()) store.createSnapshot(chapter.id, oldContent, 'before-replace');
      store.saveChapter(chapter.id, newContent, countWords(newContent));
      totalReplaced += count;
      changedChapters += 1;
    }
    return { replaced: totalReplaced, changedChapters, state: store.getState() };
  }

  // ---------- 导出与备份 ----------

  async buildExport(bookId, options = {}) {
    const store = await this.getBook(bookId);
    const state = store.getState();
    const content =
      options.content === 'outline'
        ? 'outline'
        : options.content === 'settings'
          ? 'settings'
          : options.content === 'all'
            ? 'all'
            : 'book';
    const defaultDir = path.join(store.folderPath, '04_导出备份', '导出');
    if (content === 'settings') return this._buildSettingsExport(bookId, state, options, defaultDir);
    if (content === 'all') return this._buildAllExport(bookId, state, options, defaultDir);
    const fmt = ['md', 'txt', 'epub', 'html', 'docx'].includes(options.format) ? options.format : 'md';
    const scope = options.scope === 'volume' || options.scope === 'chapter' ? options.scope : 'book';
    const isOutline = content === 'outline';
    const chaptersByVolume = new Map();
    state.chapters.forEach((c) => {
      if (!chaptersByVolume.has(c.volumeId)) chaptersByVolume.set(c.volumeId, []);
      chaptersByVolume.get(c.volumeId).push(c);
    });
    const volumeLabelOf = (volume, idx) => (volume.title ? `第${idx + 1}卷 ${volume.title}` : `第${idx + 1}卷`);
    const chapterLabelOf = (chapter, idx) => (chapter.title ? `第${idx + 1}章 ${chapter.title}` : `第${idx + 1}章`);

    const volumeIds = Array.isArray(options.volumeIds) ? options.volumeIds.map(String).filter(Boolean) : [];
    if (scope === 'volume' && !volumeIds.length && options.volumeId) volumeIds.push(String(options.volumeId));
    const chapterIds = Array.isArray(options.chapterIds) ? options.chapterIds.map(String).filter(Boolean) : [];
    if (scope === 'volume' && !volumeIds.length) throw new Error('请至少选择一卷');
    if (scope === 'chapter' && !chapterIds.length) throw new Error('请至少选择一章');
    const selectedVolumeSet = new Set(volumeIds);
    const selectedChapterSet = new Set(chapterIds);

    const sections = [];
    state.volumes.forEach((volume, vIdx) => {
      if (scope === 'volume' && !selectedVolumeSet.has(volume.id)) return;
      const allChs = chaptersByVolume.get(volume.id) || [];
      const picked = [];
      allChs.forEach((chapter, cIdx) => {
        if (scope === 'chapter' && !selectedChapterSet.has(chapter.id)) return;
        const relPath = isOutline ? store._outlineRelFor(chapter.contentPath) : chapter.contentPath;
        const raw = fs.existsSync(store._abs(relPath)) ? fs.readFileSync(store._abs(relPath), 'utf8') : '';
        const body = raw.replace(/\r\n?/g, '\n').trim();
        if (isOutline && !body) return;
        picked.push({
          chapter,
          label: chapterLabelOf(chapter, cIdx),
          body,
        });
      });
      let volumeOutlineBody = '';
      if (isOutline && scope !== 'chapter') {
        const volOutlineAbs = store._abs(store._volumeOutlineRelFor(volume.folderName));
        volumeOutlineBody = fs.existsSync(volOutlineAbs)
          ? fs.readFileSync(volOutlineAbs, 'utf8').replace(/\r\n?/g, '\n').trim()
          : '';
      }
      if (isOutline) {
        if (!picked.length && !volumeOutlineBody) return;
      } else if (scope === 'chapter' && !picked.length) {
        return;
      }
      sections.push({
        volume,
        label: volumeLabelOf(volume, vIdx),
        volumeOutline: volumeOutlineBody,
        chapters: picked,
      });
    });
    if (isOutline && !sections.length) {
      throw new Error('所选范围内还没有大纲，请先在卷的「卷纲」或章节的「章纲」里写一点内容');
    }
    if (scope === 'volume' && !sections.length) throw new Error('所选卷不存在');
    if (scope === 'chapter' && !sections.length) throw new Error('所选章节不存在');

    const totalChapters = sections.reduce((n, s) => n + s.chapters.length, 0);
    const bookName = state.info.title || '未命名书稿';
    const scopeSuffix =
      scope === 'book'
        ? '全书'
        : scope === 'volume'
          ? sections.length === 1
            ? sections[0].label
            : `选卷${sections.length}卷`
          : totalChapters === 1
            ? sections[0].chapters[0].label
            : `选章${totalChapters}章`;
    const baseName = sanitizeFileName(`${bookName}-${scopeSuffix}${isOutline ? '大纲' : ''}`, '导出');
    const buildMarkdown = () => {
      const parts = sections.map((section) => {
        const lines = [isOutline ? `## ${section.label}` : `# ${section.label}`];
        if (isOutline && section.volumeOutline) {
          lines.push('### 卷纲');
          lines.push(section.volumeOutline);
        }
        section.chapters.forEach((c) => {
          lines.push(isOutline ? `### ${c.label}` : `## ${c.label}`);
          if (c.body) lines.push(c.body);
        });
        return lines.join('\n\n');
      });
      const header = isOutline ? `# ${bookName} · 大纲\n\n` : '';
      return header + parts.join('\n\n\n') + '\n';
    };

    if (fmt === 'md') {
      return {
        content: buildMarkdown(),
        suggestedName: `${baseName}.md`,
        defaultDir,
      };
    }

    if (fmt === 'txt') {
      const parts = sections.map((section) => {
        const lines = [section.label];
        if (isOutline && section.volumeOutline) {
          lines.push('卷纲');
          const plainOutline = markdownToPlainText(section.volumeOutline);
          if (plainOutline) lines.push(plainOutline);
        }
        section.chapters.forEach((c) => {
          lines.push(c.label);
          const plain = markdownToPlainText(c.body);
          if (plain) lines.push(plain);
        });
        return lines.join('\n\n');
      });
      const header = isOutline ? `${bookName} · 大纲\n\n\n` : '';
      return {
        content: header + parts.join('\n\n\n') + '\n',
        suggestedName: `${baseName}.txt`,
        defaultDir,
      };
    }

    if (fmt === 'html') {
      const css = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
body { margin: 0; background: #efe6d6; color: #3a2c20; font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", SimSun, serif; font-size: 18px; line-height: 1.95; }
main { max-width: 760px; margin: 0 auto; padding: 48px 32px 80px; background: #fffaf0; box-shadow: 0 12px 40px rgba(70, 45, 20, 0.12); }
h1 { margin: 1.7em 0 0.8em; padding-bottom: 0.35em; border-bottom: 1px solid #d9c8ae; font-size: 1.65em; letter-spacing: 0.04em; }
h1:first-child { margin-top: 0; }
h2 { margin: 1.4em 0 0.7em; font-size: 1.3em; letter-spacing: 0.03em; }
h3, h4 { margin: 1.3em 0 0.6em; font-size: 1.12em; }
p { margin: 0 0 0.9em; text-indent: 2em; }
blockquote { margin: 1em 0; padding: 0.2em 0 0.2em 1em; border-left: 3px solid #c89b68; color: #6b5642; }
blockquote p { text-indent: 0; }
pre { padding: 14px 16px; overflow-x: auto; background: #f4ead9; border-radius: 8px; line-height: 1.65; text-indent: 0; }
code { font-family: Consolas, "Courier New", monospace; font-size: 0.88em; }
a { color: #a45a2a; }
hr { width: 36%; margin: 2em auto; border: none; border-top: 1px solid #cbb89c; }
.empty { color: #8a7a67; }
article.outline p, article.volume-outline p { text-indent: 0; }
article.outline h3, article.volume-outline h3 { margin: 1.4em 0 0.7em; font-size: 1.15em; letter-spacing: 0.02em; }
article.volume-outline { padding-bottom: 0.4em; border-bottom: 1px dashed #d9c8ae; margin-bottom: 0.4em; }
`;
      const body = sections
        .map((section) => {
          if (isOutline) {
            const volumeOutline = section.volumeOutline
              ? `<article class="chapter volume-outline">\n<h3>卷纲</h3>\n${markdownToHtml(section.volumeOutline)}\n</article>\n`
              : '';
            const chapters = section.chapters
              .map(
                (c) =>
                  `<article class="chapter outline">\n<h3>${escapeHtml(c.label)}</h3>\n${markdownToHtml(c.body)}\n</article>`
              )
              .join('\n');
            return `<section class="volume">\n<h2>${escapeHtml(section.label)}</h2>\n${volumeOutline}${chapters}\n</section>`;
          }
          const chapters = section.chapters
            .map((c) => {
              const inner = c.body ? markdownToHtml(c.body) : '<p class="empty">（本章暂无正文）</p>';
              return `<article class="chapter">\n<h2>${escapeHtml(c.label)}</h2>\n${inner}\n</article>`;
            })
            .join('\n');
          return `<section class="volume">\n<h1>${escapeHtml(section.label)}</h1>\n${chapters}\n</section>`;
        })
        .join('\n');
      const docTitle = isOutline ? `${bookName} · 大纲` : bookName;
      const outlineHeader = isOutline ? `<h1 class="doc-title">${escapeHtml(docTitle)}</h1>\n` : '';
      const doc = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(docTitle)}</title>
<style>${css}</style>
</head>
<body>
<main>
${outlineHeader}${body}
</main>
</body>
</html>
`;
      return { content: doc, suggestedName: `${baseName}.html`, defaultDir };
    }

    if (fmt === 'docx') {
      const docTitle = isOutline ? `${bookName} · 大纲` : bookName;
      return {
        content: buildDocxBuffer(docTitle, buildMarkdown()),
        suggestedName: `${baseName}.docx`,
        defaultDir,
      };
    }

    const epubTitle = isOutline ? `${bookName} · 大纲` : bookName;
    return {
      content: buildEpubBuffer({
        title: epubTitle,
        identifier: `urn:wenhuo:${state.info.id}`,
        sections,
        isOutline,
      }),
      suggestedName: `${baseName}.epub`,
      defaultDir,
    };
  }

  async _buildSettingsExport(bookId, state, options, defaultDir) {
    const fmt = ['md', 'txt', 'html', 'epub', 'docx', 'json'].includes(options.format) ? options.format : 'md';
    const aux = await this.loadBookAux(bookId);
    const groups = buildSettingsGroups(aux, options.typeNames);
    if (!groups.length) {
      if (Array.isArray(options.typeNames)) throw new Error('所选设定类型还没有卡片，无法导出');
      throw new Error('这本还没有设定资料，请先在右侧「设定」里新建卡片');
    }
    const bookName = state.info.title || '未命名书稿';
    const totalCards = groups.reduce((n, g) => n + g.cards.length, 0);
    const baseName = sanitizeFileName(`${bookName}-设定资料`, '设定资料');
    const md = buildSettingsMarkdown(bookName, groups);
    if (fmt === 'json') {
      const payload = {
        kind: 'wenhuo-settings-export',
        version: 1,
        exportedAt: new Date().toISOString(),
        book: { id: state.info.id, title: state.info.title || '' },
        typeCount: groups.length,
        cardCount: totalCards,
        types: groups.map((g) => ({ name: g.name, fields: g.fields, cards: g.cards })),
      };
      return {
        content: JSON.stringify(payload, null, 2) + '\n',
        suggestedName: `${baseName}.json`,
        defaultDir,
      };
    }
    if (fmt === 'md') return { content: md, suggestedName: `${baseName}.md`, defaultDir };
    if (fmt === 'txt') {
      return { content: markdownToPlainText(md) + '\n', suggestedName: `${baseName}.txt`, defaultDir };
    }
    if (fmt === 'docx') {
      return {
        content: buildDocxBuffer(`${bookName} · 设定资料`, md),
        suggestedName: `${baseName}.docx`,
        defaultDir,
      };
    }
    if (fmt === 'epub') {
      return {
        content: buildEpubBuffer({
          title: `${bookName} · 设定资料`,
          identifier: `urn:wenhuo:${state.info.id}:settings`,
          sections: groups.map((g) => ({
            label: `${g.name}（${g.cards.length} 张）`,
            volumeOutline: '',
            chapters: g.cards.map((card) => ({
              label: cleanHeadingText(card.title, '未命名卡片'),
              body: cardFieldsMarkdown(card),
            })),
          })),
          isOutline: false,
        }),
        suggestedName: `${baseName}.epub`,
        defaultDir,
      };
    }
    return {
      content: buildSimpleHtmlDocument(`${bookName} · 设定资料`, md),
      suggestedName: `${baseName}.html`,
      defaultDir,
    };
  }

  /**
   * 全部内容导出：正文 + 大纲 + 设定资料 + 灵感碎片统一按所选格式生成，打包为 1 个 ZIP。
   * 没有内容的部分自动跳过，不因某一部分为空阻断整包导出。
   * 服务需求：REQ-075；对应功能：FEAT-062；依据：ADR-0021
   */
  async _buildAllExport(bookId, state, options, defaultDir) {
    const fmt = ['md', 'txt', 'html', 'epub', 'docx'].includes(options.format) ? options.format : 'md';
    const bookName = state.info.title || '未命名书稿';
    const baseName = sanitizeFileName(`${bookName}-全部内容`, '全部内容');
    const folderName = sanitizeFileName(`${bookName}-全部内容`, '导出');
    const entries = [];
    const included = [];
    const skipped = [];
    const pushEntry = (label, name, data) => {
      entries.push({ name, data });
      included.push(`${label}：${name}`);
    };

    if (state.chapters.length) {
      const bodyExport = await this.buildExport(bookId, { content: 'book', scope: 'book', format: fmt });
      pushEntry(`正文（${state.chapters.length} 章）`, `正文.${fmt}`, bodyExport.content);
    } else {
      skipped.push('正文（暂无章节）');
    }

    const hasOutline = state.volumes.some((v) => v.hasOutline) || state.chapters.some((c) => c.hasOutline);
    if (hasOutline) {
      const outlineExport = await this.buildExport(bookId, { content: 'outline', scope: 'book', format: fmt });
      pushEntry('大纲（卷纲与章纲）', `大纲.${fmt}`, outlineExport.content);
    } else {
      skipped.push('大纲（暂无卷纲或章纲）');
    }

    const aux = await this.loadBookAux(bookId);
    const settingsGroups = buildSettingsGroups(aux, options.typeNames);
    if (settingsGroups.length) {
      const settingsExport = await this._buildSettingsExport(bookId, state, { format: fmt }, defaultDir);
      const settingsCount = settingsGroups.reduce((n, g) => n + g.cards.length, 0);
      pushEntry(`设定资料（${settingsGroups.length} 个类型 · ${settingsCount} 张卡片）`, `设定资料.${fmt}`, settingsExport.content);
    } else {
      skipped.push('设定资料（暂无卡片）');
    }

    const inspirations = Array.isArray(aux.inspirations) ? aux.inspirations : [];
    if (inspirations.length) {
      let content;
      const md = buildInspirationsMarkdown(bookName, inspirations);
      if (fmt === 'md') content = md;
      else if (fmt === 'txt') content = markdownToPlainText(md) + '\n';
      else if (fmt === 'html') content = buildSimpleHtmlDocument(`${bookName} · 灵感碎片`, md);
      else if (fmt === 'docx') content = buildDocxBuffer(`${bookName} · 灵感碎片`, md);
      else {
        content = buildEpubBuffer({
          title: `${bookName} · 灵感碎片`,
          identifier: `urn:wenhuo:${state.info.id}:inspirations`,
          sections: buildInspirationsSections(inspirations),
          isOutline: false,
        });
      }
      pushEntry(`灵感碎片（${inspirations.length} 条）`, `灵感碎片.${fmt}`, content);
    } else {
      skipped.push('灵感碎片（暂无灵感）');
    }

    if (!entries.length) throw new Error('这本还没有可导出的内容，请先写一点正文、大纲或设定资料');
    const noteLines = [
      `《${bookName}》全部内容导出`,
      '',
      `导出时间：${new Date().toLocaleString('zh-CN', { hour12: false })}`,
      `统一格式：${fmt.toUpperCase()}`,
      '',
      '已包含：',
      ...included.map((line) => `- ${line}`),
    ];
    if (skipped.length) {
      noteLines.push('', '已跳过（当前没有内容）：', ...skipped.map((line) => `- ${line}`));
    }
    noteLines.push('', '说明：本包只包含导出时的副本，不会改动原书稿文件。');
    const zip = new AdmZip(null, { noSort: true });
    entries.forEach((entry) => {
      const data = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(String(entry.data || ''), 'utf8');
      zip.addFile(`${folderName}/${entry.name}`, data);
    });
    zip.addFile(`${folderName}/导出说明.txt`, Buffer.from(`\uFEFF${noteLines.join('\r\n')}\r\n`, 'utf8'));
    return { content: zip.toBuffer(), suggestedName: `${baseName}.zip`, defaultDir };
  }

  async createBackupArchive(bookId, destPath) {
    const store = await this.getBook(bookId);
    const state = store.getState();
    const absDest = path.resolve(destPath);
    fs.mkdirSync(path.dirname(absDest), { recursive: true });
    const zip = new AdmZip();
    const root = store.folderPath;
    const skipPrefixes = [toPosix(path.join('04_导出备份', '自动备份'))];
    const walk = (dirAbs, relDir) => {
      const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
      for (const entry of entries) {
        const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
        const abs = path.join(dirAbs, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === '自动备份' && rel.startsWith('04_导出备份')) continue;
          if (skipPrefixes.some((p) => rel === p || rel.startsWith(`${p}/`))) continue;
          walk(abs, rel);
        } else if (entry.isFile()) {
          if (entry.name.toLowerCase().endsWith('.zip')) continue;
          if (entry.name.endsWith('.tmp')) continue;
          if (path.resolve(abs) === absDest) continue;
          const dirPart = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
          zip.addLocalFile(abs, dirPart, entry.name);
        }
      }
    };
    walk(root, '');
    const tmp = `${absDest}.${process.pid}.${Date.now()}.tmp`;
    zip.writeZip(tmp);
    fs.renameSync(tmp, absDest);
    return { path: absDest, title: state.info.title || '未命名书稿' };
  }

  async backupBookTo(bookId, destPath) {
    return this.createBackupArchive(bookId, destPath);
  }

  async exportAllData(destPath, options = {}) {
    const absDest = path.resolve(String(destPath || ''));
    if (!destPath) throw new Error('缺少导出文件路径');
    fs.mkdirSync(path.dirname(absDest), { recursive: true });
    await this.reconcileRegistry();
    const zip = new AdmZip();
    const books = [];
    const usedNames = new Set();
    let skippedCount = 0;

    const addFolder = (root, zipPrefix) => {
      const walk = (dirAbs, relDir) => {
        const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
        for (const entry of entries) {
          const rel = relDir ? `${relDir}/${entry.name}` : entry.name;
          const abs = path.join(dirAbs, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === '自动备份' && rel.startsWith('04_导出备份')) continue;
            if (rel.startsWith('04_导出备份/自动备份')) continue;
            walk(abs, rel);
          } else if (entry.isFile()) {
            if (entry.name.toLowerCase().endsWith('.zip')) continue;
            if (entry.name.endsWith('.tmp')) continue;
            if (path.resolve(abs) === absDest) continue;
            if (path.resolve(abs).startsWith(`${absDest}.`)) continue;
            const dirPart = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
            zip.addLocalFile(abs, dirPart ? `${zipPrefix}/${dirPart}` : zipPrefix, entry.name);
          }
        }
      };
      walk(root, '');
    };

    for (const row of this._registryRows()) {
      try {
        const store = await this.getBook(row.book_id);
        const state = store.getState();
        const baseName = sanitizeFileName(path.basename(row.folder_path) || state.info.title, `book-${row.book_id}`);
        let folderName = baseName;
        let n = 2;
        while (usedNames.has(folderName.toLowerCase())) {
          folderName = `${baseName}${duplicateOrdinalSuffix(n)}`;
          n += 1;
        }
        usedNames.add(folderName.toLowerCase());
        addFolder(store.folderPath, `books/${folderName}`);
        books.push({
          id: row.book_id,
          title: state.info.title || '',
          folderName,
        });
      } catch (err) {
        skippedCount += 1;
        console.warn('[library] 完整数据导出跳过无法读取的书稿：', row.folder_path, err.message);
      }
    }

    const manifest = {
      kind: FULL_BACKUP_KIND,
      schemaVersion: FULL_BACKUP_SCHEMA,
      appVersion: String(options.appVersion || ''),
      exportedAt: nowIso(),
      books,
      skippedCount,
      note: '完整数据包包含全部书稿文件夹（正文、卷章元数据、设定资料、灵感碎片、版本快照、封面与书稿元数据）和软件设置；不重复打包旧 ZIP 与自动备份目录。',
    };
    zip.addFile('manifest.json', Buffer.from(JSON.stringify(manifest, null, 2), 'utf8'));
    zip.addFile('settings.json', Buffer.from(JSON.stringify(this.getSettings(), null, 2), 'utf8'));

    const tmp = `${absDest}.${process.pid}.${Date.now()}.tmp`;
    try {
      zip.writeZip(tmp);
      fs.renameSync(tmp, absDest);
    } catch (err) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch (_) {
        // ignore
      }
      throw err;
    }
    return {
      path: absDest,
      bookCount: books.length,
      skippedCount,
      totalBytes: fs.statSync(absDest).size,
    };
  }

  async importAllData(sourcePath, options = {}) {
    if (!sourcePath) throw new Error('缺少导入数据路径');
    const absSource = path.resolve(String(sourcePath));
    if (!fs.existsSync(absSource)) throw new Error('所选数据源不存在，可能已被移动或删除');
    const stat = fs.statSync(absSource);
    let root = absSource;
    let tempDir = '';
    let sourceType = stat.isDirectory() ? 'folder' : 'zip';
    try {
      if (stat.isFile()) {
        if (path.extname(absSource).toLowerCase() !== '.zip') {
          throw new Error('导入数据只支持 .zip 压缩包或解压后的数据文件夹');
        }
        sourceType = 'zip';
        tempDir = path.join(this.userDataDir, `restore-${process.pid}-${Date.now()}`);
        if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true });
        extractZipSafely(absSource, tempDir);
        root = tempDir;
      } else if (!stat.isDirectory()) {
        throw new Error('所选数据源既不是压缩包也不是文件夹');
      }

      root = locateBackupRoot(root);
      const manifestFile = path.join(root, 'manifest.json');
      if (!fs.existsSync(manifestFile)) {
        throw new Error('所选文件夹不是文火完整数据包：缺少 manifest.json。若只想导入单本书稿，请使用书架上的「导入书稿」');
      }
      let manifest;
      try {
        manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
      } catch (err) {
        throw new Error(`数据包 manifest.json 无法解析：${err.message}`);
      }
      if (!manifest || manifest.kind !== FULL_BACKUP_KIND) {
        throw new Error('所选数据不是文火完整数据包，无法导入');
      }
      if (Number(manifest.schemaVersion) > FULL_BACKUP_SCHEMA) {
        throw new Error(`数据包版本较新（schemaVersion ${manifest.schemaVersion}），请先升级文火后再导入`);
      }

      let importedSettings = null;
      const settingsFile = path.join(root, 'settings.json');
      if (fs.existsSync(settingsFile)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
          if (isPlainObject(parsed)) importedSettings = parsed;
        } catch (_) {
          importedSettings = null;
        }
      }

      await this.reconcileRegistry();
      const targetDir = path.resolve(String(this.settings.defaultSaveDir || this.defaultBooksDir));
      fs.mkdirSync(targetDir, { recursive: true });
      const booksRoot = path.join(root, 'books');
      const entries = Array.isArray(manifest.books) ? manifest.books : [];
      const imported = [];
      const skipped = [];
      const seenIds = new Set();

      for (const entry of entries) {
        const folderName = String(entry && entry.folderName ? entry.folderName : '');
        const label = String(entry && entry.title ? entry.title : folderName || '未命名书稿');
        if (
          !folderName ||
          folderName !== path.basename(folderName) ||
          folderName === '.' ||
          folderName === '..' ||
          /[\\/]/.test(folderName)
        ) {
          skipped.push({ title: label, reason: '数据包中的书稿目录名无效' });
          continue;
        }
        const srcFolder = path.join(booksRoot, folderName);
        if (!fs.existsSync(path.join(srcFolder, '.meta', 'book.sqlite'))) {
          skipped.push({ title: label, reason: '书稿缺少 .meta/book.sqlite' });
          continue;
        }
        const declaredId = String(entry && entry.id ? entry.id : '');
        if (declaredId) {
          if (seenIds.has(declaredId)) {
            skipped.push({ title: label, reason: '数据包内存在重复书稿' });
            continue;
          }
          const existing = this._registryRow(declaredId);
          if (existing && fs.existsSync(path.join(existing.folder_path, '.meta', 'book.sqlite'))) {
            seenIds.add(declaredId);
            skipped.push({ title: label, reason: '本机已存在同编号书稿，未覆盖' });
            continue;
          }
        }

        const safeName = sanitizeFileName(folderName, '书稿');
        const destFolder = uniqueFolderPath(targetDir, safeName);
        try {
          copyDirRecursive(srcFolder, destFolder);
          const state = await this.importBookFolder(destFolder);
          const actualId = state.info.id;
          if (seenIds.has(actualId)) {
            try {
              fs.rmSync(destFolder, { recursive: true, force: true });
            } catch (_) {
              // ignore
            }
            skipped.push({ title: label, reason: '数据包内存在重复书稿' });
            continue;
          }
          seenIds.add(actualId);
          imported.push({ id: actualId, title: state.info.title || '未命名书稿' });
        } catch (err) {
          try {
            fs.rmSync(destFolder, { recursive: true, force: true });
          } catch (_) {
            // ignore
          }
          skipped.push({ title: label, reason: err.message });
        }
      }

      let settingsRestored = false;
      if (importedSettings) {
        const currentDefaultSaveDir = this.settings.defaultSaveDir;
        const patch = { ...importedSettings };
        delete patch.defaultSaveDir;
        const merged = deepMerge(this.settings, patch);
        merged.defaultSaveDir = currentDefaultSaveDir;
        const importedLast = String(importedSettings.lastOpenedBookId || '');
        if (importedLast) {
          const row = this._registryRow(importedLast);
          merged.lastOpenedBookId =
            row && fs.existsSync(path.join(row.folder_path, '.meta', 'book.sqlite')) ? importedLast : '';
        } else {
          merged.lastOpenedBookId = '';
        }
        this.settings = this._normalizeSettings(merged);
        this._saveSettings();
        this._scheduleAutoBackup();
        settingsRestored = true;
      }

      return {
        sourceType,
        booksImported: imported.length,
        booksSkipped: skipped.length,
        importedBooks: imported,
        skippedBooks: skipped,
        settingsRestored,
        targetDir,
      };
    } finally {
      if (tempDir) {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (_) {
          // ignore
        }
      }
    }
  }

  // ---------- AI 书稿模板包：导出完整模板 / 导入 AI 写好的工程（REQ-069 / FEAT-056） ----------

  async exportAiTemplate(destPath) {
    if (!destPath) throw new Error('缺少模板导出路径');
    const absDest = path.resolve(String(destPath));
    fs.mkdirSync(path.dirname(absDest), { recursive: true });
    const entries = listTemplateEntries();
    const zip = new AdmZip();
    for (const entry of entries) {
      zip.addFile(`${AI_TEMPLATE_DIR_NAME}/${entry.relPath}`, entry.buffer);
    }
    const tmp = `${absDest}.${process.pid}.${Date.now()}.tmp`;
    try {
      zip.writeZip(tmp);
      fs.renameSync(tmp, absDest);
    } catch (err) {
      try {
        fs.rmSync(tmp, { force: true });
      } catch (_) {
        // ignore
      }
      throw err;
    }
    return {
      path: absDest,
      fileCount: entries.length,
      totalBytes: fs.statSync(absDest).size,
    };
  }

  /**
   * 导入 AI 书稿工程：支持 ZIP、解压后的文件夹与单文件文本包（直接文本）。
   * 流程：定位工程根 → 校验 wenhuo-book.json → 读取正文/章纲/卷纲/设定/灵感 → 生成书稿文件夹与 .meta/book.sqlite → 登记书架。
   */
  async importAiTemplate(source = {}) {
    const type = source && source.type;
    if (!['zip', 'folder', 'text'].includes(type)) throw new Error('不支持的 AI 模板导入方式');
    let tempDir = '';
    let skippedFiles = [];
    const warnings = [];
    let destFolder = '';
    let registeredId = '';
    let store = null;
    try {
      let root = '';
      if (type === 'text') {
        const parsed = parseBundle(source.text);
        skippedFiles = parsed.skipped || [];
        tempDir = path.join(this.userDataDir, `ai-template-${process.pid}-${Date.now()}`);
        fs.rmSync(tempDir, { recursive: true, force: true });
        writeBundleFiles(parsed.files, tempDir);
        root = tempDir;
      } else {
        const sourcePath = String(source.path || '').trim();
        if (!sourcePath) throw new Error('缺少导入文件路径');
        const absSource = path.resolve(sourcePath);
        if (!fs.existsSync(absSource)) throw new Error('所选内容不存在，可能已被移动或删除');
        const stat = fs.statSync(absSource);
        if (type === 'zip') {
          if (!stat.isFile() || path.extname(absSource).toLowerCase() !== '.zip') {
            throw new Error('请选择 .zip 压缩包；如果是 AI 回复的单文件文本，请保存为 .txt / .md 后改用文件导入或直接粘贴');
          }
          tempDir = path.join(this.userDataDir, `ai-template-${process.pid}-${Date.now()}`);
          fs.rmSync(tempDir, { recursive: true, force: true });
          extractZipSafely(absSource, tempDir);
          root = tempDir;
        } else {
          if (!stat.isDirectory()) throw new Error('请选择解压后的模板工程文件夹');
          root = absSource;
        }
      }

      const projectRoot = locateProjectRoot(root);
      if (!projectRoot) {
        throw new Error(`所选内容中找不到 ${AI_TEMPLATE_MANIFEST}：请使用文火「AI 模板」导出的完整模板创建书稿，并保持文件名与目录结构不变`);
      }
      const manifestFile = path.join(projectRoot, AI_TEMPLATE_MANIFEST);
      let rawManifest;
      try {
        rawManifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8').replace(/^\uFEFF/, ''));
      } catch (err) {
        throw new Error(`${AI_TEMPLATE_MANIFEST} 不是合法的 JSON：${err.message}`);
      }
      const manifest = normalizeManifest(rawManifest);
      const rootAbs = path.resolve(projectRoot);

      const readText = (rel, label, { optional = true } = {}) => {
        const abs = path.resolve(rootAbs, ...rel.split('/'));
        if (abs !== rootAbs && !abs.startsWith(`${rootAbs}${path.sep}`)) {
          throw new Error(`${label}路径越界：「${rel}」`);
        }
        if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          if (optional) {
            if (label.includes('正文')) warnings.push(`缺少正文文件「${rel}」，已按空章导入`);
            return '';
          }
          throw new Error(`缺少必需文件「${rel}」`);
        }
        return fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
      };

      const volumes = manifest.volumes.map((volume, vi) => {
        const volumeOutlineContent = readText(volume.volumeOutlinePath, `第 ${vi + 1} 卷卷纲`);
        return {
          title: volume.title,
          folderName: volume.folderName,
          outlineContent: volumeOutlineContent,
          chapters: volume.chapters.map((chapter, ci) => {
            const isMissing = !fs.existsSync(path.resolve(rootAbs, ...chapter.contentPath.split('/')));
            const content = readText(chapter.contentPath, `第 ${vi + 1} 卷第 ${ci + 1} 章正文`);
            if (isMissing) {
              // readText 内部已按 optional 返回并追加提示
            }
            return {
              title: chapter.title,
              contentPath: chapter.contentPath,
              content,
              outlineContent: readText(chapter.outlinePath, `第 ${vi + 1} 卷第 ${ci + 1} 章章纲`),
            };
          }),
        };
      });

      // 设定资料：_types.json 与 卡片清单.md 均可省略
      let importedTypes = null;
      const typesText = readText(AI_CARD_TYPES_FILE, '设定类型');
      if (typesText.trim()) {
        let rawTypes;
        try {
          rawTypes = JSON.parse(typesText);
        } catch (err) {
          throw new Error(`${AI_CARD_TYPES_FILE} 不是合法的 JSON：${err.message}`);
        }
        const list = Array.isArray(rawTypes) ? rawTypes : rawTypes && Array.isArray(rawTypes.types) ? rawTypes.types : null;
        if (!list) throw new Error(`${AI_CARD_TYPES_FILE} 格式应为 { "version": 1, "types": [...] }`);
        importedTypes = normalizeTypes(list);
      }

      let importedCards = [];
      const cardsText = readText(AI_CARD_LIST_FILE, '设定卡片清单');
      if (cardsText.trim() && !isEmptyCardMarkdown(cardsText)) {
        const parsedCards = parseCardTemplate(cardsText, '人物');
        if (parsedCards.errors.length) {
          throw new Error(`${AI_CARD_LIST_FILE} 解析失败：${parsedCards.errors.join('；')}`);
        }
        for (const w of parsedCards.warnings || []) warnings.push(`设定卡片：${w}`);
        importedCards = parsedCards.cards || [];
      }

      // 创建真实书稿目录与局部库
      await this.reconcileRegistry();
      const targetDir = path.resolve(String(this.settings.defaultSaveDir || this.defaultBooksDir));
      fs.mkdirSync(targetDir, { recursive: true });
      const baseName = sanitizeFileName(manifest.title || 'AI 书稿', 'AI 书稿');
      destFolder = uniqueFolderPath(targetDir, baseName);
      const bookId = createId('b');
      store = await BookStore.createFromProject({
        folderPath: destFolder,
        bookId,
        title: manifest.title,
        status: manifest.status,
        tags: manifest.tags,
        volumes,
      });
      this.cache.set(bookId, { folderPath: destFolder, store });
      this._register(bookId, destFolder);
      registeredId = bookId;

      if (importedTypes) await this.saveCardTypes(bookId, importedTypes);
      if (importedCards.length) {
        await this.saveCards(
          bookId,
          importedCards.map((c) => ({ kind: c.kind, title: c.title, order: c.order, fields: c.fields }))
        );
      }
      for (const item of manifest.inspirations) {
        await this.saveInspiration(bookId, { text: item.text, pinned: item.pinned });
      }

      const state = store.getState();
      return {
        bookId,
        title: state.info.title || '未命名书稿',
        folderPath: destFolder,
        volumeCount: state.volumes.length,
        chapterCount: state.chapters.length,
        cardCount: importedCards.length,
        inspirationCount: manifest.inspirations.length,
        warnings,
        skippedFiles,
      };
    } catch (err) {
      if (store) {
        try {
          this._closeCache(registeredId || '');
        } catch (_) {
          // ignore
        }
      }
      if (registeredId) {
        try {
          run(this.db, 'DELETE FROM book_registry WHERE book_id = ?', [registeredId]);
          this._persistGlobal();
        } catch (_) {
          // ignore
        }
      }
      if (destFolder) {
        try {
          fs.rmSync(destFolder, { recursive: true, force: true });
        } catch (_) {
          // ignore
        }
      }
      throw err;
    } finally {
      if (tempDir) {
        try {
          fs.rmSync(tempDir, { recursive: true, force: true });
        } catch (_) {
          // ignore
        }
      }
    }
  }

  async autoBackupBook(bookId) {
    const store = await this.getBook(bookId);
    const state = store.getState();
    const dir = path.join(store.folderPath, '04_导出备份', '自动备份');
    fs.mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
    const bookSlug = sanitizeFileName(state.info.title || '未命名书稿', '未命名书稿').slice(0, 24);
    const dest = path.join(dir, `auto-${bookSlug}-${stamp}.zip`);
    await this.createBackupArchive(bookId, dest);
    const retention = this.settings.autoBackup.retention;
    const files = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && /^auto-.*\.zip$/.test(d.name))
      .map((d) => ({ name: d.name, mtime: fs.statSync(path.join(dir, d.name)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime);
    for (const extra of files.slice(retention)) {
      try {
        fs.unlinkSync(path.join(dir, extra.name));
      } catch (_) {
        // ignore
      }
    }
    return dest;
  }

  async runAutoBackup() {
    if (!this.settings.autoBackup.enabled) return;
    const intervalMs = this.settings.autoBackup.intervalMinutes * 60 * 1000;
    await this.reconcileRegistry();
    const rows = this._registryRows();
    for (const row of rows) {
      try {
        if (!fs.existsSync(row.folder_path)) continue;
        const dir = path.join(row.folder_path, '04_导出备份', '自动备份');
        let last = 0;
        if (fs.existsSync(dir)) {
          for (const name of fs.readdirSync(dir)) {
            if (!/^auto-.*\.zip$/.test(name)) continue;
            try {
              last = Math.max(last, fs.statSync(path.join(dir, name)).mtimeMs);
            } catch (_) {
              // ignore
            }
          }
        }
        if (!last || Date.now() - last >= intervalMs) await this.autoBackupBook(row.book_id);
      } catch (err) {
        if (typeof this.autoBackupErrorHandler === 'function') this.autoBackupErrorHandler(err);
      }
    }
  }

  startAutoBackup(onError) {
    this.autoBackupErrorHandler = onError || null;
    this._scheduleAutoBackup();
  }

  stopAutoBackup() {
    if (this.autoBackupTimer) {
      clearInterval(this.autoBackupTimer);
      this.autoBackupTimer = null;
    }
  }

  _scheduleAutoBackup() {
    this.stopAutoBackup();
    if (!this.settings || !this.settings.autoBackup.enabled) return;
    this.autoBackupTimer = setInterval(() => {
      this.runAutoBackup().catch(() => {});
    }, 60 * 1000);
    setTimeout(() => {
      if (this.settings.autoBackup.enabled) this.runAutoBackup().catch(() => {});
    }, 2500);
  }

  // ---------- 设定卡片与灵感碎片（书稿目录内的 JSON 文件） ----------

  async _auxDir(bookId, sub) {
    const store = await this.getBook(bookId);
    const dir = path.join(store.folderPath, sub);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  /**
   * 设定卡片目录读取（带按文件 mtime/size/ctime 校验的缓存）：
   * 首次读取后，未改动的卡片直接复用已解析对象，只重新读取有变化的文件，
   * 避免每次打开书稿都把几百个 JSON 重新从磁盘读一遍。
   * 服务需求：REQ-072；对应功能：FEAT-059；依据：ADR-0015
   */
  _readCardsFromDir(dir, bookId) {
    let cache = bookId ? this._cardsCache.get(bookId) : null;
    if (cache && cache.dir !== dir) cache = null;
    if (!cache) {
      cache = { dir, files: new Map() };
      if (bookId) this._cardsCache.set(bookId, cache);
    }
    const names = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.json') && name !== CARD_TYPES_FILE);
    const nextFiles = new Map();
    const cards = [];
    for (const name of names) {
      const file = path.join(dir, name);
      let stat;
      try {
        stat = fs.statSync(file);
        if (!stat.isFile()) continue;
      } catch (_) {
        continue;
      }
      const prev = cache.files.get(name);
      let card;
      if (prev && prev.mtimeMs === stat.mtimeMs && prev.size === stat.size && prev.ctimeMs === stat.ctimeMs) {
        card = prev.card;
      } else {
        card = safeJsonRead(file, null);
      }
      if (card && typeof card === 'object' && card.id) {
        nextFiles.set(name, { mtimeMs: stat.mtimeMs, size: stat.size, ctimeMs: stat.ctimeMs, card });
        cards.push(card);
      }
    }
    cache.files = nextFiles;
    cards.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    return cards;
  }

  _forgetCardCacheFile(bookId, dir, fileNames) {
    const cache = this._cardsCache.get(bookId);
    if (!cache || cache.dir !== dir) return;
    for (const name of fileNames) cache.files.delete(name);
  }

  async listCards(bookId) {
    const dir = await this._auxDir(bookId, '02_设定资料');
    return this._readCardsFromDir(dir, bookId);
  }

  async _readCardTypes(dir) {
    const raw = safeJsonRead(path.join(dir, CARD_TYPES_FILE), null);
    if (raw && typeof raw === 'object' && Array.isArray(raw.types)) return normalizeTypes(raw.types);
    return defaultCardTypes();
  }

  _writeCardTypes(dir, types) {
    const normalized = normalizeTypes(types);
    atomicWriteFile(
      path.join(dir, CARD_TYPES_FILE),
      JSON.stringify({ version: 1, types: normalized }, null, 2)
    );
    return normalized;
  }

  async _ensureKindsInTypes(dir, kinds) {
    const current = await this._readCardTypes(dir);
    const known = new Set(current.map((t) => t.name));
    const missing = [];
    for (const kind of kinds) {
      const name = cleanText(kind, TYPE_NAME_MAX);
      if (name && !known.has(name)) {
        known.add(name);
        missing.push({ name, fields: [], order: current.length + missing.length });
      }
    }
    if (missing.length) this._writeCardTypes(dir, [...current, ...missing]);
  }

  async listCardTypes(bookId) {
    const dir = await this._auxDir(bookId, '02_设定资料');
    const stored = await this._readCardTypes(dir);
    // 直接复用卡片缓存，不再因为读取类型列表而把整目录卡片重复扫描一遍
    const cards = this._readCardsFromDir(dir, bookId);
    return normalizeTypes(stored, cards);
  }

  async saveCardTypes(bookId, types) {
    const dir = await this._auxDir(bookId, '02_设定资料');
    this._writeCardTypes(dir, Array.isArray(types) ? types : []);
    return this.listCardTypes(bookId);
  }

  async saveCards(bookId, inputs) {
    if (!Array.isArray(inputs)) throw new Error('没有可保存的设定卡片');
    if (!inputs.length) throw new Error('没有可保存的设定卡片');
    if (inputs.length > BATCH_MAX) throw new Error(`一次最多保存 ${BATCH_MAX} 张设定卡片`);
    const dir = await this._auxDir(bookId, '02_设定资料');
    const now = nowIso();
    const kinds = [];
    for (const input of inputs) {
      if (!input || typeof input !== 'object') throw new Error('设定卡片内容无效');
      const id = /^[a-zA-Z0-9_-]+$/.test(String(input.id || '')) ? String(input.id) : createId('card');
      const existing = safeJsonRead(path.join(dir, `${id}.json`), null);
      const title = cleanText(input.title, CARD_TITLE_MAX);
      if (!title) throw new Error('设定卡片名称不能为空');
      const kind = cleanText(input.kind, TYPE_NAME_MAX) || '人物';
      const fields = normalizeFieldList(input.fields);
      let order = null;
      if (input.order !== undefined && input.order !== null && String(input.order).trim() !== '') {
        const n = Number(input.order);
        if (Number.isFinite(n) && n >= 1) order = Math.floor(n);
      } else if (existing && Number.isFinite(Number(existing.order)) && Number(existing.order) >= 1) {
        order = Math.floor(Number(existing.order));
      }
      const card = {
        id,
        kind,
        title,
        fields,
        order,
        createdAt: existing && existing.createdAt ? existing.createdAt : now,
        updatedAt: now,
      };
      atomicWriteFile(path.join(dir, `${id}.json`), JSON.stringify(card, null, 2));
      this._forgetCardCacheFile(bookId, dir, [`${id}.json`]);
      kinds.push(kind);
    }
    await this._ensureKindsInTypes(dir, kinds);
    return this.listCards(bookId);
  }

  async saveCard(bookId, input) {
    return this.saveCards(bookId, [input || {}]);
  }

  async parseCardTemplate(bookId, text, fallbackKind) {
    // bookId 仅用于校验书稿存在，解析不写入任何文件
    await this.getBook(bookId);
    return parseCardTemplate(text, fallbackKind || '人物');
  }

  async deleteCard(bookId, cardId) {
    if (!/^[a-zA-Z0-9_-]+$/.test(String(cardId || ''))) throw new Error('无效的卡片编号');
    const dir = await this._auxDir(bookId, '02_设定资料');
    const file = path.join(dir, `${cardId}.json`);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    this._forgetCardCacheFile(bookId, dir, [`${cardId}.json`]);
    return this.listCards(bookId);
  }

  _readInspirationsFromDir(dir) {
    const items = [];
    for (const name of fs.readdirSync(dir)) {
      if (!name.endsWith('.json')) continue;
      const item = safeJsonRead(path.join(dir, name), null);
      if (item && typeof item === 'object' && item.id) items.push(item);
    }
    items.sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    });
    return items;
  }

  async listInspirations(bookId) {
    const dir = await this._auxDir(bookId, '03_灵感碎片池');
    return this._readInspirationsFromDir(dir);
  }

  /**
   * 一次 IPC 取回打开书稿后辅助面板需要的全部数据（设定卡片、类型、灵感碎片）。
   * 卡片目录只读一次，卡片类型直接复用同一份卡片列表，显著缩短打开书稿的后台加载时间。
   * 服务需求：REQ-072；对应功能：FEAT-059；依据：ADR-0015
   */
  async loadBookAux(bookId) {
    const store = await this.getBook(bookId);
    const cardDir = path.join(store.folderPath, '02_设定资料');
    const inspDir = path.join(store.folderPath, '03_灵感碎片池');
    fs.mkdirSync(cardDir, { recursive: true });
    fs.mkdirSync(inspDir, { recursive: true });
    const cards = this._readCardsFromDir(cardDir, bookId);
    const stored = await this._readCardTypes(cardDir);
    const cardTypes = normalizeTypes(stored, cards);
    const inspirations = this._readInspirationsFromDir(inspDir);
    return { cards, cardTypes, inspirations };
  }

  async saveInspiration(bookId, input) {
    const dir = await this._auxDir(bookId, '03_灵感碎片池');
    const now = nowIso();
    const id = /^[a-zA-Z0-9_-]+$/.test(String(input.id || '')) ? input.id : createId('insp');
    const existing = safeJsonRead(path.join(dir, `${id}.json`), null);
    const item = {
      id,
      text: String(input.text || '').trim().slice(0, 8000),
      pinned: !!input.pinned,
      createdAt: existing && existing.createdAt ? existing.createdAt : now,
      updatedAt: now,
    };
    if (!item.text) throw new Error('灵感内容不能为空');
    atomicWriteFile(path.join(dir, `${id}.json`), JSON.stringify(item, null, 2));
    return this.listInspirations(bookId);
  }

  async deleteInspiration(bookId, itemId) {
    if (!/^[a-zA-Z0-9_-]+$/.test(String(itemId || ''))) throw new Error('无效的灵感编号');
    const dir = await this._auxDir(bookId, '03_灵感碎片池');
    const file = path.join(dir, `${itemId}.json`);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return this.listInspirations(bookId);
  }

  // ---------- 外部 txt / md 导入为章节 ----------

  async importDroppedFiles(bookId, volumeId, files) {
    const store = await this.getBook(bookId);
    if (!Array.isArray(files) || !files.length) throw new Error('没有可导入的文件');
    let state = store.getState();
    let targetVolumeId = volumeId;
    if (!targetVolumeId || !state.volumes.some((v) => v.id === targetVolumeId)) {
      targetVolumeId = state.volumes[0] ? state.volumes[0].id : null;
    }
    if (!targetVolumeId) {
      const created = store.createVolume();
      targetVolumeId = created.volumeId;
    }
    const createdIds = [];
    const skipped = [];
    for (const file of files) {
      const name = String(file && file.name ? file.name : '未命名.txt');
      const ext = path.extname(name).toLowerCase();
      if (!['.txt', '.md', '.markdown'].includes(ext)) {
        skipped.push(name);
        continue;
      }
      const text = decodeBuffer(file.bytes);
      const content = ext === '.txt' ? txtToMarkdown(text) : text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
      const title = path.basename(name, ext).trim().slice(0, 100);
      const created = store.createChapter(targetVolumeId);
      store.updateChapter(created.chapterId, { title });
      store.saveChapter(created.chapterId, content, countWords(content));
      createdIds.push(created.chapterId);
    }
    state = store.getState();
    return { state, createdChapterIds: createdIds, skipped, volumeId: targetVolumeId };
  }
}

module.exports = {
  Library,
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  sanitizeFileName,
  buildRegex,
};