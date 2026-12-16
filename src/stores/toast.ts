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
  const timers = new Map<number, number>();

  function clearTimer(id: number) {
    const timer = timers.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.delete(id);
    }
  }

  function dismiss(id: number) {
    clearTimer(id);
    items.value = items.value.filter((t) => t.id !== id);
  }

  function push(kind: ToastKind, message: string, duration = 3600) {
    const text = String(message || '').trim();
    if (!text) return 0;
    // 同一时刻只展示最新一条反馈：替换旧提示并重新计时，避免连点按钮或连续操作堆叠刷屏
    for (const timer of timers.values()) window.clearTimeout(timer);
    timers.clear();
    const id = ++seq;
    items.value = [{ id, kind, message: text }];
    if (duration > 0) {
      const timer = window.setTimeout(() => dismiss(id), duration);
      timers.set(id, timer);
    }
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