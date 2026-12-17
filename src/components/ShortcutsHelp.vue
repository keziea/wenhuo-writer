<script setup lang="ts">
/**
 * 服务需求：REQ-067；对应功能：FEAT-054（快捷键与写作小贴士速查）
 */
import { computed } from 'vue';
import { useAppStore } from '../stores/app';
import { DEFAULT_SHORTCUT_MAP, SHORTCUT_DEFS, formatShortcut } from '../utils/shortcuts';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const emit = defineEmits<{ (e: 'close'): void }>();
const store = useAppStore();

const currentMap = computed(() => ({ ...DEFAULT_SHORTCUT_MAP, ...(store.settings.shortcuts || {}) }));

const groups = computed(() => {
  const out: Array<{ name: string; items: Array<{ id: string; label: string; keys: string[] }> }> = [];
  for (const def of SHORTCUT_DEFS) {
    let g = out.find((x) => x.name === def.group);
    if (!g) {
      g = { name: def.group, items: [] };
      out.push(g);
    }
    const combo = currentMap.value[def.id] || '';
    g.items.push({
      id: def.id,
      label: def.label,
      keys: combo ? combo.split('+') : ['未设置'],
    });
  }
  // 章纲 / 卷纲是固定界面入口，不占用可自定义快捷键，也在这里一并列出方便查找
  const write = out.find((x) => x.name === '写作');
  if (write) {
    write.items.push({ id: 'view-outline', label: '写本章章纲', keys: ['顶栏「章纲」'] });
    write.items.push({ id: 'view-volume-outline', label: '写本卷卷纲', keys: ['顶栏「卷纲」/ 卷行卷纲按钮'] });
  }
  return out;
});
</script>

<template>
  <Modal
    title="快捷键与写作小贴士"
    subtitle="Ctrl+K 可随时快速跳转章节或搜索命令；带修饰键的快捷键均可在 设置 → 快捷键 中自定义。"
    size="wide"
    @close="emit('close')"
  >
    <div class="help-wrap">
      <section class="help-tips">
        <div class="tip-card">
          <span class="tip-icon"><Icon name="spark" :size="16" /></span>
          <div>
            <strong>写下去，剩下的交给文火</strong>
            <p>停笔 700 毫秒自动保存到本地 Markdown，切章、关窗与导出前会再同步落盘一次；底部状态栏始终能看到保存结果。</p>
          </div>
        </div>
        <div class="tip-card">
          <span class="tip-icon"><Icon name="edit" :size="16" /></span>
          <div>
            <strong>顺手排版</strong>
            <p>顶栏「Aa」可即时换主题、调字号、行距与栏宽；轻预览里 Ctrl+B 加粗、Ctrl+I 斜体，拖入 .txt / .md 文件即可导入为章节。</p>
          </div>
        </div>
        <div class="tip-card">
          <span class="tip-icon"><Icon name="folder" :size="16" /></span>
          <div>
            <strong>章纲与卷纲都能发给 AI</strong>
            <p>章纲、卷纲视图右上角的「复制模板」会生成带小标题的成品模板，发给外部 AI 写完再用「粘贴」放回来，格式保持整齐。</p>
          </div>
        </div>
      </section>

      <div class="help-groups">
        <section v-for="g in groups" :key="g.name" class="help-group">
          <h3>{{ g.name }}</h3>
          <ul>
            <li v-for="item in g.items" :key="item.id">
              <span class="help-label">{{ item.label }}</span>
              <span class="help-keys">
                <template v-for="(k, i) in item.keys" :key="i">
                  <span v-if="i > 0" class="help-plus">+</span>
                  <span class="kbd">{{ k }}</span>
                </template>
              </span>
            </li>
          </ul>
        </section>

        <section class="help-group">
          <h3>固定按键</h3>
          <ul>
            <li>
              <span class="help-label">关闭弹窗 / 退出专注 / 关闭浮层</span>
              <span class="help-keys"><span class="kbd">Esc</span></span>
            </li>
            <li>
              <span class="help-label">轻预览中加粗 / 斜体</span>
              <span class="help-keys"><span class="kbd">Ctrl</span><span class="help-plus">+</span><span class="kbd">B</span><span class="help-or">/</span><span class="kbd">I</span></span>
            </li>
            <li>
              <span class="help-label">文件直接拖进写作页导入为章节</span>
              <span class="help-keys"><span class="kbd">.txt</span><span class="kbd">.md</span></span>
            </li>
          </ul>
        </section>
      </div>
    </div>
    <template #footer>
      <button class="btn btn-primary" type="button" @click="emit('close')">知道了</button>
    </template>
  </Modal>
</template>

<style scoped>
.help-wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.help-tips {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.tip-card {
  display: flex;
  gap: 9px;
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: color-mix(in srgb, var(--accent-soft) 46%, var(--bg-panel));
}

.tip-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--accent) 16%, var(--bg-panel));
  color: var(--accent-strong);
}

.tip-card strong {
  display: block;
  color: var(--text-strong);
  font-size: var(--fs-12);
  font-weight: 600;
  line-height: 1.4;
}

.tip-card p {
  margin: 4px 0 0;
  color: var(--text-muted);
  font-size: var(--fs-11);
  line-height: 1.65;
}

.help-groups {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 18px;
}

.help-group {
  min-width: 0;
  padding: 11px 13px 9px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
}

.help-group h3 {
  margin: 0 0 7px;
  color: var(--text-faint);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.08em;
}

.help-group ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.help-group li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 30px;
  padding: 3px 0;
  border-top: 1px dashed color-mix(in srgb, var(--border) 72%, transparent);
}

.help-group li:first-child {
  border-top: none;
}

.help-label {
  color: var(--text);
  font-size: var(--fs-12);
  line-height: 1.4;
}

.help-keys {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--text-faint);
  font-size: 10.5px;
}

.help-keys .kbd {
  height: 21px;
  padding: 0 6px;
  display: inline-flex;
  align-items: center;
  font-size: 10.5px;
}

.help-plus,
.help-or {
  color: var(--text-faint);
  font-size: 10px;
}

@media (max-width: 760px) {
  .help-tips {
    grid-template-columns: 1fr;
  }
  .help-groups {
    grid-template-columns: 1fr;
  }
}
</style>