<script setup lang="ts">
/**
 * 服务需求：REQ-067；对应功能：FEAT-054（写作页排版速调浮层）
 */
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { type ThemeName } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();
const rootRef = ref<HTMLElement | null>(null);

const THEMES: Array<{ id: ThemeName; name: string; bg: string; accent: string }> = [
  { id: 'ember', name: '炉火', bg: '#1c1610', accent: '#d68b4a' },
  { id: 'parchment', name: '暖纸', bg: '#fdf8ec', accent: '#b05f32' },
  { id: 'ink', name: '玄墨', bg: '#1c2024', accent: '#b9a27c' },
  { id: 'mist', name: '雾白', bg: '#fbfcfd', accent: '#5f7f95' },
];

const LINE_PRESETS = [
  { value: 1.7, label: '紧凑' },
  { value: 1.9, label: '标准' },
  { value: 2.15, label: '舒展' },
];

const WIDTH_PRESETS = [
  { value: 680, label: '适读' },
  { value: 760, label: '标准' },
  { value: 860, label: '宽屏' },
];

const fontSize = ref(store.settings.fontSize);
const lineHeight = ref(store.settings.lineHeight);
const editorWidth = ref(store.settings.editorWidth);
const theme = ref<ThemeName>(store.settings.theme);
let queue: Promise<unknown> = Promise.resolve();

function patch(partial: Parameters<typeof store.updateSettings>[0]) {
  queue = queue
    .then(() => store.updateSettings(partial))
    .catch((err) => {
      toast.error(`保存排版设置失败：${err instanceof Error ? err.message : String(err)}`);
    });
}

function setFontSize(next: number) {
  const value = Math.min(28, Math.max(14, Math.round(next)));
  if (value === fontSize.value) return;
  fontSize.value = value;
  patch({ fontSize: value });
}

function setLine(value: number) {
  if (Math.abs(value - lineHeight.value) < 0.001) return;
  lineHeight.value = value;
  patch({ lineHeight: value });
}

function setWidth(value: number) {
  if (value === editorWidth.value) return;
  editorWidth.value = value;
  patch({ editorWidth: value });
}

function setTheme(id: ThemeName) {
  if (id === theme.value) return;
  theme.value = id;
  patch({ theme: id });
}

function resetTypography() {
  fontSize.value = 19;
  lineHeight.value = 1.9;
  editorWidth.value = 760;
  patch({ fontSize: 19, lineHeight: 1.9, editorWidth: 760 });
}

function onDocPointerDown(e: PointerEvent) {
  if (!rootRef.value) return;
  if (rootRef.value.contains(e.target as Node)) return;
  emit('close');
}

function onWindowKeydown(e: KeyboardEvent) {
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    emit('close');
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocPointerDown, true);
  window.addEventListener('keydown', onWindowKeydown, true);
});

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocPointerDown, true);
  window.removeEventListener('keydown', onWindowKeydown, true);
});
</script>

<template>
  <div ref="rootRef" class="quick-style" role="dialog" aria-label="排版速调">
    <header class="qs-head">
      <div>
        <strong>排版速调</strong>
        <span>即时生效，自动保存</span>
      </div>
      <button class="qs-reset" type="button" title="恢复默认字号、行距与栏宽" @click="resetTypography">恢复默认</button>
    </header>

    <section class="qs-sec">
      <div class="qs-label">主题</div>
      <div class="qs-themes" role="group" aria-label="切换主题">
        <button
          v-for="t in THEMES"
          :key="t.id"
          class="qs-theme"
          :class="{ active: theme === t.id }"
          type="button"
          :title="`切换到${t.name}主题`"
          @click="setTheme(t.id)"
        >
          <span class="qs-dot" :style="{ background: t.bg, boxShadow: `inset 0 0 0 2px ${t.accent}` }" />
          <span>{{ t.name }}</span>
        </button>
      </div>
    </section>

    <section class="qs-sec qs-row">
      <div class="qs-label">字号</div>
      <div class="qs-stepper">
        <button class="qs-step" type="button" title="减小字号" aria-label="减小字号" :disabled="fontSize <= 14" @click="setFontSize(fontSize - 1)">A−</button>
        <span class="qs-value" data-testid="quick-font-size">{{ fontSize }} px</span>
        <button class="qs-step" type="button" title="增大字号" aria-label="增大字号" :disabled="fontSize >= 28" @click="setFontSize(fontSize + 1)">A+</button>
      </div>
    </section>

    <section class="qs-sec">
      <div class="qs-label">行间距</div>
      <div class="qs-pills" role="group" aria-label="行间距预设">
        <button
          v-for="p in LINE_PRESETS"
          :key="p.value"
          class="qs-pill"
          :class="{ active: Math.abs(lineHeight - p.value) < 0.02 }"
          type="button"
          @click="setLine(p.value)"
        >
          {{ p.label }} <small>{{ p.value }}×</small>
        </button>
      </div>
    </section>

    <section class="qs-sec">
      <div class="qs-label">正文栏宽</div>
      <div class="qs-pills" role="group" aria-label="栏宽预设">
        <button
          v-for="p in WIDTH_PRESETS"
          :key="p.value"
          class="qs-pill"
          :class="{ active: editorWidth === p.value }"
          type="button"
          @click="setWidth(p.value)"
        >
          {{ p.label }} <small>{{ p.value }}</small>
        </button>
      </div>
    </section>

    <footer class="qs-foot">
      <Icon name="info" :size="12" />
      <span>更多字体、页边距与快捷键可到「设置」里调整</span>
    </footer>
  </div>
</template>

<style scoped>
.quick-style {
  position: absolute;
  top: calc(100% + 8px);
  right: -42px;
  z-index: 60;
  width: 296px;
  padding: 13px 14px 12px;
  border-radius: 14px;
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg);
  animation: qs-in 160ms var(--ease-out) both;
}

@keyframes qs-in {
  from { opacity: 0; transform: translateY(-5px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.qs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border);
}

.qs-head strong {
  display: block;
  color: var(--text-strong);
  font-size: var(--fs-13);
  font-weight: 600;
}

.qs-head span {
  display: block;
  margin-top: 1px;
  color: var(--text-faint);
  font-size: 10.5px;
}

.qs-reset {
  flex: none;
  padding: 3px 7px;
  border-radius: 6px;
  color: var(--text-muted);
  font-size: var(--fs-11);
}

.qs-reset:hover {
  background: var(--bg-hover);
  color: var(--accent-strong);
}

.qs-sec {
  margin-top: 11px;
}

.qs-sec.qs-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.qs-label {
  color: var(--text-muted);
  font-size: var(--fs-11);
  letter-spacing: 0.04em;
}

.qs-themes {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-top: 7px;
}

.qs-theme {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 2px 5px;
  border-radius: 9px;
  border: 1px solid transparent;
  color: var(--text-muted);
  font-size: var(--fs-11);
  transition: background-color var(--dur-fast) linear, border-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.qs-theme:hover {
  background: var(--bg-hover);
  color: var(--text-strong);
}

.qs-theme.active {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 34%, transparent);
  color: var(--accent-strong);
}

.qs-dot {
  width: 20px;
  height: 20px;
  border-radius: 50%;
}

.qs-stepper {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.qs-step {
  height: 26px;
  min-width: 34px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text);
  font-size: var(--fs-11);
  font-weight: 600;
}

.qs-step:hover:not(:disabled) {
  border-color: var(--border-focus);
  color: var(--accent-strong);
}

.qs-step:disabled {
  opacity: 0.4;
  cursor: default;
}

.qs-value {
  min-width: 46px;
  text-align: center;
  color: var(--text-strong);
  font-size: var(--fs-12);
  font-variant-numeric: tabular-nums;
}

.qs-pills {
  display: flex;
  gap: 5px;
  margin-top: 7px;
}

.qs-pill {
  flex: 1 1 0;
  height: 27px;
  padding: 0 6px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: var(--fs-11);
  white-space: nowrap;
}

.qs-pill small {
  font-size: 10px;
  opacity: 0.7;
}

.qs-pill:hover {
  color: var(--text-strong);
  border-color: var(--border-strong);
}

.qs-pill.active {
  background: var(--accent-soft);
  border-color: color-mix(in srgb, var(--accent) 38%, transparent);
  color: var(--accent-strong);
}

.qs-foot {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 12px;
  padding-top: 9px;
  border-top: 1px solid var(--border);
  color: var(--text-faint);
  font-size: 10.5px;
  line-height: 1.45;
}

@media (max-width: 1240px) {
  .quick-style {
    right: -36px;
  }
}

@media (max-width: 720px) {
  .quick-style {
    position: fixed;
    top: 62px;
    right: 10px;
    width: min(296px, calc(100vw - 20px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .quick-style {
    animation: none;
  }
}
</style>