/**
 * 文本工具：字数统计、编码识别与 txt → Markdown 转换
 * 注意：本文件中的 countWords 算法必须与 src/utils/wordCount.ts 保持一致。
 * 服务需求：REQ-008、REQ-038、REQ-045；对应功能：FEAT-003、FEAT-018、FEAT-036
 */
'use strict';

const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]/;

/**
 * 统计 Markdown 正文的“字数”：CJK 字符逐字计数，拉丁字母/数字连续段按词计数。
 * Markdown 标记、空白与标点不计入。
 * @param {string} markdown
 * @returns {number}
 */
function countWords(markdown) {
  let text = String(markdown || '').replace(/\r\n?/g, '\n');
  text = text.replace(/^```.*$/gm, '');
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/`([^`]*)`/g, '$1');
  text = text.replace(/<[^>]+>/g, ' ');
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/^\s*>\s?/gm, '');
  text = text.replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '');
  text = text.replace(/[*_~]/g, '');

  let count = 0;
  for (const ch of text) {
    if (CJK_RE.test(ch)) count += 1;
  }
  const latin = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  if (latin) count += latin.length;
  return count;
}

/**
 * 解码用户拖入/导入的文本：优先严格 UTF-8，失败后按 GB18030 解码。
 * @param {Buffer|Uint8Array|ArrayBuffer} input
 * @returns {string}
 */
function decodeBuffer(input) {
  let buf;
  if (Buffer.isBuffer(input)) buf = input;
  else if (input instanceof ArrayBuffer) buf = Buffer.from(input);
  else buf = Buffer.from(input);

  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.subarray(3).toString('utf8');
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch (_) {
    // 继续尝试中文 Windows 常见编码
  }
  try {
    return new TextDecoder('gb18030').decode(buf);
  } catch (_) {
    return buf.toString('utf8');
  }
}

/**
 * 将纯文本按“一行一段”转为标准 Markdown 段落，并转义行首可能误触发的 Markdown 语法。
 * @param {string} raw
 * @returns {string}
 */
function txtToMarkdown(raw) {
  const text = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.trim()) return '';
  const lines = text.split('\n');
  const out = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/[ \t]+$/g, '');
    if (!line.trim()) continue;
    let escaped = line.replace(/\\/g, '\\\\');
    escaped = escaped.replace(/^(\s*)(#{1,6}\s+|>\s*|[-*+]\s+|\d+\.\s+)/, '$1\\$2');
    escaped = escaped.replace(/^(\s*)(-{3,}|\*{3,}|_{3,})\s*$/, '$1\\$2');
    out.push(escaped);
  }
  return out.join('\n\n') + (out.length ? '\n' : '');
}

/**
 * 归一化标签数组：去空白、去重、限制长度。
 * @param {unknown} tags
 * @returns {string[]}
 */
function normalizeTags(tags) {
  if (!Array.isArray(tags)) return [];
  const seen = new Set();
  const result = [];
  for (const item of tags) {
    const value = String(item == null ? '' : item).trim().slice(0, 24);
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
    if (result.length >= 20) break;
  }
  return result;
}

/**
 * 按“一行一段”的启发式规则，从纯文本提取建议的章节标题（取第一行非空短行）。
 * 目前导入章节标题固定采用文件名，本函数保留给后续扩展使用。
 * @param {string} text
 * @returns {string}
 */
function guessTitle(text) {
  const first = String(text || '').split(/\r?\n/).map((s) => s.trim()).find(Boolean) || '';
  return first.length <= 30 ? first : '';
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  const url = String(raw || '').trim();
  if (/^(?:javascript|vbscript|data:text\/html)/i.test(url)) return '#';
  return url;
}

/**
 * 将单行 Markdown 渲染为安全的内联 HTML（支持加粗、斜体、删除线、行内代码、链接与图片）。
 * 输出标签均为闭合形式，可直接嵌入 XHTML。
 */
function renderInlineMarkdown(raw) {
  const tokens = [];
  let text = String(raw == null ? '' : raw);
  const stash = (html) => {
    const key = `\u0000W${tokens.length}\u0000`;
    tokens.push(html);
    return key;
  };
  text = text.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, alt, url) =>
    stash(`<img src="${escapeHtml(safeUrl(url))}" alt="${escapeHtml(alt)}" />`)
  );
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, url) =>
    stash(`<a href="${escapeHtml(safeUrl(url))}">${escapeHtml(label)}</a>`)
  );
  text = escapeHtml(text);
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  text = text.replace(/(^|[^_])_([^_\n]+)_/g, '$1<em>$2</em>');
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  text = text.replace(/\u0000W(\d+)\u0000/g, (_, idx) => tokens[Number(idx)] || '');
  return text;
}

/**
 * 将 Markdown 转为适合 TXT 导出的纯文本：去掉标记，保留段落与列表结构。
 */
function markdownToPlainText(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let inCode = false;
  for (const rawLine of lines) {
    if (/^```/.test(rawLine.trim())) {
      inCode = !inCode;
      continue;
    }
    if (inCode) {
      out.push(rawLine.replace(/[ \t]+$/g, ''));
      continue;
    }
    let line = rawLine;
    line = line.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
    line = line.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    line = line.replace(/`([^`]*)`/g, '$1');
    line = line.replace(/^#{1,6}\s+/, '');
    line = line.replace(/^\s*>\s?/, '');
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      out.push('');
      continue;
    }
    line = line.replace(/^(\s*)[-*+]\s+/, '$1· ');
    line = line.replace(/(\*\*|__)(.*?)\1/g, '$2');
    line = line.replace(/(\*|_)(.*?)\1/g, '$2');
    line = line.replace(/~~(.*?)~~/g, '$1');
    line = line.replace(/<[^>]+>/g, '');
    out.push(line.replace(/[ \t]+$/g, ''));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * 将 Markdown 正文转换为 HTML 片段（段落、标题、引用、列表、代码块、分隔线），所有文本均转义。
 */
function markdownToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const isHeading = (l) => /^(#{1,6})\s+/.test(l);
  const isQuote = (l) => /^\s*>\s?/.test(l);
  const isUl = (l) => /^\s*[-*+]\s+/.test(l);
  const isOl = (l) => /^\s*\d+\.\s+/.test(l);
  const isHr = (l) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(l);
  const isFence = (l) => /^```/.test(l.trim());

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (isFence(line)) {
      const code = [];
      i += 1;
      while (i < lines.length && !isFence(lines[i])) {
        code.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    const hm = line.match(/^(#{1,6})\s+(.*)$/);
    if (hm) {
      const level = hm[1].length;
      out.push(`<h${level}>${renderInlineMarkdown(hm[2].trim())}</h${level}>`);
      i += 1;
      continue;
    }
    if (isHr(line)) {
      out.push('<hr />');
      i += 1;
      continue;
    }
    if (isQuote(line)) {
      const quote = [];
      while (i < lines.length && isQuote(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      const paras = quote
        .join('\n')
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean)
        .map((block) => `<p>${block.split('\n').map((l) => renderInlineMarkdown(l)).join('<br />')}</p>`)
        .join('');
      out.push(`<blockquote>${paras}</blockquote>`);
      continue;
    }
    if (isUl(line)) {
      const items = [];
      while (i < lines.length && isUl(lines[i])) {
        items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^\s*[-*+]\s+/, '').trim())}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (isOl(line)) {
      const items = [];
      while (i < lines.length && isOl(lines[i])) {
        items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^\s*\d+\.\s+/, '').trim())}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !isFence(lines[i]) &&
      !isHeading(lines[i]) &&
      !isQuote(lines[i]) &&
      !isUl(lines[i]) &&
      !isOl(lines[i]) &&
      !isHr(lines[i])
    ) {
      para.push(lines[i].trimEnd());
      i += 1;
    }
    if (para.length) {
      out.push(`<p>${para.map((l) => renderInlineMarkdown(l)).join('<br />')}</p>`);
    } else {
      i += 1;
    }
  }
  return out.join('\n');
}

module.exports = {
  countWords,
  decodeBuffer,
  txtToMarkdown,
  normalizeTags,
  guessTitle,
  escapeHtml,
  markdownToPlainText,
  markdownToHtml,
};