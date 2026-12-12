import React, { useEffect, useMemo, useRef, useState } from 'react';
import '../styles/shenlun-grid.css';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  FileSpreadsheet,
  Flag,
  PenTool,
  Printer,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  PracticeRecord,
  SHENLUN_BUDGET_PRESETS,
  SHENLUN_QUESTION_TYPES,
  SHENLUN_WORKSHOP_ITEMS,
  ShenlunPracticeItem,
  ShenlunQuestionType,
  auditShenlunDraftPro,
  computeShenlunSpaceBudget,
  evaluateShenlunDraft,
  formatExamGridCells,
  uid,
} from '@xingce/core';
import { useViewport } from '../hooks/useViewport';
import { ErrataInlineBanner } from './RunnerParityBars';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playStageChime } from '../utils/sound';

interface ShenlunGridWorkshopProps {
  soundEnabled: boolean;
  initialItemId?: string;
  savedDrafts?: Record<string, string>;
  onUpdateDraft?: (itemId: string, text: string) => void;
  onSavePracticeRecord?: (record: PracticeRecord) => void;
}

const DRAFT_STORAGE_KEY = 'xiaoan_shenlun_drafts_v1';

function loadDraftMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const ShenlunGridWorkshop: React.FC<ShenlunGridWorkshopProps> = ({
  soundEnabled,
  initialItemId,
  savedDrafts,
  onUpdateDraft,
  onSavePracticeRecord,
}) => {
  const { isTablet } = useViewport();
  const [typeFilter, setTypeFilter] = useState<ShenlunQuestionType | 'all'>('all');
  const [drafts, setDrafts] = useState<Record<string, string>>(() => ({
    ...loadDraftMap(),
    ...(savedDrafts ?? {}),
  }));
  const [activeId, setActiveId] = useState<string | null>(initialItemId ?? null);
  const [paperMode, setPaperMode] = useState<'edit' | 'grid'>('edit');
  const [showReview, setShowReview] = useState(false);
  const [manualChecked, setManualChecked] = useState<string[] | undefined>(undefined);
  const [copiedRef, setCopiedRef] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const startMsRef = useRef<number>(Date.now());

  const activeItem: ShenlunPracticeItem | null = useMemo(
    () => (activeId ? SHENLUN_WORKSHOP_ITEMS.find((i) => i.id === activeId) ?? null : null),
    [activeId],
  );

  useEffect(() => {
    if (!initialItemId) return;
    setActiveId(initialItemId);
    setPaperMode('edit');
    setShowReview(false);
    setManualChecked(undefined);
    setSavedNotice(false);
    startMsRef.current = Date.now();
  }, [initialItemId]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // ignore storage quota errors
    }
  }, [drafts]);

  useEffect(() => {
    if (!savedDrafts) return;
    setDrafts((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const [k, v] of Object.entries(savedDrafts)) {
        if (v && !prev[k]) {
          next[k] = v;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [savedDrafts]);

  useEffect(() => {
    if (activeId === null) return;
    return registerBackHandler(() => {
      setActiveId(null);
      return true;
    });
  }, [activeId]);

  const filteredItems = useMemo(
    () =>
      typeFilter === 'all'
        ? SHENLUN_WORKSHOP_ITEMS
        : SHENLUN_WORKSHOP_ITEMS.filter((i) => i.type === typeFilter),
    [typeFilter],
  );

  const openItem = (item: ShenlunPracticeItem) => {
    triggerHaptic('light');
    setActiveId(item.id);
    setPaperMode('edit');
    setShowReview(false);
    setManualChecked(undefined);
    setSavedNotice(false);
    startMsRef.current = Date.now();
  };

  if (!activeItem) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card card-blue" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            <FileSpreadsheet size={14} /> 考场真格子纸工坊 · {SHENLUN_WORKSHOP_ITEMS.length} 道全题型
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>25×N 实景方格 · 口语体检 · 踩分对照</div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
            内置 28 组口语词自动标红与一键替换、100字/行纯正方格预览及逐条踩分自评。
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
            <button
              type="button"
              className={`chip ${typeFilter === 'all' ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setTypeFilter('all')}
            >
              全部 {SHENLUN_WORKSHOP_ITEMS.length} 题
            </button>
            {SHENLUN_QUESTION_TYPES.map((tp) => (
              <button
                key={tp}
                type="button"
                className={`chip ${typeFilter === tp ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => setTypeFilter(tp)}
              >
                {tp} {SHENLUN_WORKSHOP_ITEMS.filter((i) => i.type === tp).length} 题
              </button>
            ))}
          </div>
        </div>

        <div className="tablet-2col" style={{ gap: 10 }}>
          {filteredItems.map((item) => {
            const draftLen = (drafts[item.id] ?? '').trim().length;
            return (
              <button
                key={item.id}
                type="button"
                className="card card-interactive"
                style={{
                  padding: 14,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
                onClick={() => openItem(item)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
                    {item.type}
                  </span>
                  <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: draftLen > 0 ? 'var(--good)' : 'var(--text-muted)' }}>
                    {draftLen > 0 ? `已写 ${draftLen} 字` : `限 ${item.maxChars} 字`}
                  </span>
                </div>
                <strong style={{ fontSize: 16, color: 'var(--text)' }}>{item.title}</strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {item.requirement}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const currentDraft = drafts[activeItem.id] ?? '';
  const grid = formatExamGridCells(currentDraft, 25, activeItem.maxChars);
  const evaluation = evaluateShenlunDraft(activeItem, currentDraft, manualChecked);
  const proAudit = auditShenlunDraftPro(currentDraft, activeItem);
  const matchedPreset =
    SHENLUN_BUDGET_PRESETS.find((p) => Math.abs(p.totalLimit - activeItem.maxChars) <= 50) ??
    SHENLUN_BUDGET_PRESETS[0];
  const budgetPlan = computeShenlunSpaceBudget(
    activeItem.maxChars,
    matchedPreset.modules,
    activeItem.type === '贯彻执行' || activeItem.type === '大作文立意',
  );

  const setDraftText = (next: string) => {
    setDrafts((prev) => ({ ...prev, [activeItem.id]: next }));
    onUpdateDraft?.(activeItem.id, next);
  };

  const escapePrintHtml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const handlePrintGrid = () => {
    triggerHaptic('light');
    const win = window.open('', '_blank', 'width=880,height=1040');
    if (!win) {
      window.print();
      return;
    }
    const rowsHtml = grid.rows
      .map((row, ri) => {
        const startSlot = ri * grid.colsPerRow;
        const endCharCount = startSlot + grid.colsPerRow;
        const cells = row
          .map((ch, ci) => {
            const globalPos = startSlot + ci + 1;
            const over = ch !== '' && globalPos > activeItem.maxChars;
            return `<div class="cell${over ? ' over' : ''}">${escapePrintHtml(ch)}</div>`;
          })
          .join('');
        const mark = endCharCount % 100 === 0 ? `<div class="mark">${endCharCount} 字</div>` : '';
        return `<div class="row-wrap"><div class="row">${cells}</div>${mark}</div>`;
      })
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapePrintHtml(activeItem.title)} - 申论A4格子纸</title><style>@page{size:A4 portrait;margin:12mm;}body{font-family:"Microsoft YaHei","PingFang SC",sans-serif;color:#111;margin:0;}h1{font-size:16px;margin:0 0 4px;}p.meta{font-size:11px;color:#555;margin:0 0 10px;}.row-wrap{margin-bottom:4px;break-inside:avoid;}.row{display:grid;grid-template-columns:repeat(25,1fr);border:1px solid #333;}.cell{aspect-ratio:1;border-right:1px solid #888;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;}.cell:last-child{border-right:none;}.cell.over{background:#ffe5e5;color:#b00020;}.mark{font-size:10px;color:#666;text-align:right;margin-top:1px;}</style></head><body><h1>${escapePrintHtml(activeItem.title)}（${escapePrintHtml(activeItem.type)}）</h1><p class="meta">限 ${activeItem.maxChars} 字 · 实写 ${grid.usedChars} 格 · 25×N 标准考场格子纸</p>${rowsHtml}<script>window.onload=function(){window.focus();window.print();};</script></body></html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleReplaceColloquial = (term: string, suggestion: string) => {
    triggerHaptic('light');
    const primaryFormal = suggestion.split('/')[0].trim();
    setDraftText(currentDraft.split(term).join(primaryFormal));
  };

  const togglePoint = (ptId: string) => {
    const base = manualChecked ?? evaluation.autoMatchedPointIds;
    const set = new Set(base);
    if (set.has(ptId)) set.delete(ptId);
    else set.add(ptId);
    setManualChecked(Array.from(set));
  };

  const handleSaveRecord = () => {
    triggerHaptic('success');
    playStageChime(soundEnabled);
    onSavePracticeRecord?.({
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'shenlun',
      subType: 'shenlun_workshop',
      subTypeLabel: `申论工坊·${activeItem.type}`,
      totalCount: evaluation.maxScore,
      correctCount: evaluation.score,
      durationMs: Math.max(5000, Date.now() - startMsRef.current),
      evaluationKind: 'self_rated',
    });
    setSavedNotice(true);
  };

  const materialPane = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
            {activeItem.type}
          </span>
          <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            建议 {activeItem.targetChars} 字 · 上限 {activeItem.maxChars} 字
          </span>
        </div>
        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{activeItem.title}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', marginTop: 6, lineHeight: 1.5 }}>
          【作答要求】{activeItem.requirement}
        </div>
        <div
          style={{
            marginTop: 10,
            padding: '10px 12px',
            borderRadius: 14,
            background: 'var(--surface-alt)',
            fontSize: 13,
            color: 'var(--text-secondary)',
            lineHeight: 1.7,
          }}
        >
          {activeItem.material}
        </div>
        <div
          style={{
            marginTop: 10,
            padding: '8px 12px',
            borderRadius: 14,
            background: 'rgba(255, 159, 10, 0.12)',
            fontSize: 12,
            color: '#B45309',
            fontWeight: 600,
            lineHeight: 1.5,
          }}
        >
          红线提示：{activeItem.redlineTip}
        </div>
      </div>
    </div>
  );

  const editorPane = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className={`chip ${paperMode === 'edit' ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setPaperMode('edit')}
            >
              <PenTool size={12} /> 写作与体检
            </button>
            <button
              type="button"
              className={`chip ${paperMode === 'grid' ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setPaperMode('grid')}
            >
              <FileSpreadsheet size={12} /> 25×N 格子纸预览
            </button>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={handlePrintGrid}
            >
              <Printer size={12} /> 打印 A4 格子纸
            </button>
          </div>
          <span
            className="tabular"
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: grid.overLimit ? 'var(--bad)' : 'var(--accent)',
            }}
          >
            占格 {grid.usedChars} / {activeItem.maxChars} 格{grid.overLimit ? '（超字数）' : ''}
          </span>
        </div>

        {paperMode === 'edit' ? (
          <textarea
            value={currentDraft}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="请在此按考场逻辑分条作答（总括词前置 + 材料要点加工）…"
            rows={10}
            style={{
              width: '100%',
              border: `1px solid ${grid.overLimit ? 'var(--bad)' : 'var(--border-strong)'}`,
              borderRadius: 14,
              padding: 12,
              background: 'var(--surface)',
              color: 'var(--text)',
              fontSize: 14,
              lineHeight: 1.7,
              resize: 'vertical',
              outline: 'none',
            }}
          />
        ) : (
          <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, width: '100%', minWidth: 0 }}>
              {grid.rows.map((row, ri) => {
                const startSlot = ri * grid.colsPerRow;
                const endCharCount = startSlot + grid.colsPerRow;
                const isMilestone = endCharCount % 100 === 0;
                return (
                  <div key={ri} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${grid.colsPerRow}, minmax(0, 1fr))`,
                        border: '1px solid var(--border-strong)',
                        background: 'var(--surface)',
                      }}
                    >
                      {row.map((ch, ci) => {
                        const globalPos = startSlot + ci + 1;
                        const isOverCell = ch !== '' && globalPos > activeItem.maxChars;
                        return (
                          <div
                            key={ci}
                            style={{
                              aspectRatio: '1',
                              borderRight: ci < grid.colsPerRow - 1 ? '1px solid var(--border)' : 'none',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: 11,
                              fontWeight: 600,
                              background: isOverCell ? 'rgba(255, 59, 48, 0.14)' : 'transparent',
                              color: isOverCell ? 'var(--bad)' : 'var(--text)',
                            }}
                          >
                            {ch}
                          </div>
                        );
                      })}
                    </div>
                    {isMilestone && (
                      <div className="tabular" style={{ fontSize: 10, color: 'var(--text-muted)', textAlign: 'right' }}>
                        {endCharCount} 字行标
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Colloquial detector strip */}
        {evaluation.colloquialHits.length > 0 ? (
          <div
            style={{
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 14,
              background: 'rgba(255, 59, 48, 0.08)',
              border: '1px solid rgba(255, 59, 48, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--bad)' }}>
              <AlertTriangle size={14} /> 检测到 {evaluation.colloquialHits.length} 处偏口语表达（建议替换规范词）
            </div>
            {Array.from(new Map(evaluation.colloquialHits.map((h) => [h.term, h])).values()).map((hit) => (
              <div
                key={hit.term}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}
              >
                <span style={{ fontSize: 12, color: 'var(--text)' }}>
                  「<strong style={{ color: 'var(--bad)' }}>{hit.term}</strong>」→{' '}
                  <strong style={{ color: 'var(--good)' }}>{hit.formalSuggestion}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 11, padding: '3px 10px' }}
                  onClick={() => handleReplaceColloquial(hit.term, hit.formalSuggestion)}
                >
                  <Sparkles size={11} /> 一键规范化
                </button>
              </div>
            ))}
          </div>
        ) : currentDraft.trim().length >= 10 ? (
          <div style={{ marginTop: 8, fontSize: 12, color: 'var(--good)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
            <CheckCircle2 size={14} /> 规范词体检通过：未检出常见口语化低分表达
          </div>
        ) : null}

        {/* v0.2.0 Pro Audit & Space Quota Strip */}
        <div
          style={{
            marginTop: 10,
            padding: '10px 12px',
            borderRadius: 14,
            background: 'var(--surface)',
            border: '1px solid var(--border-strong)',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              篇幅配额建议（防先细后粗 · 推荐填满 {budgetPlan.safeMaxChars} 字内）
            </span>
            <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: proAudit.spaceStatus === 'over' ? 'var(--bad)' : 'var(--text-muted)' }}>
              已写 {proAudit.charCount}/{proAudit.maxChars} 字（{proAudit.fillRatioPct}%）
            </span>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {budgetPlan.allocations.map((al) => (
              <span
                key={al.id}
                className="tabular"
                style={{
                  fontSize: 11,
                  padding: '3px 8px',
                  borderRadius: 99,
                  background: al.isIntroOrBackground ? 'rgba(255,159,10,0.12)' : 'var(--accent-soft)',
                  color: al.isIntroOrBackground ? '#D97706' : 'var(--accent)',
                  fontWeight: 600,
                }}
              >
                {al.label}：约 {al.allocatedChars} 字（{al.gridRows}行）
              </span>
            ))}
          </div>
          {proAudit.typoHits.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>
              错别字/套话预警：{proAudit.typoHits.map((t) => `「${t.wrong}」→${t.suggestion}`).join('；')}
            </div>
          )}
          {proAudit.repeatedCliches.length > 0 && (
            <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>
              名言重复：{proAudit.repeatedCliches.map((c) => `「${c.phrase}」出现${c.count}次`).join('、')}
            </div>
          )}
          {proAudit.suggestions.slice(0, 2).map((sg, idx) => (
            <div key={idx} style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              • {sg}
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ flex: 1, padding: '11px', fontSize: 14 }}
            onClick={() => {
              triggerHaptic('light');
              setShowReview(true);
            }}
          >
            完成作答 · 进入踩分对照
          </button>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '11px 14px', fontSize: 13 }}
            onClick={() => setDraftText('')}
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {showReview && (
        <div className="card card-blue" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 16 }}>要点踩分自评</strong>
            <span className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
              {evaluation.score} / {evaluation.maxScore} 分（{evaluation.coveragePct}%）
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeItem.rubricPoints.map((pt) => {
              const checked = evaluation.checkedPointIds.includes(pt.id);
              const autoHit = evaluation.autoMatchedPointIds.includes(pt.id);
              return (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => togglePoint(pt.id)}
                  style={{
                    border: checked ? '1.5px solid var(--good)' : '1px solid var(--border-strong)',
                    background: checked ? 'rgba(52, 199, 89, 0.10)' : 'var(--surface)',
                    borderRadius: 14,
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: 6,
                      background: checked ? 'var(--good)' : 'var(--surface-alt)',
                      color: checked ? '#ffffff' : 'var(--text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    {checked ? <Check size={13} /> : null}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 13, color: 'var(--text)' }}>{pt.keyword}</strong>
                      <span className="tabular" style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>
                        +{pt.score}分{autoHit ? ' · 关键词命中' : ''}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.5 }}>
                      {pt.summary}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            style={{
              padding: '12px',
              borderRadius: 14,
              background: 'var(--surface)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <BookOpen size={13} /> 参考范文（{activeItem.referenceAnswer.length} 字）
              </span>
              <button
                type="button"
                className="btn btn-soft btn-pill"
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={() => {
                  navigator.clipboard?.writeText(activeItem.referenceAnswer);
                  setCopiedRef(true);
                  window.setTimeout(() => setCopiedRef(false), 1500);
                }}
              >
                <Copy size={11} /> {copiedRef ? '已复制' : '复制范文'}
              </button>
            </div>
            <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
              {activeItem.referenceAnswer}
            </div>
            <ErrataInlineBanner questionId={activeItem.id} moduleKey="shenlun_workshop" />
          </div>

          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '11px', fontSize: 14 }}
            onClick={handleSaveRecord}
            disabled={savedNotice}
          >
            {savedNotice ? '已记入申论练习历史与统计' : '保存本次申论练习记录'}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          type="button"
          className="btn btn-soft btn-pill"
          style={{ fontSize: 12, padding: '6px 12px' }}
          onClick={() => setActiveId(null)}
        >
          <ChevronLeft size={14} /> 返回 {SHENLUN_WORKSHOP_ITEMS.length} 题列表
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
            {activeItem.sourceTag}
          </span>
          <button
            type="button"
            className="btn btn-soft btn-pill"
            style={{ fontSize: 11, padding: '4px 10px' }}
            onClick={() =>
              setErrataTarget({
                questionId: activeItem.id,
                moduleTitle: '申论格子纸工坊',
                prompt: activeItem.title,
              })
            }
          >
            <Flag size={11} /> 纠错
          </button>
        </div>
      </div>

      {isTablet ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, alignItems: 'start' }}>
          {materialPane}
          {editorPane}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {materialPane}
          {editorPane}
        </div>
      )}
      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
