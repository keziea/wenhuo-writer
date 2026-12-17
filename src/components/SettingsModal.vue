<script setup lang="ts">
/**
 * 服务需求：REQ-043、REQ-046 → REQ-049、REQ-068；对应功能：FEAT-034、FEAT-037、FEAT-038、FEAT-039、FEAT-055
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import Modal from './Modal.vue';
import Icon from './Icon.vue';
import { api, type AppSettings, type ThemeName } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import {
  DEFAULT_SHORTCUT_MAP,
  SHORTCUT_DEFS,
  findShortcutConflict,
  formatShortcut,
  isValidShortcut,
  normalizeShortcutEvent,
  shortcutCaptureState,
} from '../utils/shortcuts';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();
const toast = useToastStore();

const tab = ref<'appearance' | 'editor' | 'shortcuts' | 'backup' | 'general'>('appearance');
const draft = ref<AppSettings>(JSON.parse(JSON.stringify(store.settings)));
const saving = ref(false);
const recordingId = ref<string | null>(null);
const captureError = ref('');
const nowRecording = computed(() => recordingId.value !== null);

const FONT_PRESETS = {
  serif: '"Source Han Serif SC", "Noto Serif SC", "Songti SC", "STSong", SimSun, serif',
  sans: '"Microsoft YaHei UI", "PingFang SC", "Noto Sans SC", "Segoe UI", sans-serif',
  kai: '"KaiTi", "STKaiti", "Kaiti SC", "楷体", serif',
};

const THEMES: Array<{ id: ThemeName; name: string; desc: string; bg: string; panel: string; text: string; accent: string }> = [
  { id: 'ember', name: '炉火', desc: '默认 · 暖调暗色，深夜台灯感', bg: '#14100c', panel: '#1c1610', text: '#e3d5c0', accent: '#d68b4a' },
  { id: 'parchment', name: '暖纸', desc: '暖米黄纸感 · 日间纸质写作', bg: '#ebe0cc', panel: '#fdf8ec', text: '#4a3728', accent: '#b05f32' },
  { id: 'ink', name: '玄墨', desc: '冷调暗色 · 低对比护眼', bg: '#111315', panel: '#1c2024', text: '#d6d2c9', accent: '#b9a27c' },
  { id: 'mist', name: '雾白', desc: '浅灰清透 · 日间办公', bg: '#e6eaed', panel: '#fbfcfd', text: '#3e4852', accent: '#5f7f95' },
];

const TABS = [
  { id: 'appearance', label: '外观主题', icon: 'eye' },
  { id: 'editor', label: '字体与排版', icon: 'edit' },
  { id: 'shortcuts', label: '快捷键', icon: 'focus' },
  { id: 'backup', label: '自动备份', icon: 'archive' },
  { id: 'general', label: '通用', icon: 'settings' },
] as const;

const shortcutGroups = computed(() => {
  const groups: Array<{ name: string; items: typeof SHORTCUT_DEFS }> = [];
  for (const def of SHORTCUT_DEFS) {
    let g = groups.find((x) => x.name === def.group);
    if (!g) {
      g = { name: def.group, items: [] };
      groups.push(g);
    }
    g.items.push(def);
  }
  return groups;
});

function setPreset(preset: AppSettings['fontFamilyPreset']) {
  draft.value.fontFamilyPreset = preset;
  if (preset !== 'custom') draft.value.fontFamily = FONT_PRESETS[preset];
}

function setTheme(theme: ThemeName) {
  draft.value.theme = theme;
}

function stopRecording() {
  if (recordingId.value !== null) {
    window.removeEventListener('keydown', onCaptureKeydown, true);
  }
  recordingId.value = null;
  captureError.value = '';
  shortcutCaptureState.active = false;
}

function startRecording(id: string) {
  stopRecording();
  recordingId.value = id;
  captureError.value = '';
  shortcutCaptureState.active = true;
  window.addEventListener('keydown', onCaptureKeydown, true);
}

function onCaptureKeydown(e: KeyboardEvent) {
  if (recordingId.value === null) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.isComposing || e.keyCode === 229) return;
  if (e.key === 'Escape') {
    stopRecording();
    return;
  }
  const combo = normalizeShortcutEvent(e);
  if (!combo) return;
  if (!isValidShortcut(combo)) {
    captureError.value = '请至少使用 Ctrl / Alt / Meta 搭配一个按键，或使用 F1–F12。';
    return;
  }
  const conflict = findShortcutConflict(draft.value.shortcuts, combo, recordingId.value);
  if (conflict) {
    captureError.value = `「${formatShortcut(combo)}」已被「${conflict.label}」占用，请先修改另一项。`;
    return;
  }
  const id = recordingId.value;
  draft.value.shortcuts[id] = combo;
  stopRecording();
}

function clearShortcut(id: string) {
  draft.value.shortcuts[id] = '';
}

function resetOneShortcut(id: string) {
  const def = SHORTCUT_DEFS.find((d) => d.id === id);
  if (!def) return;
  const conflict = findShortcutConflict(draft.value.shortcuts, def.defaultKey, id);
  if (conflict) {
    toast.error(`默认键位与「${conflict.label}」冲突，请先调整该项`);
    return;
  }
  draft.value.shortcuts[id] = def.defaultKey;
}

function resetShortcuts() {
  draft.value.shortcuts = { ...DEFAULT_SHORTCUT_MAP };
  stopRecording();
}

async function pickDefaultDir() {
  try {
    const dir = await api.pickDirectory(draft.value.defaultSaveDir || store.paths.defaultBooksDir);
    if (dir) draft.value.defaultSaveDir = dir;
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  }
}

async function save() {
  if (saving.value) return;
  saving.value = true;
  try {
    await store.updateSettings(JSON.parse(JSON.stringify(draft.value)));
    toast.success('设置已保存');
    emit('close');
  } catch (err) {
    toast.error(err instanceof Error ? err.message : String(err));
  } finally {
    saving.value = false;
  }
}

onBeforeUnmount(() => {
  stopRecording();
});
</script>

<template>
  <Modal
    title="设置"
    subtitle="所有设置只保存在本机。修改后点击「保存设置」生效。"
    size="xwide"
    :close-on-backdrop="!nowRecording"
    :close-on-escape="!nowRecording"
    @close="emit('close')"
  >
    <div class="settings-layout">
      <nav class="settings-nav" aria-label="设置分类">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="nav-item"
          :class="{ active: tab === t.id }"
          @click="tab = t.id"
        >
          <Icon :name="t.icon" :size="16" />{{ t.label }}
        </button>
        <div class="nav-foot">
          <span>文火 v{{ store.version }}</span>
          <span>完全离线</span>
        </div>
      </nav>

      <div class="settings-body">
        <!-- 外观主题 -->
        <section v-if="tab === 'appearance'" class="settings-section">
          <h3>主题</h3>
          <p class="section-desc">默认「炉火」是暖调暗色，像深夜台灯下的稿纸；「暖纸」提供白天可用的暖米黄纸感。四套主题都保持低对比度，减少长时间写作的视觉疲劳。</p>
          <div class="theme-grid">
            <button
              v-for="t in THEMES"
              :key="t.id"
              type="button"
              class="theme-card"
              :class="{ active: draft.theme === t.id }"
              @click="setTheme(t.id)"
            >
              <span class="theme-swatch" :style="{ background: t.bg, borderColor: t.panel }">
                <span class="swatch-side" :style="{ background: t.panel }">
                  <i :style="{ background: t.text, opacity: 0.55 }" />
                  <i :style="{ background: t.text, opacity: 0.28, width: '62%' }" />
                  <i :style="{ background: t.accent, width: '42%' }" />
                </span>
                <span class="swatch-page" :style="{ background: t.panel }">
                  <i :style="{ background: t.text, opacity: 0.75 }" />
                  <i :style="{ background: t.text, opacity: 0.4 }" />
                  <i :style="{ background: t.text, opacity: 0.4, width: '70%' }" />
                  <i :style="{ background: t.accent, width: '38%' }" />
                </span>
              </span>
              <span class="theme-copy">
                <strong>{{ t.name }}</strong>
                <small>{{ t.desc }}</small>
              </span>
              <span class="check-dot" :class="{ on: draft.theme === t.id }"><Icon v-if="draft.theme === t.id" name="check" :size="11" /></span>
            </button>
          </div>
          <div class="note-box">
            <Icon name="info" :size="15" />
            <span>主题对书架与写作页同时生效。「暖纸」下编辑器会呈现一张带柔和投影的暖色纸页；「炉火」下是带余烬微光的暖暗稿纸。</span>
          </div>
        </section>

        <!-- 字体排版 -->
        <section v-else-if="tab === 'editor'" class="settings-section editor-settings">
          <div class="editor-controls">
            <h3>字体与排版</h3>
            <p class="section-desc">只影响写作页正文；目录栏、按钮与辅助面板使用统一的界面字体。</p>
            <div class="field">
              <span class="field-label">正文字体</span>
              <div class="segmented preset-row">
                <button type="button" :class="{ active: draft.fontFamilyPreset === 'serif' }" @click="setPreset('serif')">宋体</button>
                <button type="button" :class="{ active: draft.fontFamilyPreset === 'sans' }" @click="setPreset('sans')">黑体</button>
                <button type="button" :class="{ active: draft.fontFamilyPreset === 'kai' }" @click="setPreset('kai')">楷体</button>
                <button type="button" :class="{ active: draft.fontFamilyPreset === 'custom' }" @click="setPreset('custom')">自定义</button>
              </div>
              <input v-model="draft.fontFamily" class="input mono-input" type="text" placeholder="CSS font-family" @focus="draft.fontFamilyPreset = 'custom'" />
            </div>

            <div class="dual-fields">
              <label class="field">
                <span class="field-label">字号 <b>{{ draft.fontSize }}px</b></span>
                <input v-model.number="draft.fontSize" type="range" min="14" max="28" step="1" />
              </label>
              <label class="field">
                <span class="field-label">字重</span>
                <select v-model.number="draft.fontWeight" class="select">
                  <option :value="300">细体 300</option>
                  <option :value="400">常规 400</option>
                  <option :value="500">中等 500</option>
                  <option :value="600">半粗 600</option>
                  <option :value="700">粗体 700</option>
                </select>
              </label>
            </div>

            <div class="dual-fields">
              <label class="field">
                <span class="field-label">行间距 <b>{{ draft.lineHeight.toFixed(2) }}</b></span>
                <input v-model.number="draft.lineHeight" type="range" min="1.5" max="2.4" step="0.05" />
              </label>
              <label class="field">
                <span class="field-label">页边距 <b>{{ draft.pageMargin }}px</b></span>
                <input v-model.number="draft.pageMargin" type="range" min="24" max="160" step="4" />
              </label>
            </div>

            <label class="field">
              <span class="field-label">正文栏宽 <b>{{ draft.editorWidth }}px</b></span>
              <input v-model.number="draft.editorWidth" type="range" min="560" max="960" step="20" />
              <span class="field-hint">栏宽是正文区域的最大宽度；窗口更窄时会自动收缩。</span>
            </label>
            <label class="field">
              <span class="field-label">每日字数目标 <b>{{ draft.dailyGoal > 0 ? `${draft.dailyGoal} 字` : '关闭' }}</b></span>
              <input v-model.number="draft.dailyGoal" type="range" min="0" max="10000" step="100" />
              <span class="field-hint">底栏「今日」进度只统计落盘后正文新增的字数，删改不回退；拖到最左（0）可关闭目标，只保留今日字数。</span>
            </label>
          </div>

          <div class="editor-preview-wrap">
            <span class="preview-label">实时预览</span>
            <div
              class="editor-preview"
              :style="{
                fontFamily: draft.fontFamily,
                fontSize: `${Math.min(draft.fontSize, 20)}px`,
                fontWeight: draft.fontWeight,
                lineHeight: draft.lineHeight,
              }"
            >
              <h4>第一章 · 夜航</h4>
              <p>雨落在旧码头的铁皮棚上，声音细密而均匀。她把伞收起来，在门槛外站了片刻，才推门进去。</p>
              <p>屋里只亮着一盏灯。桌上摊开的稿纸被风掀起一角，露出下面压着的一行小字。</p>
            </div>
          </div>
        </section>

        <!-- 快捷键 -->
        <section v-else-if="tab === 'shortcuts'" class="settings-section">
          <div class="section-head-row">
            <div>
              <h3>快捷键</h3>
              <p class="section-desc">点击「录制」后直接按下新的组合键；Esc 取消录制。所有快捷键都可以重新绑定或清空。</p>
            </div>
            <button class="btn btn-sm" type="button" @click="resetShortcuts">全部恢复默认</button>
          </div>
          <div v-if="captureError" class="capture-error"><Icon name="warning" :size="15" />{{ captureError }}</div>
          <div v-for="group in shortcutGroups" :key="group.name" class="shortcut-group">
            <div class="shortcut-group-name">{{ group.name }}</div>
            <div v-for="def in group.items" :key="def.id" class="shortcut-row">
              <span class="shortcut-label">{{ def.label }}</span>
              <span class="shortcut-value" :class="{ recording: recordingId === def.id, empty: !draft.shortcuts[def.id] }">
                {{ recordingId === def.id ? '请按下组合键…' : formatShortcut(draft.shortcuts[def.id]) }}
              </span>
              <button class="btn btn-sm" type="button" :class="{ 'btn-soft': recordingId === def.id }" @click="recordingId === def.id ? stopRecording() : startRecording(def.id)">
                {{ recordingId === def.id ? '取消' : '录制' }}
              </button>
              <button class="icon-btn sm" type="button" title="恢复默认" @click="resetOneShortcut(def.id)"><Icon name="restore" :size="14" /></button>
              <button class="icon-btn sm" type="button" title="清空绑定" @click="clearShortcut(def.id)"><Icon name="x" :size="14" /></button>
            </div>
          </div>
        </section>

        <!-- 自动备份 -->
        <section v-else-if="tab === 'backup'" class="settings-section">
          <h3>定时整书打包备份</h3>
          <p class="section-desc">按间隔把每本书稿打包为带时间戳的 ZIP，存放在各书稿的「04_导出备份 / 自动备份」目录，并按保留数量清理最旧的自动备份。</p>
          <label class="toggle-row">
            <div>
              <strong>启用定时自动备份</strong>
              <small>软件保持运行时每分钟检查一次；到期才打包，不会频繁写盘。</small>
            </div>
            <input v-model="draft.autoBackup.enabled" type="checkbox" class="switch" />
          </label>
          <div class="dual-fields">
            <label class="field">
              <span class="field-label">备份间隔</span>
              <select v-model.number="draft.autoBackup.intervalMinutes" class="select" :disabled="!draft.autoBackup.enabled">
                <option :value="15">每 15 分钟</option>
                <option :value="30">每 30 分钟</option>
                <option :value="60">每 1 小时</option>
                <option :value="120">每 2 小时</option>
                <option :value="240">每 4 小时</option>
              </select>
            </label>
            <label class="field">
              <span class="field-label">每本书保留数量</span>
              <select v-model.number="draft.autoBackup.retention" class="select" :disabled="!draft.autoBackup.enabled">
                <option v-for="n in [3, 5, 7, 14, 30]" :key="n" :value="n">{{ n }} 份</option>
              </select>
            </label>
          </div>
          <div class="note-box">
            <Icon name="info" :size="15" />
            <span>备份包包含书稿 Markdown、局部 sqlite、设定资料、灵感碎片与版本快照，但不重复打包旧的 ZIP 与自动备份目录。手动备份可从书架右键菜单执行。</span>
          </div>
        </section>

        <!-- 通用 -->
        <section v-else class="settings-section">
          <h3>通用</h3>
          <p class="section-desc">新书稿的默认保存位置。已创建的书稿不受影响；也可以只对单次「开新书」临时选择其它目录。</p>
          <div class="field">
            <span class="field-label">默认书稿保存目录</span>
            <div class="path-row">
              <div class="path-box">{{ draft.defaultSaveDir || store.paths.defaultBooksDir }}</div>
              <button class="btn" type="button" @click="pickDefaultDir"><Icon name="folder" :size="15" />选择目录</button>
              <button
                class="btn"
                type="button"
                :disabled="!draft.defaultSaveDir"
                title="清除自定义目录，改用系统默认书稿目录"
                @click="draft.defaultSaveDir = ''"
              >
                恢复默认
              </button>
            </div>
            <span class="field-hint">留空时使用系统默认：{{ store.paths.defaultBooksDir }}。已创建的书稿仍保留在原位置。</span>
          </div>
          <div class="divider" />
          <div class="about-grid">
            <div><span>软件版本</span><strong>文火 v{{ store.version }} · 慢火熬字</strong></div>
            <div><span>运行模式</span><strong>完全离线 · 无 AI · 无联网</strong></div>
            <div><span>书稿格式</span><strong>标准 Markdown + 局部 sqlite 元数据</strong></div>
            <div><span>数据目录</span><strong class="ellipsis" :title="store.paths.userDataDir">{{ store.paths.userDataDir }}</strong></div>
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <div class="left">设置只影响本机当前用户。</div>
      <button class="btn" type="button" :disabled="saving" @click="emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving || nowRecording" @click="save">
        {{ saving ? '保存中…' : '保存设置' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.settings-layout {
  display: grid;
  grid-template-columns: 172px minmax(0, 1fr);
  gap: 20px;
  min-height: 470px;
  padding-top: 2px;
}

.settings-nav {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-right: 14px;
  border-right: 1px solid var(--border);
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 36px;
  padding: 0 11px;
  border-radius: 9px;
  color: var(--text-muted);
  font-size: var(--fs-13);
  text-align: left;
  transition: background-color var(--dur-fast) linear, color var(--dur-fast) linear;
}

.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-strong);
}

.nav-item.active {
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-weight: 600;
}

.nav-foot {
  margin-top: auto;
  padding: 12px 10px 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  color: var(--text-faint);
  font-size: 10.5px;
}

.settings-body {
  min-width: 0;
  max-height: 60vh;
  overflow-y: auto;
  padding-right: 4px;
}

.settings-section h3 {
  margin: 0 0 5px;
  font-size: var(--fs-15);
  font-weight: 600;
  color: var(--text-strong);
}

.section-desc {
  margin: 0 0 15px;
  font-size: var(--fs-12);
  color: var(--text-muted);
  line-height: 1.7;
}

.section-head-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.theme-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.theme-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
  text-align: left;
  transition:
    transform var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) linear;
}

.theme-card:hover {
  border-color: var(--border-strong);
  transform: translateY(-2px);
}

.theme-card.active {
  border-color: var(--border-focus);
  background: var(--accent-soft);
}

.theme-swatch {
  display: flex;
  height: 104px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
}

.swatch-side {
  width: 28%;
  padding: 9px 6px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.swatch-side i,
.swatch-page i {
  display: block;
  height: 4px;
  border-radius: 4px;
}

.swatch-page {
  flex: 1;
  margin: 8px 8px 8px 0;
  padding: 11px 9px;
  border-radius: 5px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.theme-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.theme-copy strong {
  font-size: var(--fs-13);
  color: var(--text-strong);
}

.theme-copy small {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.5;
}

.check-dot {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid var(--border-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--accent-ink);
}

.check-dot.on {
  background: var(--accent);
  border-color: var(--accent);
}

.note-box {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 16px;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1.65;
}

.note-box :deep(.icon) {
  margin-top: 2px;
  color: var(--accent-strong);
}

.editor-settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 240px;
  gap: 18px;
}

.editor-controls {
  display: flex;
  flex-direction: column;
  gap: 13px;
  min-width: 0;
}

.editor-controls .section-desc {
  margin-bottom: 2px;
}

.preset-row {
  align-self: flex-start;
}

.mono-input {
  font-family: var(--font-mono);
  font-size: 11.5px;
  height: 34px;
}

.dual-fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.field-label b {
  color: var(--accent-strong);
  font-weight: 600;
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
}

input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
  height: 22px;
  cursor: pointer;
}

.editor-preview-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.preview-label {
  font-size: var(--fs-11);
  color: var(--text-faint);
  letter-spacing: 0.06em;
}

.editor-preview {
  flex: 1;
  padding: 18px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
  color: var(--text);
  overflow: hidden;
  min-height: 320px;
}

.editor-preview h4 {
  margin: 0 0 14px;
  font-size: 1.16em;
  color: var(--text-strong);
  font-weight: 600;
}

.editor-preview p {
  margin: 0 0 0.9em;
  text-indent: 2em;
  word-break: break-word;
}

.capture-error {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px;
  margin-bottom: 10px;
  border-radius: 8px;
  background: var(--danger-soft);
  color: var(--danger);
  font-size: var(--fs-12);
}

.shortcut-group {
  margin-bottom: 14px;
}

.shortcut-group-name {
  font-size: var(--fs-11);
  color: var(--text-faint);
  letter-spacing: 0.08em;
  padding: 4px 2px 6px;
}

.shortcut-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 3px 2px;
  border-bottom: 1px solid var(--border);
}

.shortcut-label {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--fs-13);
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.shortcut-value {
  min-width: 138px;
  text-align: center;
  padding: 4px 9px;
  border-radius: 7px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}

.shortcut-value.empty {
  color: var(--text-faint);
  font-family: var(--font-ui);
}

.shortcut-value.recording {
  border-color: var(--border-focus);
  color: var(--accent-strong);
  font-family: var(--font-ui);
  background: var(--accent-soft);
}

.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 13px 14px;
  margin-bottom: 16px;
  border-radius: 11px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  cursor: pointer;
}

.toggle-row strong {
  display: block;
  font-size: var(--fs-13);
  color: var(--text-strong);
  font-weight: 600;
}

.toggle-row small {
  display: block;
  margin-top: 3px;
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1.55;
}

.switch {
  appearance: none;
  width: 42px;
  height: 24px;
  border-radius: 99px;
  background: var(--bg-hover);
  border: 1px solid var(--border-strong);
  position: relative;
  cursor: pointer;
  flex: none;
  transition: background-color var(--dur-fast) linear;
}

.switch::after {
  content: '';
  position: absolute;
  width: 18px;
  height: 18px;
  top: 2px;
  left: 2px;
  border-radius: 50%;
  background: var(--text-muted);
  transition: transform var(--dur-base) var(--ease-out);
}

.switch:checked {
  background: var(--accent);
  border-color: transparent;
}

.switch:checked::after {
  transform: translateX(18px);
  background: var(--accent-ink);
}

.path-row {
  display: flex;
  gap: 8px;
}

.path-box {
  flex: 1 1 auto;
  min-width: 0;
  height: 38px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  border-radius: var(--radius-sm);
  background: var(--bg-inset);
  border: 1px solid var(--border);
  color: var(--text-muted);
  font-size: var(--fs-12);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.about-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.about-grid > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 11px 12px;
  border-radius: 9px;
  background: var(--bg-inset);
  border: 1px solid var(--border);
  min-width: 0;
}

.about-grid span {
  font-size: var(--fs-11);
  color: var(--text-faint);
}

.about-grid strong {
  font-size: var(--fs-12);
  color: var(--text);
  font-weight: 500;
}

.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 900px) {
  .theme-grid {
    grid-template-columns: 1fr;
  }
  .editor-settings {
    grid-template-columns: 1fr;
  }
  .editor-preview-wrap {
    display: none;
  }
}
</style>