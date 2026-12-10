import React from 'react';
import { scrollPageToTop } from '../../utils/scroll';

interface PaginationBarProps {
  page: number;
  pageCount: number;
  totalItems?: number;
  unitLabel?: string;
  ariaLabel: string;
  scrollTopOnChange?: boolean;
  onChangePage: (nextPage: number) => void;
}

/**
 * 列表分页统一控件（词库、辨析、考点目录与错题本共用）。
 */
export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  pageCount,
  totalItems,
  unitLabel = '',
  ariaLabel,
  scrollTopOnChange = true,
  onChangePage,
}) => {
  const safeCount = Math.max(1, pageCount);
  const current = Math.min(page, safeCount - 1);
  const go = (next: number) => {
    onChangePage(next);
    if (scrollTopOnChange) scrollPageToTop(false);
  };

  return (
    <nav className="subject-pagination" aria-label={ariaLabel}>
      <button
        type="button"
        className="btn btn-tonal btn-pill"
        disabled={current === 0}
        onClick={() => go(current - 1)}
      >
        上一页
      </button>
      <span className="tabular" aria-live="polite">
        {current + 1} / {safeCount}
        {totalItems !== undefined ? ` · ${totalItems}${unitLabel ? ` ${unitLabel}` : ''}` : ''}
      </span>
      <button
        type="button"
        className="btn btn-tonal btn-pill"
        disabled={current + 1 >= safeCount}
        onClick={() => go(current + 1)}
      >
        下一页
      </button>
    </nav>
  );
};
