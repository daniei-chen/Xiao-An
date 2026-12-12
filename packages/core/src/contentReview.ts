/** Editorial metadata is optional for legacy records. Absence never means reviewed. */
export interface ContentReview {
  status: 'reviewed' | 'pending';
  revision: string;
  checkedAt: string;
  checks: ('meaning' | 'usage' | 'source' | 'uniqueness' | 'analysis')[];
  note?: string;
}

export interface ContentSource {
  label: string;
  url?: string;
  location?: string;
}

export interface ReviewedContent {
  review?: ContentReview;
  sourceRefs?: ContentSource[];
}

/** Keeps source identity in saved question snapshots after later bank updates. */
export function formatContentSources(content: ReviewedContent): string {
  if (!content.sourceRefs?.length) return '';
  return '\n\n【来源】\n' + content.sourceRefs.map(source =>
    [source.label, source.location, source.url].filter(Boolean).join('\n')).join('\n\n');
}

/** Accepts loaded data so the home screen need not import any content libraries. */
export function summarizeContentReviews(items: readonly { review?: Pick<ContentReview, 'status'> }[]) {
  const reviewed = items.filter((item) => item.review?.status === 'reviewed').length;
  const pending = items.filter((item) => item.review?.status === 'pending').length;
  return { total: items.length, reviewed, pending, unreviewed: items.length - reviewed - pending };
}

/** 2025/2026 安徽省考待核题池透明核查账本（严守不编造红线，仅客观记录核查依据与隔离状态） */
export const PENDING_POOL_AUDIT_SUMMARY = {
  checkedAt: '2026-12-12',
  logicFillPendingCount: 20,
  logicFillStatus: 'quarantined' as const,
  logicFillEvidence:
    '【待核/无法确证】ah25_46..55 与 ah26_46..55 的 20 题参考答案字母已对照考情分析目录两份公开答案摘要，与题库选项[0]一致；因官方逐题权威解析原文缺席且外部页存在反爬验证，严格遵守不编造解析红线，持续隔离于 PENDING_IDIOM_CONTEXT_DRILLS，不混入正式题库。',
  analogyPendingCount: 18,
  analogyStatus: 'quarantined' as const,
  analogyEvidence:
    '【待核/无法确证】18 道类比题因二级辨析分类口径或竞争答案尚无官方定论，持续隔离于 PENDING_ANALOGY_DRILLS，不在正式刷题出现，待后续权威解析核准后再转正。',
} as const;
