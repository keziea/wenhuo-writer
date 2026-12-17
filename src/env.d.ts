/// <reference types="vite/client" />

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
  platform: string;
}

interface Window {
  wenhuo: WenhuoBridge;
}