/**
 * 设定卡片字段关联与关系图谱推导（纯函数，无需数据库）
 * 服务需求：REQ-065、REQ-072；对应功能：FEAT-052、FEAT-059；依据：ADR-0008、ADR-0015
 *
 * 规则：
 * 1. 字段值写另一张卡片的完整名称（可多值，用顿号/逗号/分号/斜杠分隔），或写成 [[卡片名称]]，即建立一条关联边；
 * 2. 地点卡片的「上级地点 / 上级 / 所属地点 / 隶属 / 父级」字段指向另一张地点卡片时，同时建立地点上下级包含关系；
 * 3. 不同设定类型允许同名（例如「人族境界 / 妖族境界 / 未分类」里都可能有「渡厄境」）：
 *    先按字段名里的类型线索（如「对位妖族」优先匹配「妖族境界」）消歧，再优先非「未分类」、同类型、字段更完整、更新更晚的卡片；
 * 4. 长文本描述里提到已有卡片标题时，详情页额外给出「文中提及」跳转按钮，但不把正文提及塞进关系图谱，避免图谱过密；
 * 5. 关联完全由 02_设定资料/*.json 的字段内容推导，不额外落库，随完整数据迁移与备份自动保留。
 */
import type { SettingCard } from '../api';

export interface CardRelationEdge {
  id: string;
  fromId: string;
  toId: string;
  fromTitle: string;
  toTitle: string;
  key: string;
  hierarchy: boolean;
}

export interface CardRelations {
  edges: CardRelationEdge[];
  outgoing: Map<string, CardRelationEdge[]>;
  incoming: Map<string, CardRelationEdge[]>;
  parent: Map<string, CardRelationEdge>;
  children: Map<string, CardRelationEdge[]>;
  unresolvedKeys: Map<string, string[]>;
}

export interface ScopedGraph {
  nodes: SettingCard[];
  edges: CardRelationEdge[];
}

export interface CardFieldLinks {
  targets: SettingCard[];
  mentions: SettingCard[];
}

const HIERARCHY_KEYS = ['上级地点', '上级', '所属地点', '隶属', '父级', '上级地域'];
const MENTION_LIMIT_PER_FIELD = 6;
const MENTION_LIMIT_INCOMING = 24;

function isHierarchyField(card: SettingCard, key: string, target: SettingCard) {
  if (card.kind !== '地点' || target.kind !== '地点') return false;
  const k = key.trim();
  return HIERARCHY_KEYS.includes(k) || k.includes('上级');
}

function bracketNames(value: string): string[] {
  const out: string[] = [];
  const bracket = /\[\[\s*([^\][]+?)\s*\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = bracket.exec(value))) {
    const name = m[1].trim();
    if (name) out.push(name);
  }
  return out;
}

interface ValueToken {
  name: string;
  hint: string;
}

function valueTokens(value: string): ValueToken[] {
  const out: ValueToken[] = [];
  const seen = new Set<string>();
  const push = (name: string, hint = '') => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const key = `${cleanName}\u0001${hint.trim()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ name: cleanName, hint: hint.trim() });
  };
  const raw = String(value || '').trim();
  if (!raw) return out;
  for (const name of bracketNames(raw)) push(name);
  const noBrackets = raw.replace(/\[\[\s*([^\][]+?)\s*\]\]/g, '');
  for (const part of noBrackets.split(/[、,，;；/|\n]+/)) {
    const seg = part.trim();
    if (!seg) continue;
    // 「破妄境（人族境界）」里的括号内容作为类型提示参与消歧，既好读又能精确指向同名跨类型卡片
    const annotated = seg.match(/^([^（(]+?)\s*[（(]([^）)]*)[）)]\s*$/);
    if (annotated) push(annotated[1], annotated[2] || '');
    else push(seg);
  }
  push(raw);
  return out;
}

export function buildTitleIndex(cards: SettingCard[]): Map<string, SettingCard[]> {
  const byTitle = new Map<string, SettingCard[]>();
  for (const card of cards) {
    const name = (card.title || '').trim();
    if (!name) continue;
    const list = byTitle.get(name) || [];
    list.push(card);
    byTitle.set(name, list);
  }
  return byTitle;
}

/** 字段名中的类型线索：如「对位妖族」匹配「妖族境界」，「所属势力」匹配「势力」 */
function kindHintScore(fieldKeyRaw: string, targetKindRaw: string): number {
  const fieldKey = String(fieldKeyRaw || '').trim();
  const kind = String(targetKindRaw || '').trim();
  if (!fieldKey || !kind || kind === '未分类') return 0;
  if (fieldKey.includes(kind)) return 6;
  const stripped = kind.replace(/(?:境界|类型|设定|卡片|体系|等级|分类)$/u, '');
  if (stripped.length >= 2 && stripped !== kind && fieldKey.includes(stripped)) return 5;
  return 0;
}

function cardCompleteness(card: SettingCard): number {
  return (card.fields || []).filter((f) => String(f.value || '').trim()).length;
}

function candidateScore(source: SettingCard, fieldKey: string, target: SettingCard): number {
  let score = 0;
  if (target.kind === source.kind) score += 3;
  score += kindHintScore(fieldKey, target.kind);
  if (target.kind && target.kind !== '未分类') score += 2;
  return score;
}

/**
 * 同名多张时的确定性优先级：字段名类型线索 > 同类型 > 非未分类 > 字段更完整 > 更新更晚 > 编号。
 * 返回按优先级排序的候选列表，第一项作为连线与跳转主目标。
 */
export function rankTitleCandidates(
  title: string,
  source: SettingCard,
  fieldKey: string,
  byTitle: Map<string, SettingCard[]>
): SettingCard[] {
  const list = (byTitle.get(String(title || '').trim()) || []).filter((c) => c.id !== source.id);
  if (list.length <= 1) return list.slice();
  return list.slice().sort((a, b) => {
    const diff = candidateScore(source, fieldKey, b) - candidateScore(source, fieldKey, a);
    if (diff !== 0) return diff;
    const complete = cardCompleteness(b) - cardCompleteness(a);
    if (complete !== 0) return complete;
    const updated = String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    if (updated !== 0) return updated;
    return String(a.id).localeCompare(String(b.id));
  });
}

export function resolveFieldTargets(
  card: SettingCard,
  fieldKey: string,
  fieldValue: string,
  cards: SettingCard[],
  byTitleInput?: Map<string, SettingCard[]>
): SettingCard[] {
  const byTitle = byTitleInput || buildTitleIndex(cards);
  const out: SettingCard[] = [];
  const seen = new Set<string>();
  for (const token of valueTokens(fieldValue)) {
    const effectiveKey = token.hint ? `${fieldKey} ${token.hint}` : fieldKey;
    const target = rankTitleCandidates(token.name, card, effectiveKey, byTitle)[0];
    if (!target || target.id === card.id || seen.has(target.id)) continue;
    seen.add(target.id);
    out.push(target);
  }
  return out;
}

export function buildCardRelations(cards: SettingCard[]): CardRelations {
  const edges: CardRelationEdge[] = [];
  const outgoing = new Map<string, CardRelationEdge[]>();
  const incoming = new Map<string, CardRelationEdge[]>();
  const parent = new Map<string, CardRelationEdge>();
  const children = new Map<string, CardRelationEdge[]>();
  const unresolvedKeys = new Map<string, string[]>();
  const byTitle = buildTitleIndex(cards);

  const seen = new Set<string>();
  for (const card of cards) {
    const outList: CardRelationEdge[] = [];
    for (const field of card.fields || []) {
      const key = (field.key || '').trim() || '备注';
      const value = (field.value || '').trim();
      if (!value) continue;
      const matched = resolveFieldTargets(card, key, value, cards, byTitle);
      const brackets = bracketNames(value);
      if (brackets.length) {
        const missing = brackets.filter(
          (name) => rankTitleCandidates(name, card, key, byTitle).length === 0
        );
        if (missing.length) {
          const list = unresolvedKeys.get(card.id) || [];
          list.push(`${key}：${value}`);
          unresolvedKeys.set(card.id, list);
        }
      }
      if (!matched.length) continue;
      for (const target of matched) {
        const id = `${card.id}|${target.id}|${key}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const hierarchy = isHierarchyField(card, key, target);
        const edge: CardRelationEdge = {
          id,
          fromId: card.id,
          toId: target.id,
          fromTitle: card.title,
          toTitle: target.title,
          key,
          hierarchy,
        };
        edges.push(edge);
        outList.push(edge);
        const inc = incoming.get(target.id) || [];
        inc.push(edge);
        incoming.set(target.id, inc);
        if (hierarchy && !parent.has(card.id)) {
          parent.set(card.id, edge);
          const kids = children.get(target.id) || [];
          kids.push(edge);
          children.set(target.id, kids);
        }
      }
    }
    if (outList.length) outgoing.set(card.id, outList);
  }

  return { edges, outgoing, incoming, parent, children, unresolvedKeys };
}

export function getScopedGraph(
  cards: SettingCard[],
  filterKind: string,
  relations?: CardRelations
): ScopedGraph {
  const rel = relations || buildCardRelations(cards);
  if (!filterKind || filterKind === '全部') {
    return { nodes: [...cards], edges: rel.edges };
  }
  const scopeIds = new Set(cards.filter((c) => c.kind === filterKind).map((c) => c.id));
  const included = new Set(scopeIds);
  for (const edge of rel.edges) {
    if (scopeIds.has(edge.fromId) || scopeIds.has(edge.toId)) {
      included.add(edge.fromId);
      included.add(edge.toId);
    }
  }
  return {
    nodes: cards.filter((c) => included.has(c.id)),
    edges: rel.edges.filter((e) => included.has(e.fromId) && included.has(e.toId)),
  };
}

export function describeEdge(edge: CardRelationEdge) {
  return `${edge.fromTitle} —${edge.key}→ ${edge.toTitle}`;
}

/** 字段值里可点击跳转的关联目标（用于详情弹窗逐字段渲染，与关系边共用同一套消歧规则） */
export function relationTargetsForField(
  card: SettingCard,
  fieldKey: string,
  fieldValue: string,
  cards: SettingCard[],
  byTitleInput?: Map<string, SettingCard[]>
): SettingCard[] {
  return resolveFieldTargets(card, fieldKey, fieldValue, cards, byTitleInput);
}

/** 字段值是一段描述文字时，找出其中提到的已有卡片（长标题优先，避免子串重复命中） */
export function findMentionTargets(
  card: SettingCard,
  fieldKey: string,
  fieldValue: string,
  cards: SettingCard[],
  excludeIds: Set<string>,
  byTitleInput?: Map<string, SettingCard[]>
): SettingCard[] {
  const raw = String(fieldValue || '').trim();
  if (!raw) return [];
  const byTitle = byTitleInput || buildTitleIndex(cards);
  const titles = Array.from(byTitle.keys())
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length);
  let rest = raw;
  const out: SettingCard[] = [];
  const seen = new Set<string>(excludeIds);
  for (const title of titles) {
    if (out.length >= MENTION_LIMIT_PER_FIELD) break;
    if (!rest.includes(title)) continue;
    rest = rest.split(title).join('\u0000');
    const target = rankTitleCandidates(title, card, fieldKey, byTitle)[0];
    if (!target || target.id === card.id || seen.has(target.id)) continue;
    seen.add(target.id);
    out.push(target);
  }
  return out;
}

/** 当前卡片每个字段的直接关联与文中提及（详情弹窗一次算完，模板不再重复扫描） */
export function buildCardFieldLinks(
  card: SettingCard,
  cards: SettingCard[]
): CardFieldLinks[] {
  const byTitle = buildTitleIndex(cards);
  return (card.fields || []).map((field) => {
    const key = (field.key || '').trim() || '备注';
    const value = (field.value || '').trim();
    const targets = value ? resolveFieldTargets(card, key, value, cards, byTitle) : [];
    const exclude = new Set<string>(targets.map((t) => t.id));
    const mentions = value ? findMentionTargets(card, key, value, cards, exclude, byTitle) : [];
    return { targets, mentions };
  });
}

/** 其他卡片在字段文字里提到当前卡片（不含已由字段直接关联的卡片），用于反向跳转 */
export function findMentioningCards(
  card: SettingCard,
  cards: SettingCard[],
  excludeIds?: Set<string>
): SettingCard[] {
  const title = String(card.title || '').trim();
  if (title.length < 2) return [];
  const excluded = new Set<string>(excludeIds || []);
  excluded.add(card.id);
  const out: SettingCard[] = [];
  for (const other of cards) {
    if (out.length >= MENTION_LIMIT_INCOMING) break;
    if (excluded.has(other.id)) continue;
    const hit = (other.fields || []).some((f) => String(f.value || '').includes(title));
    if (hit) {
      out.push(other);
      excluded.add(other.id);
    }
  }
  return out;
}