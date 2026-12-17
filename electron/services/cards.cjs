/**
 * 设定卡片纯逻辑：默认类型、固定模板解析、类型归一化
 * 服务需求：REQ-065；对应功能：FEAT-052；依据：ADR-0008（设定卡片类型元数据与关联字段）
 */
'use strict';

const DEFAULT_CARD_TYPES = [
  {
    name: '人物',
    fields: ['身份', '年龄', '外貌', '性格', '所属势力', '师父', '关系', '简介'],
  },
  {
    name: '势力',
    fields: ['类型', '宗主', '所在地', '阵营', '简介'],
  },
  {
    name: '地点',
    fields: ['上级地点', '类型', '所属势力', '简介'],
  },
  {
    name: '道具',
    fields: ['品阶', '持有人', '所在地', '用途', '简介'],
  },
];

const TYPE_NAME_MAX = 20;
const FIELD_COUNT_MAX = 80;
const FIELD_KEY_MAX = 40;
const FIELD_VALUE_MAX = 4000;
const CARD_TITLE_MAX = 80;
const BATCH_MAX = 200;

function cleanText(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function normalizeFieldList(input) {
  const list = Array.isArray(input) ? input : [];
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    let key = '';
    let value = '';
    if (typeof raw === 'string') key = cleanText(raw, FIELD_KEY_MAX);
    else if (raw && typeof raw === 'object') {
      key = cleanText(raw.key, FIELD_KEY_MAX);
      value = cleanText(raw.value, FIELD_VALUE_MAX);
    }
    if (!key) continue;
    const dedupe = `${key}\u0000${value}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push({ key, value });
    if (out.length >= FIELD_COUNT_MAX) break;
  }
  return out;
}

function normalizeTypes(input, existingCards = []) {
  const source = Array.isArray(input) ? input : [];
  const out = [];
  const seen = new Set();
  for (const raw of source) {
    const name = cleanText(raw && typeof raw === 'object' ? raw.name : raw, TYPE_NAME_MAX);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const rawFields = raw && typeof raw === 'object' && Array.isArray(raw.fields) ? raw.fields : [];
    const fields = [];
    const fseen = new Set();
    for (const f of rawFields) {
      const key = cleanText(f, FIELD_KEY_MAX);
      if (!key || fseen.has(key)) continue;
      fseen.add(key);
      fields.push(key);
      if (fields.length >= 40) break;
    }
    out.push({ name, fields, order: out.length });
  }
  for (const card of Array.isArray(existingCards) ? existingCards : []) {
    const kind = cleanText(card && card.kind, TYPE_NAME_MAX);
    if (!kind || seen.has(kind)) continue;
    seen.add(kind);
    out.push({ name: kind, fields: [], order: out.length });
  }
  return out;
}

function defaultCardTypes(cards = []) {
  return normalizeTypes(DEFAULT_CARD_TYPES, cards);
}

/**
 * 解析固定模板文本为卡片草稿；支持单张与用 --- 分隔的多张批次。
 * 严格语法：每张卡片由【类型】【名称】【顺序】【字段】与「字段名：内容」组成。
 * 解析器兼容英文冒号与方括号，但模板与说明统一推荐中文全角冒号「：」。
 */
function parseCardTemplate(text, fallbackKind = '人物') {
  const raw = String(text == null ? '' : text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');
  const blocks = [];
  const warnings = [];
  const errors = [];
  const fb = cleanText(fallbackKind, TYPE_NAME_MAX) || '人物';
  let cur = null;
  let inFields = false;

  function startBlock() {
    cur = { kind: fb, title: '', order: null, fields: [], headerSeen: false };
    blocks.push(cur);
    inFields = false;
  }

  function headerMatch(line) {
    return line.match(/^[【\[]\s*(类型|类别|名称|名字|标题|顺序|排序|字段)\s*[】\]]\s*[:：]?\s*(.*)$/);
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (/^-{3,}$/.test(line)) {
      cur = null;
      inFields = false;
      continue;
    }
    if (/^(#|\/\/|>)/.test(line)) continue;

    const hm = line.match(/^([【\[])\s*(类型|类别|名称|名字|标题|顺序|排序|字段)\s*([】\]])\s*[:：]?\s*(.*)$/);
    if (hm) {
      const label = hm[2];
      const value = (hm[4] || '').trim();
      const isName = label === '名称' || label === '名字' || label === '标题';
      const isKind = label === '类型' || label === '类别';
      if (!cur) startBlock();
      else if ((isName && cur.title) || (isKind && cur.headerSeen && (cur.title || cur.fields.length > 0))) startBlock();
      if (isKind) {
        cur.kind = cleanText(value, TYPE_NAME_MAX) || fb;
        cur.headerSeen = true;
      } else if (isName) {
        cur.title = cleanText(value, CARD_TITLE_MAX);
        cur.headerSeen = true;
      } else if (label === '顺序' || label === '排序') {
        if (value) {
          const n = Number(value);
          if (Number.isFinite(n) && n >= 1) cur.order = Math.floor(n);
          else warnings.push(`第 ${blocks.length} 张卡片的【${label}】不是正整数「${value.slice(0, 16)}」，已按未指定顺序处理`);
        }
      } else if (label === '字段') {
        inFields = true;
      }
      continue;
    }

    const fm = line.match(/^([^:：]{1,40})\s*[:：]\s*(.*)$/);
    if (fm) {
      if (!cur) {
        warnings.push(`已忽略卡片之外的说明行：${line.slice(0, 24)}`);
        continue;
      }
      const key = cleanText(fm[1], FIELD_KEY_MAX);
      const value = cleanText(fm[2], FIELD_VALUE_MAX);
      if (key && value) cur.fields.push({ key, value });
      inFields = true;
      continue;
    }

    if (cur) {
      if (warnings.length < 12) warnings.push(`已忽略无法识别的一行：${line.slice(0, 28)}`);
    }
  }

  const rawCards = blocks.filter((b) => b.title || b.headerSeen || b.fields.length || b.order !== null);
  if (!rawCards.length) {
    errors.push('没有识别到卡片：请使用【类型】、【名称】和【字段】，字段行写成「字段名：内容」。');
  }
  const cards = [];
  rawCards.forEach((b, idx) => {
    if (!b.title) {
      errors.push(`第 ${idx + 1} 张卡片缺少【名称】：每张卡片都必须有一个名称。`);
      return;
    }
    if (cards.length >= BATCH_MAX) {
      errors.push(`一次最多导入 ${BATCH_MAX} 张卡片，请分批粘贴。`);
      return;
    }
    const fields = normalizeFieldList(b.fields);
    cards.push({
      kind: cleanText(b.kind, TYPE_NAME_MAX) || fb,
      title: b.title,
      order: b.order,
      fields,
    });
  });

  return { cards, errors, warnings: warnings.slice(0, 12) };
}

module.exports = {
  DEFAULT_CARD_TYPES,
  TYPE_NAME_MAX,
  FIELD_COUNT_MAX,
  FIELD_KEY_MAX,
  FIELD_VALUE_MAX,
  CARD_TITLE_MAX,
  BATCH_MAX,
  cleanText,
  normalizeFieldList,
  normalizeTypes,
  defaultCardTypes,
  parseCardTemplate,
};