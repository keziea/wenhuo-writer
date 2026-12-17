<script setup lang="ts">
/**
 * 服务需求：REQ-065；对应功能：FEAT-052（设定类型管理：新增、改名、删除、排序与字段预设）
 * 依据：ADR-0008
 */
import { computed, ref } from 'vue';
import { api, type CardType, type SettingCard } from '../api';
import { useAppStore } from '../stores/app';
import { useToastStore } from '../stores/toast';
import { SUGGESTED_CARD_TYPES } from '../utils/cardTemplates';
import Modal from './Modal.vue';
import Icon from './Icon.vue';

const props = defineProps<{
  cardTypes: CardType[];
  cards: SettingCard[];
}>();
const emit = defineEmits<{ (e: 'close'): void; (e: 'saved'): void }>();

const store = useAppStore();
const toast = useToastStore();

interface TypeDraft {
  uid: string;
  name: string;
  fieldsText: string;
  originalName: string | null;
}

let uidSeq = 0;
const drafts = ref<TypeDraft[]>(
  props.cardTypes.map((t) => ({
    uid: `t${++uidSeq}`,
    name: t.name,
    fieldsText: (t.fields || []).join('、'),
    originalName: t.name,
  }))
);
const newName = ref('');
const newFields = ref('');
const saving = ref(false);

const suggestions = computed(() => {
  const existing = new Set(drafts.value.map((d) => d.name.trim()));
  return SUGGESTED_CARD_TYPES.filter((t) => !existing.has(t.name));
});

function addType(nameRaw?: string, fieldsRaw?: string) {
  const name = (nameRaw ?? newName.value).trim().slice(0, 20);
  if (!name) {
    toast.info('先填一个类型名称，例如「宗门」或「境界」');
    return;
  }
  if (drafts.value.some((d) => d.name.trim() === name)) {
    toast.info(`类型「${name}」已经存在`);
    return;
  }
  drafts.value.push({
    uid: `t${++uidSeq}`,
    name,
    fieldsText: (fieldsRaw ?? newFields.value).trim(),
    originalName: null,
  });
  if (nameRaw === undefined) {
    newName.value = '';
    newFields.value = '';
  }
}

function addSuggestion(name: string) {
  const found = SUGGESTED_CARD_TYPES.find((t) => t.name === name);
  if (found) addType(found.name, found.fields.join('、'));
}

function move(index: number, dir: -1 | 1) {
  const target = index + dir;
  if (target < 0 || target >= drafts.value.length) return;
  const list = [...drafts.value];
  [list[index], list[target]] = [list[target], list[index]];
  drafts.value = list;
}

function removeDraft(index: number) {
  drafts.value.splice(index, 1);
}

function splitFields(text: string) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(text || '').split(/[、,，;；|]/)) {
    const key = part.trim().slice(0, 40);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

async function saveTypes() {
  const bookId = store.currentBookId;
  if (!bookId || saving.value) return;
  const names: string[] = [];
  const seen = new Set<string>();
  for (const d of drafts.value) {
    const name = d.name.trim();
    if (!name) {
      toast.info('类型名称不能为空；不需要的类型可以点右侧删除');
      return;
    }
    if (seen.has(name)) {
      toast.info(`类型名称「${name}」重复了`);
      return;
    }
    seen.add(name);
    names.push(name);
  }

  const initialNames = new Set(props.cardTypes.map((t) => t.name));
  const renameMap = new Map<string, string>();
  for (const d of drafts.value) {
    const name = d.name.trim();
    if (d.originalName && d.originalName !== name) renameMap.set(d.originalName, name);
  }
  const keptOriginal = new Set(
    drafts.value.map((d) => d.originalName).filter((x): x is string => !!x)
  );
  const deletedNames = new Set([...initialNames].filter((n) => !keptOriginal.has(n)));

  const patches: Partial<SettingCard>[] = [];
  let movedToUncategorized = false;
  for (const card of props.cards) {
    let nextKind = card.kind;
    if (renameMap.has(card.kind)) nextKind = renameMap.get(card.kind) || card.kind;
    else if (deletedNames.has(card.kind)) {
      nextKind = '未分类';
      movedToUncategorized = true;
    }
    if (nextKind !== card.kind) {
      patches.push({
        id: card.id,
        kind: nextKind,
        title: card.title,
        fields: card.fields,
        order: card.order ?? null,
      });
    }
  }

  const nextTypes: CardType[] = drafts.value.map((d, index) => ({
    name: d.name.trim(),
    fields: splitFields(d.fieldsText),
    order: index,
  }));
  if (movedToUncategorized && !nextTypes.some((t) => t.name === '未分类')) {
    nextTypes.push({ name: '未分类', fields: [], order: nextTypes.length });
  }

  saving.value = true;
  try {
    if (patches.length) {
      await api.saveCards(bookId, patches);
    }
    await api.saveCardTypes(bookId, nextTypes);
    store.cards = await api.listCards(bookId);
    store.cardTypes = await api.listCardTypes(bookId);
    toast.success('设定类型已保存');
    emit('saved');
  } catch (err) {
    toast.error(`保存类型失败：${err instanceof Error ? err.message : String(err)}`);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Modal
    title="管理设定类型"
    subtitle="类型完全自定义：可以新增宗门、境界、功法、法器，也可以改名、排序或删除；删除类型不会删除已有卡片，卡片会归入「未分类」。"
    size="wide"
    @close="emit('close')"
  >
    <div class="type-manager">
      <div v-if="drafts.length" class="type-list">
        <div v-for="(d, i) in drafts" :key="d.uid" class="type-row">
          <div class="type-order">
            <button class="icon-btn sm" type="button" :disabled="i === 0" title="上移" @click="move(i, -1)">
              <Icon name="arrow-up" :size="12" />
            </button>
            <span>{{ i + 1 }}</span>
            <button class="icon-btn sm" type="button" :disabled="i === drafts.length - 1" title="下移" @click="move(i, 1)">
              <Icon name="arrow-down" :size="12" />
            </button>
          </div>
          <input v-model="d.name" class="input type-name" maxlength="20" placeholder="类型名称" />
          <input
            v-model="d.fieldsText"
            class="input type-fields"
            maxlength="500"
            placeholder="字段预设，用顿号分隔：身份、年龄、外貌、简介"
          />
          <button class="icon-btn sm danger" type="button" title="删除这个类型" @click="removeDraft(i)">
            <Icon name="trash" :size="13" />
          </button>
        </div>
      </div>
      <div v-else class="type-empty">当前没有任何类型；在下方添加一个即可，或直接保存让类型栏留空。</div>

      <div class="add-type-box">
        <div class="add-title">
          <Icon name="plus" :size="13" />
          新增类型
        </div>
        <div class="add-row">
          <input
            v-model="newName"
            class="input add-name"
            maxlength="20"
            placeholder="类型名称，如 境界"
            @keydown.enter.prevent="addType()"
          />
          <input
            v-model="newFields"
            class="input add-fields"
            maxlength="500"
            placeholder="字段预设（可选），用顿号分隔：简称、寿元、特征、简介"
            @keydown.enter.prevent="addType()"
          />
          <button class="btn btn-primary" type="button" @click="addType()">添加类型</button>
        </div>
        <div v-if="suggestions.length" class="suggest-row">
          <span class="suggest-label">玄幻 / 修仙常用：</span>
          <button
            v-for="s in suggestions"
            :key="s.name"
            class="suggest-chip"
            type="button"
            :title="`字段预设：${s.fields.join('、')}`"
            @click="addSuggestion(s.name)"
          >
            + {{ s.name }}
          </button>
        </div>
      </div>
      <p class="manager-hint">
        字段预设只影响「新建设定卡片」时的初始字段与固定模板；已有卡片字段不受影响。类型顺序就是类型栏与「全部」列表的分组顺序。
      </p>
    </div>

    <template #footer>
      <div class="left">类型保存在书稿的 02_设定资料/_types.json，随备份与完整数据迁移自动携带</div>
      <button class="btn" type="button" @click="emit('close')">取消</button>
      <button class="btn btn-primary" type="button" :disabled="saving" @click="saveTypes">
        {{ saving ? '保存中…' : '保存类型设置' }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
.type-manager {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.type-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.type-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--bg-inset);
}

.type-order {
  flex: none;
  display: flex;
  align-items: center;
  gap: 1px;
  color: var(--text-faint);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.type-order .icon-btn:disabled {
  opacity: 0.3;
  cursor: default;
}

.type-name {
  width: 112px;
  flex: none;
  height: 32px;
  font-size: var(--fs-12);
  font-weight: 500;
}

.type-fields {
  flex: 1 1 auto;
  min-width: 0;
  height: 32px;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.type-empty {
  padding: 18px;
  border-radius: 11px;
  border: 1px dashed var(--border-strong);
  text-align: center;
  font-size: var(--fs-12);
  color: var(--text-muted);
}

.add-type-box {
  padding: 12px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--accent) 28%, var(--border));
  background: linear-gradient(180deg, var(--accent-softer), transparent 90%), var(--bg-inset);
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.add-title {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: var(--fs-12);
  font-weight: 600;
  color: var(--text-strong);
  letter-spacing: 0.03em;
}

.add-row {
  display: flex;
  gap: 7px;
}

.add-row .input {
  height: 34px;
  font-size: var(--fs-12);
}

.add-name {
  width: 148px;
  flex: none;
}

.add-fields {
  flex: 1 1 auto;
  min-width: 0;
}

.suggest-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
}

.suggest-label {
  font-size: 11px;
  color: var(--text-faint);
}

.suggest-chip {
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: 11px;
  transition: border-color var(--dur-fast) linear, color var(--dur-fast) linear, background-color var(--dur-fast) linear;
}

.suggest-chip:hover {
  border-color: var(--accent);
  color: var(--accent-strong);
  background: var(--accent-softer);
}

.manager-hint {
  margin: 0;
  font-size: 11px;
  color: var(--text-faint);
  line-height: 1.65;
}

@media (max-width: 640px) {
  .type-row { flex-wrap: wrap; }
  .type-name { width: 100%; }
  .add-row { flex-direction: column; }
  .add-name { width: 100%; }
}
</style>