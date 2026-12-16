<script setup lang="ts">
/**
 * 服务需求：REQ-032；对应功能：FEAT-017（消息提示渲染）
 */
import { useToastStore } from '../stores/toast';
import Icon from './Icon.vue';

const toast = useToastStore();
</script>

<template>
  <Teleport to="body">
    <div class="toast-stack" aria-live="polite">
      <div
        v-for="item in toast.items"
        :key="item.id"
        class="toast"
        :class="item.kind"
        role="status"
        title="点击关闭"
        @click="toast.dismiss(item.id)"
      >
        <Icon :name="item.kind === 'success' ? 'check' : item.kind === 'error' ? 'warning' : 'info'" :size="15" />
        <span>{{ item.message }}</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  bottom: 16px;
  left: 50%;
  z-index: 2000;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(620px, 82vw);
  padding: 9px 15px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--bg-elevated) 92%, transparent);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-3), inset 0 1px 0 rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(10px);
  color: var(--text-strong);
  font-size: var(--fs-13);
  pointer-events: auto;
  cursor: pointer;
  user-select: none;
  animation: toast-in 0.2s var(--ease-lift);
  transition:
    transform var(--dur-fast) var(--ease-lift),
    border-color var(--dur-fast) linear;
}

.toast:hover {
  transform: translateY(-1px);
  border-color: var(--border-focus);
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.toast.success :deep(.icon) {
  color: var(--green);
}

.toast.error :deep(.icon) {
  color: var(--danger);
}

.toast.info :deep(.icon) {
  color: var(--accent);
}
</style>