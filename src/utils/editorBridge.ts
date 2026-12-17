/**
 * 编辑器与辅助面板之间的窄桥接：灵感碎片可追加到当前正文末尾；切章/保存前强制冲刷未提交的编辑
 * 服务需求：REQ-041、REQ-068；对应功能：FEAT-032、FEAT-055；依据：ADR-0010、ADR-0011
 */
export const editorBridge: {
  insertText: (text: string) => void;
  flushPendingEdit: () => void;
} = {
  insertText: () => {},
  flushPendingEdit: () => {},
};