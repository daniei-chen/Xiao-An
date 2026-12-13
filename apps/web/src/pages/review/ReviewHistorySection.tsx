import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Compass,
  Cpu,
  FileText,
  Globe2,
  Hash,
  History,
  Shapes,
  Table2,
} from 'lucide-react';
import { ModuleCategory } from '@xingce/core';
import { EmptyStateCard } from '../../components/ui/EmptyStateCard';

export type HistoryCategoryFilter = 'all' | ModuleCategory;

export interface HistoryCategoryMeta {
  id: HistoryCategoryFilter;
  label: string;
  color: string;
}

export interface UnifiedHistoryEntry {
  id: string;
  timestamp: number;
  category: ModuleCategory;
  title: string;
  subtitle: string;
  primaryMetric: string;
  primaryColor: string;
  badge?: string;
}

export interface GroupedHistorySection {
  dayLabel: string;
  entries: UnifiedHistoryEntry[];
}

function renderCategoryIcon(cat: ModuleCategory) {
  if (cat === 'basic_calc') return <Calculator size={15} />;
  if (cat === 'data_analysis' || cat === 'one_table') return <Table2 size={15} />;
  if (cat === 'idioms') return <BookOpen size={15} />;
  if (cat === 'judgment') return <Shapes size={15} />;
  if (cat === 'common_sense') return <Globe2 size={15} />;
  if (cat === 'shenlun') return <FileText size={15} />;
  if (cat === 'theory') return <Compass size={15} />;
  if (cat === 'number_series') return <Hash size={15} />;
  return <Cpu size={15} />;
}

interface ReviewHistorySectionProps {
  categories: HistoryCategoryMeta[];
  selectedCategory: HistoryCategoryFilter;
  groupedHistory: GroupedHistorySection[];
  onSelectCategory: (cat: HistoryCategoryFilter) => void;
  getCategoryColor: (cat: ModuleCategory) => string;
}

/**
 * 复盘中心 — 练习历史时间轴区块。
 */
const HISTORY_PAGE_SIZE = 30;

export const ReviewHistorySection: React.FC<ReviewHistorySectionProps> = ({
  categories,
  selectedCategory,
  groupedHistory,
  onSelectCategory,
  getCategoryColor,
}) => {
  const [visibleLimit, setVisibleLimit] = useState(HISTORY_PAGE_SIZE);

  useEffect(() => {
    setVisibleLimit(HISTORY_PAGE_SIZE);
  }, [selectedCategory]);

  const totalEntries = useMemo(
    () => groupedHistory.reduce((sum, g) => sum + g.entries.length, 0),
    [groupedHistory]
  );

  const visibleGroups = useMemo(() => {
    let remaining = visibleLimit;
    const out: GroupedHistorySection[] = [];
    for (const g of groupedHistory) {
      if (remaining <= 0) break;
      const slice = g.entries.slice(0, remaining);
      remaining -= slice.length;
      if (slice.length > 0) {
        out.push({ dayLabel: g.dayLabel, entries: slice });
      }
    }
    return out;
  }, [groupedHistory, visibleLimit]);

  const remainingEntries = Math.max(0, totalEntries - visibleLimit);

  return (
  <>
    <div className="pill-scroll">
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`chip ${selectedCategory === c.id ? 'active' : ''}`}
          style={{ padding: '7px 13px', fontSize: 12 }}
          onClick={() => onSelectCategory(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>

    {groupedHistory.length === 0 ? (
      <EmptyStateCard
        icon={<History size={22} />}
        title="暂无练习历史"
        description="完成任意一组练习或思维训练后将按日期归档记录"
      />
    ) : (
      <>
        {visibleGroups.map((group) => (
          <div key={group.dayLabel} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="section-label" style={{ marginBottom: 0 }}>
              {group.dayLabel}（{group.entries.length} 次）
            </div>
            <div className="card tablet-2col" style={{ padding: 12, gap: 8 }}>
              {group.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="surface-pill tabular"
                  style={{
                    padding: '11px 13px',
                    borderRadius: 18,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                    <span
                      className="settings-icon"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: getCategoryColor(entry.category),
                      }}
                    >
                      {renderCategoryIcon(entry.category)}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{entry.subtitle}</div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: entry.primaryColor }}>{entry.primaryMetric}</div>
                    {entry.badge ? (
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--text-secondary)',
                          marginTop: 1,
                        }}
                      >
                        {entry.badge}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {remainingEntries > 0 ? (
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ alignSelf: 'center', padding: '9px 18px', fontSize: 13 }}
            onClick={() => setVisibleLimit((n) => n + HISTORY_PAGE_SIZE)}
          >
            加载更多（还有 {remainingEntries} 条）
          </button>
        ) : null}
      </>
    )}
  </>
  );
};
