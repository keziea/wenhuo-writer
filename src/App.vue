<script setup lang="ts">
/**
 * 服务需求：REQ-001、REQ-046、REQ-047、REQ-054；对应功能：FEAT-001、FEAT-037、FEAT-038、FEAT-043
 */
import { onBeforeUnmount, onMounted, watch } from 'vue';
import { useAppStore } from './stores/app';
import ShelfView from './components/ShelfView.vue';
import WriterView from './components/WriterView.vue';
import ToastStack from './components/ToastStack.vue';
import Icon from './components/Icon.vue';
import BrandMark from './components/BrandMark.vue';

const store = useAppStore();

function applyAppearance() {
  const s = store.settings;
  const root = document.documentElement;
  const legacy = s.theme === 'paper' ? 'parchment' : s.theme;
  root.setAttribute('data-theme', legacy || 'ember');
  const st = root.style;
  st.setProperty('--font-editor', s.fontFamily);
  st.setProperty('--editor-size', `${s.fontSize}px`);
  st.setProperty('--editor-weight', String(s.fontWeight));
  st.setProperty('--editor-line', String(s.lineHeight));
  st.setProperty('--editor-margin', `${s.pageMargin}px`);
  st.setProperty('--editor-width', `${s.editorWidth}px`);
}

watch(
  () => [
    store.settings.theme,
    store.settings.fontFamily,
    store.settings.fontSize,
    store.settings.fontWeight,
    store.settings.lineHeight,
    store.settings.pageMargin,
    store.settings.editorWidth,
  ],
  applyAppearance,
  { immediate: true }
);

function hasFiles(e: DragEvent) {
  const types = e.dataTransfer?.types;
  return !!types && Array.from(types).includes('Files');
}

function preventWindowFileNav(e: DragEvent) {
  if (hasFiles(e)) e.preventDefault();
}

onMounted(() => {
  window.addEventListener('dragover', preventWindowFileNav);
  window.addEventListener('drop', preventWindowFileNav);
  void store.bootstrap();
});

onBeforeUnmount(() => {
  window.removeEventListener('dragover', preventWindowFileNav);
  window.removeEventListener('drop', preventWindowFileNav);
});
</script>

<template>
  <div class="app-root">
    <div v-if="store.booting" class="boot-screen">
      <BrandMark :size="64" />
      <div class="boot-title">文火</div>
      <div class="boot-slogan">慢火熬字，长夜有灯</div>
      <div class="boot-text"><Icon name="clock" :size="14" class="spin" /> 正在整理书架…</div>
    </div>

    <div v-else-if="store.bootError" class="boot-screen">
      <BrandMark :size="58" />
      <div class="boot-title">启动遇到问题</div>
      <p class="boot-error">{{ store.bootError }}</p>
      <button class="btn btn-primary" type="button" @click="store.bootstrap()">重试</button>
    </div>

    <template v-else>
      <ShelfView v-if="store.view === 'shelf'" />
      <WriterView v-else />
    </template>

    <ToastStack />
  </div>
</template>

<style scoped>
.app-root {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: var(--bg-app);
  color: var(--text);
}

.boot-screen {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background:
    radial-gradient(52% 46% at 50% 42%, var(--glow-a, transparent), transparent 72%),
    var(--bg-app);
}

.boot-title {
  margin-top: 4px;
  font-family: var(--font-editor);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: 0.26em;
  text-indent: 0.26em;
  color: var(--text-strong);
}

.boot-slogan {
  margin-top: -4px;
  font-size: var(--fs-12);
  letter-spacing: 0.14em;
  color: var(--text-faint);
}

.boot-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--fs-12);
  color: var(--text-faint);
}

.boot-error {
  margin: 0;
  max-width: 440px;
  text-align: center;
  font-size: var(--fs-12);
  line-height: 1.75;
  color: var(--text-muted);
}
</style>