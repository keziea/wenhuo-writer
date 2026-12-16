<script setup lang="ts">
/**
 * 服务需求：REQ-052；对应功能：FEAT-042（弹窗通用容器与进入/退出动效）
 */
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import Icon from './Icon.vue';
import { modalStack } from '../utils/modalStack';

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    size?: 'default' | 'wide' | 'xwide';
    closeOnBackdrop?: boolean;
    closeOnEscape?: boolean;
  }>(),
  { subtitle: '', size: 'default', closeOnBackdrop: true, closeOnEscape: true }
);
const emit = defineEmits<{ (e: 'close'): void }>();

const panelRef = ref<HTMLElement | null>(null);
const modalId = Symbol('modal');
let previousFocus: HTMLElement | null = null;
let disposed = false;

// 多层弹窗（如确认框盖在快照弹窗上）只让最上层响应 Esc / Tab 陷阱
function isTopModal() {
  return modalStack[modalStack.length - 1] === modalId;
}

function isComposingEvent(e: KeyboardEvent) {
  return e.isComposing || e.keyCode === 229;
}

function focusEnabled(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null || el === document.activeElement);
}

function onKeydown(e: KeyboardEvent) {
  if (!isTopModal()) return;
  if (isComposingEvent(e)) return;
  if (e.key === 'Escape' && props.closeOnEscape) {
    e.stopPropagation();
    emit('close');
    return;
  }
  if (e.key === 'Tab') {
    const root = panelRef.value;
    if (!root) return;
    const items = focusEnabled(root);
    if (!items.length) {
      e.preventDefault();
      root.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (e.shiftKey) {
      if (!active || active === root || active === first || !root.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !root.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }
}

onMounted(async () => {
  previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  modalStack.push(modalId);
  window.addEventListener('keydown', onKeydown, true);
  await nextTick();
  if (disposed) return;
  const root = panelRef.value;
  if (!root) return;
  const current = document.activeElement;
  if (!current || !root.contains(current)) {
    const preferred = root.querySelector<HTMLElement>('[autofocus]');
    (preferred || root).focus();
  }
});

onBeforeUnmount(() => {
  disposed = true;
  const idx = modalStack.indexOf(modalId);
  if (idx >= 0) modalStack.splice(idx, 1);
  window.removeEventListener('keydown', onKeydown, true);
  if (previousFocus && document.contains(previousFocus)) {
    try {
      previousFocus.focus();
    } catch (_) {
      // ignore
    }
  }
});
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @mousedown.self="isTopModal() && closeOnBackdrop && emit('close')">
      <section
        ref="panelRef"
        class="modal"
        :class="{ wide: props.size === 'wide', xwide: props.size === 'xwide' }"
        role="dialog"
        aria-modal="true"
        :aria-label="props.title"
        tabindex="-1"
      >
        <header class="modal-head">
          <div>
            <h2 class="modal-title">{{ props.title }}</h2>
            <p v-if="props.subtitle" class="modal-subtitle">{{ props.subtitle }}</p>
          </div>
          <button class="icon-btn" type="button" title="关闭（Esc）" aria-label="关闭" @click="emit('close')">
            <Icon name="x" :size="17" />
          </button>
        </header>
        <div class="modal-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="modal-foot">
          <slot name="footer" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.modal:focus {
  outline: none;
}
</style>