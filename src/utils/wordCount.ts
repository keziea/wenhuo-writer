/**
 * 字数统计算法（与 electron/services/text.cjs 保持一致）
 * 服务需求：REQ-038；对应功能：FEAT-018
 */
const CJK_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3040-\u30FF\uAC00-\uD7AF]/;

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

  let count = 0;
  for (const ch of text) {
    if (CJK_RE.test(ch)) count += 1;
  }
  const latin = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
  if (latin) count += latin.length;
  return count;
}