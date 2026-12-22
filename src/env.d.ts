/// <reference types="vite/client" />
// 服务需求：REQ-074；对应功能：FEAT-061；依据：ADR-0019（addWritingSecondsSync 关窗同步落盘写作时长）

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<{}, {}, any>;
  export default component;
}

interface WenhuoBridge {
  invoke<T = unknown>(channel: string, payload?: unknown): Promise<T>;
  saveChapterSync(payload: { bookId: string; chapterId: string; markdown: string; wordCount: number }): {
    ok: boolean;
    error?: string;
  };
  saveOutlineSync(payload: { bookId: string; chapterId: string; markdown: string }): {
    ok: boolean;
    error?: string;
  };
  saveVolumeOutlineSync(payload: { bookId: string; volumeId: string; markdown: string }): {
    ok: boolean;
    error?: string;
  };
  addWritingSecondsSync(seconds: number): {
    ok?: boolean;
    date?: string;
    todaySeconds?: number;
    error?: string;
  };
  platform: string;
}

interface Window {
  wenhuo: WenhuoBridge;
}