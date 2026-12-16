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
      <TransitionGroup name="toast">
        <div v-for="item in toast.items" :key="item.id" class="toast" :class="item.kind" @click="toast.dismiss(item.id)">
          <Icon :name="item.kind === 'success' ? 'check' : item.kind === 'error' ? 'warning' : 'info'" :size="15" />
          <span>{{ item.message }}</span>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 16px;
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
  padding: 9px 14px;
  border-radius: 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  box-shadow: var(--shadow-2);
  color: var(--text-strong);
  font-size: var(--fs-13);
  pointer-events: auto;
  cursor: pointer;
  user-select: none;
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

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity var(--dur-base) var(--ease-out),
    transform var(--dur-base) var(--ease-out);
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.97);
}
</style>