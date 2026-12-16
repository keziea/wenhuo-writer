<script setup lang="ts">
/**
 * 服务需求：REQ-009、REQ-021；对应功能：FEAT-021（右键菜单通用容器）
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from './Icon.vue';

export interface MenuEntry {
  id: string;
  label: string;
  icon?: string;
  danger?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
}

const props = defineProps<{ x: number; y: number; items: MenuEntry[] }>();
const emit = defineEmits<{ (e: 'select', id: string): void; (e: 'close'): void }>();

const el = ref<HTMLElement | null>(null);
const pos = ref({ left: props.x, top: props.y });
let disposed = false;

function onDocPointerDown(e: MouseEvent) {
  if (el.value && !el.value.contains(e.target as Node)) emit('close');
}

function onDocKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close');
}

function closeOnViewportChange() {
  emit('close');
}

onMounted(async () => {
  await nextTick();
  if (disposed) return;
  const rect = el.value?.getBoundingClientRect();
  if (rect) {
    const pad = 10;
    let left = props.x;
    let top = props.y;
    if (left + rect.width > window.innerWidth - pad) left = Math.max(pad, props.x - rect.width);
    if (top + rect.height > window.innerHeight - pad) top = Math.max(pad, window.innerHeight - rect.height - pad);
    pos.value = { left, top };
  }
  // 打开菜单的按下事件已经结束，直接挂监听即可；避免延时挂载在快速关闭时泄漏全局监听
  window.addEventListener('mousedown', onDocPointerDown, true);
  window.addEventListener('keydown', onDocKey, true);
  window.addEventListener('resize', closeOnViewportChange);
  window.addEventListener('wheel', closeOnViewportChange, { passive: true });
});

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('mousedown', onDocPointerDown, true);
  window.removeEventListener('keydown', onDocKey, true);
  window.removeEventListener('resize', closeOnViewportChange);
  window.removeEventListener('wheel', closeOnViewportChange);
});

function choose(item: MenuEntry) {
  if (item.disabled) return;
  emit('select', item.id);
  emit('close');
}
</script>

<template>
  <Teleport to="body">
    <div
      ref="el"
      class="context-menu"
      :style="{ left: `${pos.left}px`, top: `${pos.top}px` }"
      role="menu"
      @contextmenu.prevent
    >
      <template v-for="item in props.items" :key="item.id">
        <div v-if="item.separatorBefore" class="menu-sep" />
        <button class="menu-item" :class="{ danger: item.danger }" :disabled="item.disabled" role="menuitem" @click="choose(item)">
          <Icon v-if="item.icon" :name="item.icon" :size="15" />
          <span>{{ item.label }}</span>
        </button>
      </template>
    </div>
  </Teleport>
</template>