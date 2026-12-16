/** 服务需求：REQ-032；对应功能：FEAT-017（保存失败提示与通用操作反馈） */
import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastKind = 'success' | 'info' | 'error';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

let seq = 0;

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);

  function dismiss(id: number) {
    items.value = items.value.filter((t) => t.id !== id);
  }

  function push(kind: ToastKind, message: string, duration = 3600) {
    const id = ++seq;
    items.value = [...items.value.slice(-3), { id, kind, message }];
    if (duration > 0) window.setTimeout(() => dismiss(id), duration);
    return id;
  }

  return {
    items,
    dismiss,
    push,
    success: (msg: string) => push('success', msg),
    info: (msg: string) => push('info', msg),
    error: (msg: string) => push('error', msg, 5200),
  };
});