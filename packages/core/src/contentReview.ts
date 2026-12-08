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

/** Accepts loaded data so the home screen need not import any content libraries. */
export function summarizeContentReviews(items: readonly { review?: Pick<ContentReview, 'status'> }[]) {
  const reviewed = items.filter((item) => item.review?.status === 'reviewed').length;
  const pending = items.filter((item) => item.review?.status === 'pending').length;
  return { total: items.length, reviewed, pending, unreviewed: items.length - reviewed - pending };
}
