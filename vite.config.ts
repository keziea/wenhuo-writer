/**
 * 构建配置：Vite + Vue，生产构建按 vue/editor/vendor 拆长缓存 chunk。
 * 服务需求：REQ-068；对应功能：FEAT-055；依据：ADR-0011
 */
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome130',
    sourcemap: false,
    rollupOptions: {
      output: {
        // 把 Vue 运行时与 ProseMirror 编辑器拆成独立长缓存 chunk：减少首屏主包体积、避免 >500kB 单包告警
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('node_modules')) return undefined;
          if (
            normalized.includes('/prosemirror-') ||
            normalized.includes('/orderedmap/') ||
            normalized.includes('/rope-sequence/') ||
            normalized.includes('/w3c-keyname/')
          ) {
            return 'editor';
          }
          if (
            normalized.includes('/vue/') ||
            normalized.includes('/@vue/') ||
            normalized.includes('/pinia/') ||
            normalized.includes('/vue-router/')
          ) {
            return 'vue';
          }
          return 'vendor';
        },
      },
    },
  },
});