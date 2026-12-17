/**
 * 设定卡片推荐类型与固定模板生成
 * 服务需求：REQ-065；对应功能：FEAT-052；依据：ADR-0008
 */
import type { CardType, SettingCard } from '../api';

export interface CardTypeDef {
  name: string;
  fields: string[];
}

export const SUGGESTED_CARD_TYPES: CardTypeDef[] = [
  { name: '宗门', fields: ['类型', '宗主', '山门所在地', '附属势力', '功法传承', '简介'] },
  { name: '境界', fields: ['简称', '寿元', '特征', '能力', '简介'] },
  { name: '功法', fields: ['品阶', '所属宗门', '修炼者', '效果', '简介'] },
  { name: '法器', fields: ['品阶', '持有人', '所在地', '功能', '简介'] },
  { name: '灵物', fields: ['品阶', '产地', '功效', '持有人', '简介'] },
  { name: '种族', fields: ['类型', '栖息地', '特征', '寿元', '简介'] },
  { name: '事件', fields: ['时间', '地点', '参与人物', '结果', '简介'] },
];

export const TYPE_COLOR_KEYS = ['amber', 'jade', 'indigo', 'rose', 'clay', 'moss', 'plum'];

/** 把类型名映射到稳定的色板键（前端只决定 CSS 变量，不写入数据） */
export function typeColorKey(kind: string, fallbackIndex = 0) {
  let hash = fallbackIndex + 7;
  for (let i = 0; i < kind.length; i++) hash = (hash * 31 + kind.charCodeAt(i)) >>> 0;
  return TYPE_COLOR_KEYS[hash % TYPE_COLOR_KEYS.length];
}

export function buildCardTemplate(kindDef: CardTypeDef, count = 1) {
  const fields = kindDef.fields && kindDef.fields.length ? kindDef.fields : ['身份', '简介'];
  const n = Math.max(1, Math.min(30, Math.floor(Number(count) || 1)));
  const lines: string[] = [
    '# 文火设定卡片固定模板（可整段复制给 AI；AI 按格式返回后粘贴到「固定模板 / 批量导入」）',
    '# 使用约定：',
    '# 1. 每张卡片以【类型】开头，必须写【名称】；【名称】是唯一称呼，其他卡片字段写完全相同的名称即可自动关联。',
    '# 2. 【顺序】可选正整数：数字越小越靠前；批量创建 16 个境界时按 1 到 16 填写，保存后自动按顺序排列。',
    '# 3. 【字段】单独一行；之后每行一个字段，字段名与内容之间必须用中文全角冒号「：」分隔，例如「地点：木川郡」。',
    '# 4. 不要用空格、英文逗号、中文逗号分隔字段名与内容；一个字段只占一行，内容较长可写在冒号后同一行。',
    '# 5. 多个字段值写多张卡片名称时用顿号「、」分隔，例如「关系：沈青梧、苏晚」；地点层级用「上级地点：木川郡」。',
    '# 6. 多张卡片之间用单独一行 --- 分隔；本段 # 说明保留或删除都不影响导入。',
    '# 7. 文火完全离线、不含 AI；请把本模板交给你常用的 AI 创作内容，再把结果整段粘回本窗口。',
    '---',
  ];
  for (let i = 0; i < n; i++) {
    lines.push(`【类型】${kindDef.name}`);
    lines.push('【名称】');
    lines.push(`【顺序】${i + 1}`);
    lines.push('【字段】');
    for (const field of fields) lines.push(`${field}：`);
    if (i < n - 1) lines.push('---');
  }
  return lines.join('\n');
}

/** 将已有卡片序列化为固定格式（用于单卡模板预览/复制） */
export function serializeCardTemplate(card: SettingCard) {
  const lines = [`【类型】${card.kind}`, `【名称】${card.title}`];
  if (card.order != null) lines.push(`【顺序】${card.order}`);
  lines.push('【字段】');
  for (const f of card.fields || []) lines.push(`${f.key}：${f.value}`);
  return lines.join('\n');
}

export function mergeTypeDefs(types: CardType[]): CardTypeDef[] {
  return types.map((t) => ({ name: t.name, fields: [...(t.fields || [])] }));
}