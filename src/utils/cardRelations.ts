/**
 * 设定卡片字段关联与关系图谱推导（纯函数，无需数据库）
 * 服务需求：REQ-065；对应功能：FEAT-052；依据：ADR-0008（字段同名自动关联与地点层级）
 *
 * 规则：
 * 1. 字段值写另一张卡片的完整名称（可多值，用顿号/逗号/分号/斜杠分隔），或写成 [[卡片名称]]，即建立一条关联边；
 * 2. 地点卡片的「上级地点 / 上级 / 所属地点 / 隶属 / 父级」字段指向另一张地点卡片时，同时建立地点上下级包含关系；
 * 3. 同名卡片多于一张时视为歧义，不自动连线，避免连错对象；
 * 4. 关联完全由 02_设定资料/*.json 的字段内容推导，不额外落库，随完整数据迁移与备份自动保留。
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

const HIERARCHY_KEYS = ['上级地点', '上级', '所属地点', '隶属', '父级', '上级地域'];

function isHierarchyField(card: SettingCard, key: string, target: SettingCard) {
  if (card.kind !== '地点' || target.kind !== '地点') return false;
  const k = key.trim();
  return HIERARCHY_KEYS.includes(k) || k.includes('上级');
}

function candidatesFromValue(value: string): string[] {
  const out: string[] = [];
  const raw = String(value || '').trim();
  if (!raw) return out;
  const bracket = /\[\[\s*([^\][]+?)\s*\]\]/g;
  let m: RegExpExecArray | null;
  while ((m = bracket.exec(raw))) {
    const name = m[1].trim();
    if (name) out.push(name);
  }
  const noBrackets = raw.replace(bracket, '');
  for (const part of noBrackets.split(/[、,，;；/|\n]+/)) {
    let seg = part.trim();
    if (!seg) continue;
    const annotated = seg.match(/^([^（(]+?)\s*[（(][^）)]*[）)]\s*$/);
    if (annotated) seg = annotated[1].trim();
    if (seg) out.push(seg);
  }
  out.push(raw);
  return Array.from(new Set(out));
}

export function buildCardRelations(cards: SettingCard[]): CardRelations {
  const edges: CardRelationEdge[] = [];
  const outgoing = new Map<string, CardRelationEdge[]>();
  const incoming = new Map<string, CardRelationEdge[]>();
  const parent = new Map<string, CardRelationEdge>();
  const children = new Map<string, CardRelationEdge[]>();
  const unresolvedKeys = new Map<string, string[]>();

  const byTitle = new Map<string, SettingCard[]>();
  for (const card of cards) {
    const name = (card.title || '').trim();
    if (!name) continue;
    const list = byTitle.get(name) || [];
    list.push(card);
    byTitle.set(name, list);
  }
  const uniqueByTitle = new Map<string, SettingCard>();
  for (const [name, list] of byTitle) if (list.length === 1) uniqueByTitle.set(name, list[0]);

  const seen = new Set<string>();
  for (const card of cards) {
    const outList: CardRelationEdge[] = [];
    for (const field of card.fields || []) {
      const key = (field.key || '').trim() || '备注';
      const value = (field.value || '').trim();
      if (!value) continue;
      const matched: SettingCard[] = [];
      for (const name of candidatesFromValue(value)) {
        const target = uniqueByTitle.get(name);
        if (target && target.id !== card.id && !matched.some((x) => x.id === target.id)) matched.push(target);
      }
      if (!matched.length) {
        // 值里出现 [[名称]] 但找不到卡片时，记录缺失引用，详情页可提示
        if (/\[\[[^\]]+\]\]/.test(value)) {
          const list = unresolvedKeys.get(card.id) || [];
          list.push(`${key}：${value}`);
          unresolvedKeys.set(card.id, list);
        }
        continue;
      }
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

/** 字段值里可点击跳转的关联目标（用于详情弹窗逐字段渲染） */
export function relationTargetsForField(
  card: SettingCard,
  fieldKey: string,
  fieldValue: string,
  cards: SettingCard[]
): SettingCard[] {
  const tokenSet = new Set(candidatesFromValue(fieldValue));
  return cards.filter((c) => c.id !== card.id && tokenSet.has((c.title || '').trim()));
}