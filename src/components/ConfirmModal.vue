<script setup lang="ts">
/**
 * 服务需求：REQ-013、REQ-022、REQ-025；对应功能：FEAT-023、FEAT-024（破坏性操作二次确认）
 */
import Modal from './Modal.vue';
import Icon from './Icon.vue';

withDefaults(
  defineProps<{
    title: string;
    message: string;
    detail?: string;
    confirmText?: string;
    cancelText?: string;
    danger?: boolean;
  }>(),
  { detail: '', confirmText: '确认', cancelText: '取消', danger: false }
);
const emit = defineEmits<{ (e: 'confirm'): void; (e: 'cancel'): void }>();
</script>

<template>
  <Modal :title="title" @close="emit('cancel')">
    <div class="confirm-body">
      <div class="confirm-icon" :class="{ danger }">
        <Icon :name="danger ? 'warning' : 'info'" :size="20" />
      </div>
      <div>
        <p class="confirm-message">{{ message }}</p>
        <p v-if="detail" class="confirm-detail">{{ detail }}</p>
      </div>
    </div>
    <template #footer>
      <button class="btn" type="button" @click="emit('cancel')">{{ cancelText }}</button>
      <button class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" type="button" @click="emit('confirm')">
        {{ confirmText }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.confirm-body {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 6px 0 10px;
}

.confirm-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-strong);
}

.confirm-icon.danger {
  background: var(--danger-soft);
  color: var(--danger);
}

.confirm-message {
  margin: 2px 0 0;
  color: var(--text-strong);
  font-size: var(--fs-14);
  line-height: 1.65;
}

.confirm-detail {
  margin: 7px 0 0;
  color: var(--text-muted);
  font-size: var(--fs-12);
  line-height: 1.7;
}
</style>