/**
 * 编辑器与辅助面板之间的窄桥接：灵感碎片可追加到当前正文末尾
 * 服务需求：REQ-041；对应功能：FEAT-032
 */
export const editorBridge: {
  insertText: (text: string) => void;
} = {
  insertText: () => {},
};