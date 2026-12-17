/**
 * 快捷键定义、录制与显示
 * 服务需求：REQ-048、REQ-049、REQ-067；对应功能：FEAT-039、FEAT-054
 */
export interface ShortcutDef {
  id: string;
  label: string;
  group: string;
  defaultKey: string;
}

export const SHORTCUT_DEFS: ShortcutDef[] = [
  { id: 'new-book', label: '开新书', group: '全局', defaultKey: 'Ctrl+N' },
  { id: 'open-help', label: '快捷键与写作小贴士', group: '全局', defaultKey: 'F1' },
  { id: 'open-command', label: '快速跳转与命令面板', group: '写作', defaultKey: 'Ctrl+K' },
  { id: 'open-replace', label: '全书检索替换', group: '写作', defaultKey: 'Ctrl+Shift+F' },
  { id: 'toggle-source', label: '切换源码 / 轻预览', group: '写作', defaultKey: 'Ctrl+Shift+M' },
  { id: 'toggle-focus', label: '切换专注模式', group: '写作', defaultKey: 'Ctrl+Alt+F' },
  { id: 'toggle-left', label: '显示 / 收起左侧目录', group: '写作', defaultKey: 'Ctrl+Alt+L' },
  { id: 'toggle-right', label: '显示 / 收起右侧辅助面板', group: '写作', defaultKey: 'Ctrl+Alt+R' },
  { id: 'manual-snapshot', label: '创建当前章快照', group: '写作', defaultKey: 'Ctrl+Alt+S' },
  { id: 'open-export', label: '导出书稿', group: '写作', defaultKey: 'Ctrl+Alt+E' },
  { id: 'next-chapter', label: '下一章', group: '写作', defaultKey: 'Alt+ArrowDown' },
  { id: 'prev-chapter', label: '上一章', group: '写作', defaultKey: 'Alt+ArrowUp' },
  { id: 'new-chapter', label: '在当前卷新增章节', group: '写作', defaultKey: 'Ctrl+Alt+N' },
  { id: 'new-volume', label: '新增一卷', group: '写作', defaultKey: 'Ctrl+Alt+Shift+N' },
  { id: 'save-now', label: '立即保存', group: '写作', defaultKey: 'Ctrl+S' },
  { id: 'back-shelf', label: '返回书架', group: '写作', defaultKey: 'Ctrl+Alt+Q' },
  { id: 'open-settings', label: '打开设置', group: '全局', defaultKey: 'Ctrl+,' },
];

export const DEFAULT_SHORTCUT_MAP: Record<string, string> = Object.fromEntries(
  SHORTCUT_DEFS.map((d) => [d.id, d.defaultKey])
);

export const shortcutCaptureState = { active: false };

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'OS']);

/** 把键盘事件归一化为持久化字符串，例如 Ctrl+Shift+F */
export function normalizeShortcutEvent(e: KeyboardEvent): string {
  if (e.isComposing || e.keyCode === 229) return '';
  if (MODIFIER_KEYS.has(e.key)) return '';
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');
  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key === 'Escape') key = 'Escape';
  else if (key === 'Enter') key = 'Enter';
  else if (key === 'Tab') key = 'Tab';
  else if (key === 'Backspace') key = 'Backspace';
  else if (key === 'Delete') key = 'Delete';
  else if (key.startsWith('Arrow')) key = key;
  else if (key.length === 1) key = key.toUpperCase();
  if (!key || key === 'Unidentified' || key === 'Dead' || key === 'Process') return '';
  // 纯 Tab 等无修饰键直接拒绝，避免干扰输入
  const hasCmdModifier = e.ctrlKey || e.altKey || e.metaKey;
  const isFunctionKey = /^F([1-9]|1[0-2])$/.test(key);
  if (!hasCmdModifier && !isFunctionKey) return '';
  parts.push(key);
  return parts.join('+');
}

export function isValidShortcut(combo: string): boolean {
  if (!combo) return false;
  const parts = combo.split('+');
  if (parts.length === 1 && /^F([1-9]|1[0-2])$/.test(parts[0])) return true;
  if (parts.length < 2) return false;
  const hasModifier = parts.some((p) => ['Ctrl', 'Alt', 'Meta'].includes(p));
  const last = parts[parts.length - 1];
  return hasModifier || /^F([1-9]|1[0-2])$/.test(last);
}

export function findShortcutConflict(map: Record<string, string>, combo: string, exceptId: string): ShortcutDef | null {
  const foundId = Object.keys(map).find((id) => id !== exceptId && map[id] === combo);
  return foundId ? SHORTCUT_DEFS.find((d) => d.id === foundId) || null : null;
}

export function formatShortcut(combo: string): string {
  if (!combo) return '未设置';
  const symbolMap: Record<string, string> = {
    ArrowDown: '↓',
    ArrowUp: '↑',
    ArrowLeft: '←',
    ArrowRight: '→',
    Space: '空格',
    Enter: '回车',
    Escape: 'Esc',
    Backspace: '退格',
    Delete: 'Del',
  };
  return combo
    .split('+')
    .map((p) => symbolMap[p] || p)
    .join(' + ');
}