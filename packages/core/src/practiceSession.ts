import type { MistakeCauseTag } from './types.js';

/** Small local draft envelope. Content libraries are supplied by the caller. */
export interface PracticeDraft {
  schema: 1;
  scope: string;
  updatedAt: number;
  state: unknown;
}

export function parsePracticeDraft(raw: string | null, scope: string, now = Date.now()): PracticeDraft | null {
  if (!raw || raw.length > 1_000_000) return null;
  try {
    const value = JSON.parse(raw) as Partial<PracticeDraft>;
    if (value.schema !== 1 || value.scope !== scope || !Number.isFinite(value.updatedAt)
      || value.updatedAt! > now + 60_000 || value.updatedAt! < now - 30 * 86400_000
      || !value.state || typeof value.state !== 'object') return null;
    return value as PracticeDraft;
  } catch {
    return null;
  }
}

export function getMistakeCauseTags(category: string): MistakeCauseTag[] {
  if (category === 'idioms') return ['词义不清', '搭配对象', '程度轻重', '感情色彩', '漏看关联线索', '粗心笔误'];
  if (category === 'judgment') return ['关系方向', '关系层级', '必要条件', '对应不完整', '漏看限定条件', '粗心笔误'];
  if (category === 'common_sense' || category === 'theory') return ['概念混淆', '条件遗漏', '时间节点', '原文表述', '粗心笔误'];
  return ['看错时间/单位', '公式记混', '估算偏差', '语境误判', '粗心笔误'];
}
