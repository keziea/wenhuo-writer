/**
 * 字数统计算法（与 electron/services/text.cjs 保持一致）
 * 服务需求：REQ-038、REQ-074；对应功能：FEAT-018、FEAT-061；依据：ADR-0011、ADR-0019、ADR-0020
 */
const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]/;
const LATIN_WORD_RE = /[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g;

/** 统计纯文本字数：CJK 按字计，拉丁/数字按词计。供已剥离 Markdown 标记的正文与 ProseMirror 文档即时计数复用 */
export function countPlainWords(text: string): number {
  const source = String(text || '');
  if (!source) return 0;
  let count = 0;
  for (const ch of source) {
    if (CJK_RE.test(ch)) count += 1;
  }
  const latin = source.match(LATIN_WORD_RE);
  if (latin) count += latin.length;
  return count;
}

export function countWords(markdown: string): number {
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
  return countPlainWords(text);
}