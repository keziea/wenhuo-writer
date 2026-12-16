/** 全局弹窗层级栈：后打开的弹窗在栈顶，只让栈顶响应 Esc 与焦点循环。 */
export const modalStack: symbol[] = [];

export function isTopModal(id: symbol) {
  return modalStack[modalStack.length - 1] === id;
}