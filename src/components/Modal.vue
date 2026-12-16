<script setup lang="ts">
/**
 * 服务需求：REQ-052；对应功能：FEAT-042（弹窗通用容器与进入/退出动效）
 */
import { onBeforeUnmount, onMounted } from 'vue';
import Icon from './Icon.vue';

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

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.closeOnEscape) {
    e.stopPropagation();
    emit('close');
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));
</script>

<template>
  <Teleport to="body">
    <div class="modal-backdrop" @mousedown.self="closeOnBackdrop && emit('close')">
      <section
        class="modal"
        :class="{ wide: props.size === 'wide', xwide: props.size === 'xwide' }"
        role="dialog"
        aria-modal="true"
        :aria-label="props.title"
      >
        <header class="modal-head">
          <div>
            <h2 class="modal-title">{{ props.title }}</h2>
            <p v-if="props.subtitle" class="modal-subtitle">{{ props.subtitle }}</p>
          </div>
          <button class="icon-btn" type="button" title="关闭（Esc）" @click="emit('close')">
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