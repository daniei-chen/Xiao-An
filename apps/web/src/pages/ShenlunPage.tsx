import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Lightbulb,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  ANHUI_CASE_MATERIALS,
  ANHUI_PAPER_PROFILES,
  AnhuiPaperId,
  AuxiliaryDrillPrefs,
  AuxiliaryStudyState,
  COUNTERMEASURE_CATEGORIES,
  COUNTERMEASURE_FRAMEWORK,
  CountermeasureItem,
  DocFormatQuizItem,
  FORMAL_TERM_PAIRS,
  MistakeItem,
  OFFICIAL_DOC_FORMATS,
  OfficialDocFormat,
  PracticeRecord,
  SHENLUN_16SET_HIGH_RISK_CASES,
  SHENLUN_BUDGET_PRESETS,
  SHENLUN_COUNTERMEASURES,
  SHENLUN_DIALECTICAL_ESSAYS,
  SHENLUN_DOC_20_CHECKLIST,
  SHENLUN_ERROR_DIAGNOSIS_CASES,
  SHENLUN_EXAM_REDLINES,
  SHENLUN_FORMAT_QUICK_RULES,
  SHENLUN_POINT_SPOT_DRILLS,
  SHENLUN_SUBHEADING_DRILLS,
  SHENLUN_SUPERORDINATE_DRILLS,
  ShenlunErrorCase,
  ShenlunExamRedline,
  buildDocFormatQuizBatch,
  buildFormalTermSpeedBatch,
  buildSuperordinateBatch,
  computeShenlunSpaceBudget,
  prioritizeUnseenDrills,
} from '@xingce/core';
import { SegmentedControl } from '../components/SegmentedControl';
import { ShenlunGridWorkshop } from '../components/ShenlunGridWorkshop';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { QuickFlashcardItem, QuickFlashcardStream } from '../components/QuickFlashcardStream';
import { PaginationBar } from '../components/ui/PaginationBar';

const ShenlunFormatBugView = lazy(() =>
  import('../components/ShenlunFormatBugView').then((m) => ({ default: m.ShenlunFormatBugView }))
);
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playRecordBreakSound, playStageChime, playTilePopSound, playWrongSound } from '../utils/sound';
import { stableOptionOrder } from '../utils/optionOrder';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';

export type ShenlunTab = 'workshop' | 'countermeasures' | 'formats' | 'redlines' | 'anhui' | 'saved';

interface ShenlunPageProps {
  initialTab?: ShenlunTab;
  initialPaper?: AnhuiPaperId;
  initialWorkshopId?: string;
  savedIds: string[];
  masteredIds: string[];
  auxiliaryState?: AuxiliaryStudyState;
  soundEnabled: boolean;
  onToggleSaved: (id: string) => void;
  onToggleMastered: (id: string) => void;
  onToggleSound: () => void;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onAddCustomIdiom?: (input: { word: string; explanation: string }) => unknown;
  onSavePracticeRecord?: (record: PracticeRecord) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onBack: () => void;
}

function renderClozeText(
  text: string,
  terms: string[],
  clozeOn: boolean,
  revealedSet: Set<string>,
  onReveal: (key: string) => void,
  itemId: string
): React.ReactNode {
  if (!clozeOn || terms.length === 0) return text;
  const escaped = terms
    .slice()
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(re);
  return parts.map((part, idx) => {
    if (terms.includes(part)) {
      const key = `${itemId}::${part}::${idx}`;
      const revealed = revealedSet.has(key);
      return (
        <button
          key={key}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('light');
            onReveal(key);
          }}
          style={{
            border: 'none',
            borderRadius: 10,
            padding: '1px 7px',
            margin: '0 2px',
            fontSize: 'inherit',
            fontWeight: 700,
            cursor: 'pointer',
            background: revealed ? 'rgba(52, 199, 89, 0.14)' : 'var(--accent)',
            color: revealed ? 'var(--good)' : '#ffffff',
            transition: 'all 0.16s ease',
          }}
          title={revealed ? '已翻开' : '点击核对高频规范词'}
        >
          {revealed ? part : '点击回忆'}
        </button>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function elementBadge(val: boolean | 'optional', label: string) {
  const bg =
    val === true
      ? 'rgba(52, 199, 89, 0.14)'
      : val === 'optional'
        ? 'rgba(255, 159, 10, 0.14)'
        : 'rgba(134, 134, 139, 0.12)';
  const color =
    val === true ? 'var(--good)' : val === 'optional' ? '#D97706' : 'var(--text-muted)';
  const mark = val === true ? '必写' : val === 'optional' ? '视题干' : '不写';
  return (
    <span
      style={{
        fontSize: 10.5,
        fontWeight: 700,
        padding: '2px 7.5px',
        borderRadius: 999,
        background: bg,
        color,
        whiteSpace: 'nowrap',
      }}
    >
      {label}·{mark}
    </span>
  );
}

export const ShenlunPage: React.FC<ShenlunPageProps> = ({
  initialTab = 'countermeasures',
  initialPaper = 'A',
  initialWorkshopId,
  savedIds,
  masteredIds,
  auxiliaryState,
  soundEnabled,
  onToggleSaved,
  onToggleMastered,
  onToggleSound,
  onUpdateAuxiliaryState,
  onRecordFsrs,
  onAddCustomIdiom,
  onSavePracticeRecord,
  onMistake,
  onBack,
}) => {
  const [tab, setTab] = useState<ShenlunTab>(initialWorkshopId ? 'workshop' : initialTab);
  const [cmCat, setCmCat] = useState<'全部' | CountermeasureItem['category']>('全部');
  const [cmSearch, setCmSearch] = useState('');
  const [clozeMode, setClozeMode] = useState(false);
  const [revealedCloze, setRevealedCloze] = useState<Set<string>>(() => new Set());
  const [showFramework, setShowFramework] = useState(false);

  // Official doc formats state
  const [docGroup, setDocGroup] = useState<'全部' | OfficialDocFormat['group']>('全部');
  const [expandedDocId, setExpandedDocId] = useState<string | null>('doc_changyi');
  const [formatQuiz, setFormatQuiz] = useState<DocFormatQuizItem[] | null>(null);
  const [fqIdx, setFqIdx] = useState(0);
  const [fqPicked, setFqPicked] = useState<number | null>(null);
  const [fqHits, setFqHits] = useState(0);
  const [fqDone, setFqDone] = useState(false);

  // Anhui A/B/C state
  const [anhuiPaper, setAnhuiPaper] = useState<AnhuiPaperId>(initialPaper);
  const [showEssayFramework, setShowEssayFramework] = useState(false);
  const [revealedTerms, setRevealedTerms] = useState<Set<string>>(() => new Set());

  // Copy toast
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Redlines self-check & v0.0.60 error diagnosis / point-spot state
  const [redlineGroup, setRedlineGroup] = useState<'全部' | ShenlunExamRedline['group']>('全部');
  const [checkedRedlines, setCheckedRedlines] = useState<Set<string>>(() => new Set());
  const [termPage, setTermPage] = useState(0);
  const [redlineSubView, setRedlineSubView] = useState<'rules' | 'diagnosis' | 'spot' | 'cases' | 'superordinate' | 'budget' | 'dialectical'>('rules');
  const [diagRootFilter, setDiagRootFilter] = useState<'全部' | ShenlunErrorCase['rootCause']>('全部');
  const [diagPage, setDiagPage] = useState(0);
  const [diagRevealed, setDiagRevealed] = useState<Set<string>>(() => new Set());
  const [spotIdx, setSpotIdx] = useState(0);
  const [supDomain, setSupDomain] = useState<'全部' | '民生服务' | '数字治理' | '产业发展' | '法治监管' | '文化生态' | '基层减负'>('全部');
  const [supPage, setSupPage] = useState(0);
  const [supQuiz, setSupQuiz] = useState<ReturnType<typeof buildSuperordinateBatch> | null>(null);
  const [supIdx, setSupIdx] = useState(0);
  const [supPicked, setSupPicked] = useState<number | null>(null);
  const [supHits, setSupHits] = useState(0);
  const [supDone, setSupDone] = useState(false);
  const [budgetPresetId, setBudgetPresetId] = useState(SHENLUN_BUDGET_PRESETS[0].id);
  const [budgetIntroPct, setBudgetIntroPct] = useState(28);
  const [showDoc20Checklist, setShowDoc20Checklist] = useState(false);
  const [doc20Cat, setDoc20Cat] = useState<'全部' | '全格式规范类' | '半格式实务类' | '去格式归纳类'>('全部');
  const [spotPickedMap, setSpotPickedMap] = useState<Record<string, string[]>>({});
  const [spotRevealedAll, setSpotRevealedAll] = useState(false);

  useEffect(() => {
    setTermPage(0);
  }, [anhuiPaper]);

  const savedSet = useMemo(() => new Set(savedIds), [savedIds]);
  const masteredSet = useMemo(() => new Set(masteredIds), [masteredIds]);

  useEffect(() => {
    scrollPageToTop(false);
  }, [tab]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (formatQuiz) {
        setFormatQuiz(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [formatQuiz, onBack]);

  const copyText = async (text: string, label = '已复制到剪贴板') => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic('light');
      setCopyToast(label);
      window.setTimeout(() => setCopyToast((c) => (c === label ? null : c)), 1600);
    } catch {
      setCopyToast('当前环境不支持自动复制，可长按选中文本');
      window.setTimeout(() => setCopyToast(null), 1800);
    }
  };

  const toggleRevealCloze = (key: string) => {
    setRevealedCloze((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const startFormatQuiz = () => {
    triggerHaptic('light');
    setFormatQuiz(buildDocFormatQuizBatch(8));
    setFqIdx(0);
    setFqPicked(null);
    setFqHits(0);
    setFqDone(false);
    scrollPageToTop(false);
  };

  const pickFormatAnswer = (idx: number) => {
    if (!formatQuiz || fqPicked !== null) return;
    const item = formatQuiz[fqIdx];
    setFqPicked(idx);
    const ok = idx === item.answerIndex;
    if (ok) {
      setFqHits((h) => h + 1);
      playTilePopSound(soundEnabled, fqIdx);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  const nextFormatQuestion = () => {
    if (!formatQuiz) return;
    if (fqIdx + 1 >= formatQuiz.length) {
      setFqDone(true);
      if (fqHits >= formatQuiz.length - 1) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
    } else {
      setFqIdx((i) => i + 1);
      setFqPicked(null);
    }
  };

  const filteredCountermeasures = useMemo(() => {
    const q = cmSearch.trim();
    return SHENLUN_COUNTERMEASURES.filter((item) => {
      if (cmCat !== '全部' && item.category !== cmCat) return false;
      if (!q) return true;
      return (
        item.actionTitle.includes(q) ||
        item.fullTemplate.includes(q) ||
        item.painTriggers.some((t) => t.includes(q)) ||
        item.category.includes(q)
      );
    });
  }, [cmCat, cmSearch]);

  const filteredDocs = useMemo(() => {
    if (docGroup === '全部') return OFFICIAL_DOC_FORMATS;
    return OFFICIAL_DOC_FORMATS.filter((d) => d.group === docGroup);
  }, [docGroup]);

  const activeProfile = useMemo(
    () => ANHUI_PAPER_PROFILES.find((p) => p.id === anhuiPaper) ?? ANHUI_PAPER_PROFILES[0],
    [anhuiPaper]
  );

  const activeCases = useMemo(
    () => ANHUI_CASE_MATERIALS.filter((c) => c.paper === anhuiPaper),
    [anhuiPaper]
  );

  const activeTerms = useMemo(
    () => FORMAL_TERM_PAIRS.filter((t) => t.paper === anhuiPaper || t.paper === 'ALL'),
    [anhuiPaper]
  );

  const totalItemsCount =
    SHENLUN_COUNTERMEASURES.length + OFFICIAL_DOC_FORMATS.length + ANHUI_CASE_MATERIALS.length;

  // =========================================================================
  // FORMAT QUIZ SUB-VIEW
  // =========================================================================
  const [formatBugOpen, setFormatBugOpen] = useState(false);
  const [formalTermState, setFormalTermState] = useState<{ items: MicroDrillItem[]; totalPoolCount: number } | null>(null);
  const [subheadingState, setSubheadingState] = useState<{ items: MicroDrillItem[]; totalPoolCount: number } | null>(null);
  const [termFlashItems, setTermFlashItems] = useState<QuickFlashcardItem[] | null>(null);

  const startFormalTermSpeed = () => {
    triggerHaptic('light');
    const all = buildFormalTermSpeedBatch(FORMAL_TERM_PAIRS.length);
    const { batch, totalPool } = prioritizeUnseenDrills(all, auxiliaryState?.microSeenIds, 10);
    setFormalTermState({
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: d.scene,
        prompt: d.prompt,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  const startSubheadingSpeed = () => {
    triggerHaptic('light');
    const { batch, totalPool } = prioritizeUnseenDrills(
      SHENLUN_SUBHEADING_DRILLS,
      auxiliaryState?.microSeenIds,
      10
    );
    setSubheadingState({
      totalPoolCount: totalPool,
      items: batch.map((d) => ({
        id: d.id,
        tagLabel: `小标题 · ${d.theme}`,
        prompt: d.prompt,
        highlightSegments: d.segments,
        options: d.options,
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.explanation,
      })),
    });
  };

  if (formatBugOpen) {
    return (
      <Suspense fallback={<div className="app-shell" role="status">正在载入公文找茬…</div>}>
        <ShenlunFormatBugView
          soundEnabled={soundEnabled}
          passedBugIds={auxiliaryState?.shenlunFormatPassedIds}
          onPassBugId={(id) =>
            onUpdateAuxiliaryState?.((prev) => {
              const cur = prev.shenlunFormatPassedIds ?? [];
              if (cur.includes(id)) return prev;
              return { ...prev, shenlunFormatPassedIds: [...cur, id] };
            })
          }
          onBack={() => setFormatBugOpen(false)}
        />
      </Suspense>
    );
  }

  if (formalTermState) {
    return (
      <MicroDrillRunner
        title="规范词 5 秒快选"
        backLabel="申论"
        category="shenlun"
        subType="shenlun_formal_term_speed"
        items={formalTermState.items}
        totalPoolCount={formalTermState.totalPoolCount}
        soundEnabled={soundEnabled}
        defaultFastFlow
        drillPrefs={auxiliaryState?.drillPrefs}
        seenIds={auxiliaryState?.microSeenIds}
        onMarkSeen={(ids) =>
          onUpdateAuxiliaryState?.((prev) => ({
            ...prev,
            microSeenIds: Array.from(new Set([...ids, ...(prev.microSeenIds ?? [])])).slice(0, 1200),
          }))
        }
        onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
          onUpdateAuxiliaryState?.((prev) => ({ ...prev, drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch } }))
        }
        onRecordFsrs={onRecordFsrs}
        onToggleSound={onToggleSound}
        onCompleteSession={(rec, mistakes) => {
          onSavePracticeRecord?.(rec);
          mistakes.forEach((m) => onMistake?.(m));
        }}
        onMistake={onMistake}
        onRestart={startFormalTermSpeed}
        onExit={() => setFormalTermState(null)}
      />
    );
  }

  if (subheadingState) {
    return (
      <MicroDrillRunner
        title="材料提炼小标题"
        backLabel="申论"
        category="shenlun"
        subType="shenlun_subheading_speed"
        items={subheadingState.items}
        totalPoolCount={subheadingState.totalPoolCount}
        soundEnabled={soundEnabled}
        defaultFastFlow
        drillPrefs={auxiliaryState?.drillPrefs}
        seenIds={auxiliaryState?.microSeenIds}
        onMarkSeen={(ids) =>
          onUpdateAuxiliaryState?.((prev) => ({
            ...prev,
            microSeenIds: Array.from(new Set([...ids, ...(prev.microSeenIds ?? [])])).slice(0, 1200),
          }))
        }
        onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
          onUpdateAuxiliaryState?.((prev) => ({ ...prev, drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch } }))
        }
        onRecordFsrs={onRecordFsrs}
        onToggleSound={onToggleSound}
        onCompleteSession={(rec, mistakes) => {
          onSavePracticeRecord?.(rec);
          mistakes.forEach((m) => onMistake?.(m));
        }}
        onMistake={onMistake}
        onRestart={startSubheadingSpeed}
        onExit={() => setSubheadingState(null)}
      />
    );
  }

  if (termFlashItems) {
    return (
      <QuickFlashcardStream
        title="申论规范词闪卡"
        backLabel="规范词"
        items={termFlashItems}
        onRateFsrs={(cardId, known) => onRecordFsrs?.(`shenlun_term:${cardId}`, { correct: known, elapsedSec: known ? 3 : 8 })}
        onBack={() => setTermFlashItems(null)}
      />
    );
  }

  if (formatQuiz) {
    const cur = formatQuiz[fqIdx];
    const acc = Math.round((fqHits / Math.max(1, formatQuiz.length)) * 100);
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setFormatQuiz(null)}>
            <ChevronLeft size={21} /> 返回格式表
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>公文格式 1 分钟快测</span>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        <div className="tablet-game-stage" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {fqDone ? (
            <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '26px 18px', borderRadius: 24 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--accent)', fontSize: 12.5, fontWeight: 700 }}>
                <Award size={15} /> 公文格式避坑快测完成
              </div>
              <div className="tabular" style={{ fontSize: 42, fontWeight: 800, color: acc >= 80 ? 'var(--good)' : 'var(--accent)', margin: '8px 0 4px' }}>
                {acc}%
              </div>
              <div className="tabular" style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                答对 {fqHits} / {formatQuiz.length} 题 · {acc === 100 ? '考场格式分稳拿满分！' : '错题对应公文已记牢，考前再刷一遍！'}
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
                <button type="button" className="btn btn-pill" onClick={() => setFormatQuiz(null)}>
                  返回格式大全
                </button>
                <button type="button" className="btn btn-primary btn-pill" onClick={startFormatQuiz}>
                  <RotateCcw size={14} /> 再测一轮
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
                <span style={{ color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
                  第 {fqIdx + 1} / {formatQuiz.length} 题
                </span>
                <span>已答对 {fqHits} 题</span>
              </div>

              <div className="card" style={{ padding: '18px 16px', borderRadius: 24 }}>
                <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, color: 'var(--text)' }}>
                  {cur.question}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9, marginTop: 16 }}>
                  {stableOptionOrder(cur.options.length, cur.id).map((realIdx, dispIdx) => {
                    const opt = cur.options[realIdx];
                    const answered = fqPicked !== null;
                    const isRight = realIdx === cur.answerIndex;
                    const isWrong = answered && fqPicked === realIdx && !isRight;
                    return (
                      <button
                        key={realIdx}
                        type="button"
                        disabled={answered}
                        onClick={() => pickFormatAnswer(realIdx)}
                        className={`btn tile-pressable ${isWrong ? 'anim-shake' : ''}`}
                        style={{
                          justifyContent: 'space-between',
                          padding: '13px 14px',
                          borderRadius: 18,
                          textAlign: 'left',
                          fontSize: 14,
                          border:
                            answered && isRight
                              ? '1.5px solid var(--good)'
                              : isWrong
                                ? '1.5px solid var(--bad)'
                                : '0.5px solid var(--border)',
                          background:
                            answered && isRight
                              ? 'rgba(52, 199, 89, 0.13)'
                              : isWrong
                                ? 'rgba(255, 59, 48, 0.12)'
                                : 'var(--surface-elevated)',
                          color: answered && isRight ? 'var(--good)' : isWrong ? 'var(--bad)' : 'var(--text)',
                        }}
                      >
                        <span>
                          <strong>{String.fromCharCode(65 + dispIdx)}.</strong> {opt}
                        </span>
                        {answered && isRight ? <CheckCircle2 size={16} /> : null}
                        {isWrong ? <XCircle size={16} /> : null}
                      </button>
                    );
                  })}
                </div>

                {fqPicked !== null ? (
                  <div className="anim-pop" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 18, background: 'var(--surface-alt)' }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: fqPicked === cur.answerIndex ? 'var(--good)' : 'var(--bad)', marginBottom: 4 }}>
                      {fqPicked === cur.answerIndex ? '✓ 判断准确！' : '× 易错提醒'}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                      {cur.explanation}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ width: '100%', marginTop: 12, padding: '11px' }}
                      onClick={nextFormatQuestion}
                    >
                      {fqIdx + 1 >= formatQuiz.length ? '查看测验成绩' : '下一题'}
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      {copyToast ? (
        <div className="center-hud center-hud--good" style={{ minWidth: 0, padding: '9px 18px' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--good)' }}>{copyToast}</span>
        </div>
      ) : null}

      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16.5, letterSpacing: '-0.02em' }}>申论提分宝库</span>
        <span
          className="tabular"
          style={{
            fontSize: 11.5,
            fontWeight: 700,
            color: 'var(--accent)',
            background: 'var(--accent-soft)',
            padding: '4px 10px',
            borderRadius: 999,
          }}
        >
          已背 {masteredIds.length}/{totalItemsCount}
        </span>
      </div>

      {/* 6-Tab Segmented Switcher */}
      <SegmentedControl
        value={tab}
        onChange={(v) => setTab(v as ShenlunTab)}
        options={[
          { id: 'countermeasures', label: '对策' },
          { id: 'workshop', label: '工坊' },
          { id: 'formats', label: '格式' },
          { id: 'redlines', label: '红线' },
          { id: 'anhui', label: '安徽' },
          { id: 'saved', label: `收藏(${savedIds.length})` },
        ]}
      />

      {tab === 'workshop' && (
        <ShenlunGridWorkshop
          soundEnabled={soundEnabled}
          initialItemId={initialWorkshopId}
          savedDrafts={auxiliaryState?.shenlunWorkshopDrafts}
          onUpdateDraft={(itemId, text) =>
            onUpdateAuxiliaryState?.((prev) => ({
              ...prev,
              shenlunWorkshopDrafts: { ...(prev.shenlunWorkshopDrafts ?? {}), [itemId]: text },
            }))
          }
          onSavePracticeRecord={onSavePracticeRecord}
        />
      )}

      {/* =====================================================================
          TAB 1: 提出对策题万能对策积累
         ===================================================================== */}
      {tab === 'countermeasures' && (
        <>
          {/* 4-Step Framework & Cloze Study Bar */}
          <div className="card card-blue" style={{ padding: '13px 15px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setShowFramework((v) => !v)}
                style={{
                  border: 'none',
                  background: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 14,
                  fontWeight: 700,
                  color: 'var(--accent)',
                }}
              >
                <Lightbulb size={15} /> 提出对策 4 步审题与踩分框架
                {showFramework ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              <button
                type="button"
                className={`chip ${clozeMode ? 'active' : ''}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 12px', fontSize: 12 }}
                onClick={() => {
                  triggerHaptic('light');
                  setClozeMode((v) => !v);
                  setRevealedCloze(new Set());
                }}
              >
                {clozeMode ? <EyeOff size={13} /> : <Eye size={13} />}
                {clozeMode ? '填空自测中' : '开启填空背诵'}
              </button>
            </div>

            {showFramework ? (
              <div className="tablet-2col" style={{ gap: 8 }}>
                {COUNTERMEASURE_FRAMEWORK.map((f) => (
                  <div
                    key={f.step}
                    style={{
                      background: 'var(--surface-elevated)',
                      borderRadius: 14,
                      padding: '10px 12px',
                      boxShadow: 'var(--shadow-elevated)',
                    }}
                  >
                    <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--accent)' }}>{f.step}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3, lineHeight: 1.5 }}>{f.desc}</div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          {/* Search + Category Pills */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                color="var(--text-muted)"
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              />
              <input
                className="input-field"
                style={{ paddingLeft: 35, paddingTop: 9, paddingBottom: 9, fontSize: 13.5 }}
                placeholder="搜痛点词或对策（如：推诿、首违不罚、资金、老人、滞销）"
                value={cmSearch}
                onChange={(e) => setCmSearch(e.target.value)}
              />
            </div>
            <div className="pill-scroll">
              {(['全部', ...COUNTERMEASURE_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`chip ${cmCat === cat ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: 12 }}
                  onClick={() => setCmCat(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Countermeasure Cards */}
          <div className="tablet-2col" style={{ gap: 11 }}>
            {filteredCountermeasures.map((item) => {
              const saved = savedSet.has(item.id);
              const mastered = masteredSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className="card"
                  style={{
                    padding: '15px 16px',
                    borderRadius: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                    borderColor: mastered ? 'rgba(52, 199, 89, 0.35)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          color: 'var(--accent)',
                          background: 'var(--accent-soft)',
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {item.category}
                      </span>
                      <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--text)', marginTop: 6, lineHeight: 1.4 }}>
                        {item.actionTitle}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{
                          width: 31,
                          height: 31,
                          color: mastered ? 'var(--good)' : 'var(--text-muted)',
                          background: mastered ? 'rgba(52,199,89,0.14)' : 'var(--surface-elevated)',
                        }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleMastered(item.id);
                        }}
                        title={mastered ? '已背掌握' : '标记已背'}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{
                          width: 31,
                          height: 31,
                          color: saved ? '#F59E0B' : 'var(--text-muted)',
                        }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleSaved(item.id);
                        }}
                        title={saved ? '取消收藏' : '收藏本条'}
                      >
                        <Star size={14} fill={saved ? '#F59E0B' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 31, height: 31, color: 'var(--text-muted)' }}
                        onClick={() => copyText(`${item.actionTitle}。${item.fullTemplate}`, '已复制满分对策')}
                        title="复制对策模板"
                      >
                        <Copy size={13.5} />
                      </button>
                    </div>
                  </div>

                  {/* Pain Trigger Tags */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>材料痛点：</span>
                    {item.painTriggers.map((t) => (
                      <span
                        key={t}
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: 'var(--bad)',
                          background: 'rgba(255, 59, 48, 0.09)',
                          padding: '1.5px 7.5px',
                          borderRadius: 999,
                        }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  {/* Full Exam Template with Interactive Cloze */}
                  <div
                    style={{
                      fontSize: 13.5,
                      lineHeight: 1.7,
                      color: 'var(--text)',
                      background: 'var(--surface-elevated)',
                      padding: '11px 13px',
                      borderRadius: 18,
                      boxShadow: 'var(--shadow-elevated)',
                    }}
                  >
                    {renderClozeText(
                      item.fullTemplate,
                      item.clozeTerms,
                      clozeMode,
                      revealedCloze,
                      toggleRevealCloze,
                      item.id
                    )}
                  </div>

                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    🎯 <strong style={{ color: 'var(--accent)' }}>考场用法：</strong>
                    {item.examTip}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  20 种公文五要素排雷清单（速查核对）
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  按「全格式规范 / 半格式实务 / 去格式归纳」核对标题、称谓、案由、收尾与落款
                </div>
              </div>
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 12, padding: '6px 12px' }}
                onClick={() => setShowDoc20Checklist((v) => !v)}
              >
                {showDoc20Checklist ? '收起 20 项清单' : '展开 20 项清单'}
              </button>
            </div>
            {showDoc20Checklist && (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '全格式规范类', '半格式实务类', '去格式归纳类'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`chip ${doc20Cat === cat ? 'chip--active' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => setDoc20Cat(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="tablet-2col" style={{ gap: 8 }}>
                  {SHENLUN_DOC_20_CHECKLIST.filter((d) => doc20Cat === '全部' || d.category === doc20Cat).map((doc20) => (
                    <div
                      key={doc20.id}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 13, color: 'var(--text)' }}>{doc20.name}</strong>
                        <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{doc20.category}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>标题{doc20.needTitle ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>称谓{doc20.needSalutation ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>案由{doc20.needBackgroundOpening ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>收尾{doc20.needClosingCall ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>落款{doc20.needSignDate ? '✓' : '×'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>{doc20.redlineTrap}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* =====================================================================
          TAB 2: 申论公文格式大全 + 1 分钟快测
         ===================================================================== */}
      {tab === 'formats' && (
        <>
          <div className="card card-blue" style={{ padding: '14px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>
                  16 种高频公文格式 + 考场 10 秒判定 4 张底牌
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  先按 4 张底牌定格式，再点开具体文种看答题卡排版样板与扣分雷区
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary btn-pill" style={{ padding: '9px 15px', fontSize: 13 }} onClick={startFormatQuiz}>
                  <Sparkles size={14} /> 格式 1 分钟快测
                </button>
                <button type="button" className="btn btn-tonal btn-pill" style={{ padding: '9px 15px', fontSize: 13 }} onClick={() => setFormatBugOpen(true)}>
                  公文格式找茬 (12 份)
                </button>
              </div>
            </div>
            <div className="tablet-2col" style={{ gap: 8 }}>
              {SHENLUN_FORMAT_QUICK_RULES.map((rule) => (
                <div key={rule.id} style={{ background: 'var(--surface-elevated)', borderRadius: 18, padding: '10px 12px', boxShadow: 'var(--shadow-elevated)' }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent)' }}>{rule.category}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text)', marginTop: 3 }}>{rule.elements}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.5 }}>
                    常见文种：{rule.signalWords}
                  </div>
                  <div style={{ fontSize: 11, color: '#B45309', marginTop: 3, lineHeight: 1.5 }}>
                    ⚠ {rule.pitfall}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pill-scroll">
            {(['全部', '标准全格式', '讲话发言类', '调研方案类', '简报提纲类'] as const).map((g) => (
              <button
                key={g}
                type="button"
                className={`chip ${docGroup === g ? 'active' : ''}`}
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => setDocGroup(g)}
              >
                {g}
              </button>
            ))}
          </div>

          <div className="tablet-2col" style={{ gap: 11 }}>
            {filteredDocs.map((doc) => {
              const isOpen = expandedDocId === doc.id;
              const saved = savedSet.has(doc.id);
              const mastered = masteredSet.has(doc.id);
              return (
                <div
                  key={doc.id}
                  className="card"
                  style={{
                    padding: '14px 15px',
                    borderRadius: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    borderColor: mastered ? 'rgba(52, 199, 89, 0.35)' : undefined,
                  }}
                >
                  <div
                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}
                    onClick={() => setExpandedDocId(isOpen ? null : doc.id)}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                        <FileText size={15} color="var(--accent)" />
                        <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{doc.name}</span>
                        <span style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>{doc.group}</span>
                      </div>
                      {doc.alias ? (
                        <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>{doc.alias}</div>
                      ) : null}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{
                          width: 30,
                          height: 30,
                          color: mastered ? 'var(--good)' : 'var(--text-muted)',
                          background: mastered ? 'rgba(52,199,89,0.14)' : 'var(--surface-elevated)',
                        }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleMastered(doc.id);
                        }}
                      >
                        <Check size={13.5} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 30, height: 30, color: saved ? '#F59E0B' : 'var(--text-muted)' }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleSaved(doc.id);
                        }}
                      >
                        <Star size={13.5} fill={saved ? '#F59E0B' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 30, height: 30, color: 'var(--text-muted)' }}
                        onClick={() => setExpandedDocId(isOpen ? null : doc.id)}
                      >
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* 4-Element Traffic Light Row */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {elementBadge(doc.hasTitle, '标题')}
                    {elementBadge(doc.hasSalutation, '称谓')}
                    {elementBadge(doc.hasSignature, '落款')}
                    {elementBadge(doc.hasDate, '日期')}
                  </div>

                  {isOpen ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 6, borderTop: '0.5px solid var(--border)' }}>
                      {/* Realistic Exam Sheet Visual Layout Preview */}
                      <div
                        style={{
                          background: 'var(--surface-elevated)',
                          borderRadius: 18,
                          padding: '14px 15px',
                          border: '1px dashed rgba(0, 122, 255, 0.28)',
                          boxShadow: 'var(--shadow-elevated)',
                          fontSize: 12.5,
                          lineHeight: 1.7,
                          color: 'var(--text)',
                        }}
                      >
                        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 14, color: 'var(--accent)', marginBottom: 8 }}>
                          {doc.sampleTitle}
                        </div>
                        {doc.sampleSalutation ? (
                          <div style={{ fontWeight: 700, marginBottom: 4 }}>{doc.sampleSalutation}</div>
                        ) : null}
                        {doc.sampleBody.map((para, i) => (
                          <div key={i} style={{ textIndent: '2em', marginBottom: 4, color: 'var(--text-secondary)' }}>
                            {para.trim()}
                          </div>
                        ))}
                        {doc.sampleSign ? (
                          <div style={{ textAlign: 'right', fontWeight: 700, marginTop: 8 }}>{doc.sampleSign}</div>
                        ) : null}
                        {doc.sampleDate ? (
                          <div className="tabular" style={{ textAlign: 'right', fontSize: 12, color: 'var(--text-muted)' }}>
                            {doc.sampleDate}
                          </div>
                        ) : null}
                      </div>

                      {/* Structure Rules */}
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div><strong style={{ color: 'var(--text)' }}>标题写法：</strong>{doc.titleRule}</div>
                        <div><strong style={{ color: 'var(--text)' }}>称谓规则：</strong>{doc.salutationRule}</div>
                        <div><strong style={{ color: 'var(--text)' }}>落款日期：</strong>{doc.closingRule}</div>
                      </div>

                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--bad)',
                          background: 'rgba(255, 59, 48, 0.08)',
                          padding: '8px 11px',
                          borderRadius: 14,
                          lineHeight: 1.5,
                        }}
                      >
                        ⚠️ {doc.pitfall}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  20 种公文五要素排雷清单（速查核对）
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  按「全格式规范 / 半格式实务 / 去格式归纳」核对标题、称谓、案由、收尾与落款
                </div>
              </div>
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 12, padding: '6px 12px' }}
                onClick={() => setShowDoc20Checklist((v) => !v)}
              >
                {showDoc20Checklist ? '收起 20 项清单' : '展开 20 项清单'}
              </button>
            </div>
            {showDoc20Checklist && (
              <>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '全格式规范类', '半格式实务类', '去格式归纳类'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={`chip ${doc20Cat === cat ? 'chip--active' : ''}`}
                      style={{ fontSize: 12, padding: '5px 10px' }}
                      onClick={() => setDoc20Cat(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <div className="tablet-2col" style={{ gap: 8 }}>
                  {SHENLUN_DOC_20_CHECKLIST.filter((d) => doc20Cat === '全部' || d.category === doc20Cat).map((doc20) => (
                    <div
                      key={doc20.id}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 13, color: 'var(--text)' }}>{doc20.name}</strong>
                        <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{doc20.category}</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 11 }}>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>标题{doc20.needTitle ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>称谓{doc20.needSalutation ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>案由{doc20.needBackgroundOpening ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>收尾{doc20.needClosingCall ? '✓' : '×'}</span>
                        <span className="chip" style={{ padding: '2px 6px', fontSize: 11 }}>落款{doc20.needSignDate ? '✓' : '×'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>{doc20.redlineTrap}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* =====================================================================
          TAB 3: 安徽三套卷子专属申论素材库 (A卷 / B卷 / C卷)
         ===================================================================== */}
      {tab === 'anhui' && (
        <>
          <SegmentedControl
            value={anhuiPaper}
            onChange={(v) => {
              setAnhuiPaper(v as AnhuiPaperId);
              setShowEssayFramework(false);
            }}
            options={[
              { id: 'A', label: 'A卷 · 省市综合' },
              { id: 'B', label: 'B卷 · 县乡基层' },
              { id: 'C', label: 'C卷 · 行政执法' },
            ]}
          />

          {/* Anhui Paper Profile & Essay Template Card */}
          <div className="card card-blue" style={{ padding: '16px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{activeProfile.name}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--accent)',
                      background: 'var(--surface-elevated)',
                      padding: '2.5px 9px',
                      borderRadius: 999,
                      boxShadow: 'var(--shadow-elevated)',
                    }}
                  >
                    {activeProfile.badge}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                  适用岗位：{activeProfile.targetPosts}
                </div>
              </div>
              <button
                type="button"
                className="chip active"
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => setShowEssayFramework((v) => !v)}
              >
                {showEssayFramework ? '收起大作文模板' : '展开本卷大作文框架'}
              </button>
            </div>

            <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
              <strong>核心命题方向：</strong>{activeProfile.coreFocus}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              🎯 <strong style={{ color: 'var(--accent)' }}>阅卷高分视角：</strong>{activeProfile.toneGuide}
            </div>

            {showEssayFramework ? (
              <div
                className="anim-pop"
                style={{
                  background: 'var(--surface-elevated)',
                  borderRadius: 18,
                  padding: '13px 15px',
                  boxShadow: 'var(--shadow-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  fontSize: 12.5,
                  lineHeight: 1.7,
                }}
              >
                <div style={{ fontWeight: 800, color: 'var(--accent)', fontSize: 13.5 }}>高分拟题示范</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {activeProfile.essayTitles.map((t) => (
                    <div key={t} style={{ fontWeight: 700, color: 'var(--text)' }}>• 《{t}》</div>
                  ))}
                </div>
                <div style={{ borderTop: '0.5px solid var(--border)', paddingTop: 8 }}>
                  <strong>凤头开头：</strong>{activeProfile.essayFramework.opening}
                </div>
                <div>
                  <strong>三段分论点参考：</strong>
                  {activeProfile.essayFramework.subPoints.map((sp, i) => (
                    <div key={i} style={{ marginTop: 3, color: 'var(--text-secondary)' }}>{sp}</div>
                  ))}
                </div>
                <div>
                  <strong>豹尾升华：</strong>{activeProfile.essayFramework.ending}
                </div>
              </div>
            ) : null}
          </div>

          {/* Anhui Local Case Cards */}
          <div className="section-label">安徽 {anhuiPaper} 卷本土硬核案例与金句（{activeCases.length} 篇）</div>
          <div className="tablet-2col" style={{ gap: 11 }}>
            {activeCases.map((item) => {
              const saved = savedSet.has(item.id);
              const mastered = masteredSet.has(item.id);
              return (
                <div
                  key={item.id}
                  className="card"
                  style={{
                    padding: '16px 16px',
                    borderRadius: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                    borderColor: mastered ? 'rgba(52, 199, 89, 0.35)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 700,
                          color: 'var(--accent)',
                          background: 'var(--accent-soft)',
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {item.topic}
                      </span>
                      <div style={{ fontSize: 16.5, fontWeight: 800, color: 'var(--text)', marginTop: 6, lineHeight: 1.4 }}>
                        {item.title}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{
                          width: 31,
                          height: 31,
                          color: mastered ? 'var(--good)' : 'var(--text-muted)',
                          background: mastered ? 'rgba(52,199,89,0.14)' : 'var(--surface-elevated)',
                        }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleMastered(item.id);
                        }}
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 31, height: 31, color: saved ? '#F59E0B' : 'var(--text-muted)' }}
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleSaved(item.id);
                        }}
                      >
                        <Star size={14} fill={saved ? '#F59E0B' : 'none'} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-icon"
                        style={{ width: 31, height: 31, color: 'var(--text-muted)' }}
                        onClick={() => copyText(`${item.title}\n${item.summary}\n金句：${item.goldenSentence}`, '已复制素材与金句')}
                      >
                        <Copy size={13.5} />
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: 13.5, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                    {item.summary}
                  </div>

                  {/* Highlighted Golden Sentence Box */}
                  <div
                    style={{
                      background: 'var(--surface-elevated)',
                      borderLeft: '3px solid var(--accent)',
                      borderRadius: 14,
                      padding: '9px 12px',
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--text)',
                      lineHeight: 1.5,
                      boxShadow: 'var(--shadow-elevated)',
                    }}
                  >
                    ✨ 金句：「{item.goldenSentence}」
                  </div>

                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    📌 {item.examAngle}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Casual -> Formal Term Converter (10 / page) */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div className="section-label" style={{ margin: 0 }}>大白话 → 申论规范词速记（总库 {FORMAL_TERM_PAIRS.length} 组 · 本卷适配 {activeTerms.length} 组）</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => {
                  triggerHaptic('light');
                  setTermFlashItems(
                    activeTerms.map((pair) => ({
                      id: pair.id,
                      tag: pair.scene,
                      front: `大白话：${pair.casual}`,
                      hint: '先在脑中提炼申论规范表达，再翻卡核对',
                      back: pair.formal,
                    }))
                  );
                }}
              >
                <Sparkles size={12} /> 单手闪卡 ({activeTerms.length})
              </button>
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={startFormalTermSpeed}
              >
                <Zap size={12} /> 5 秒快选 (10 题)
              </button>
              <button
                type="button"
                className="chip"
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={startSubheadingSpeed}
              >
                <Sparkles size={12} /> 材料提炼小标题 (30 题)
              </button>
            </div>
          </div>
          <div className="tablet-2col" style={{ gap: 9 }}>
            {activeTerms.slice(termPage * 10, termPage * 10 + 10).map((pair) => {
              const revealed = revealedTerms.has(pair.id);
              return (
                <div
                  key={pair.id}
                  className="card"
                  style={{ padding: '12px 14px', borderRadius: 18, cursor: 'pointer' }}
                  onClick={() => {
                    triggerHaptic('light');
                    setRevealedTerms((prev) => {
                      const next = new Set(prev);
                      if (next.has(pair.id)) next.delete(pair.id);
                      else next.add(pair.id);
                      return next;
                    });
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>{pair.scene}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {onAddCustomIdiom ? (
                        <button
                          type="button"
                          className="chip"
                          style={{ fontSize: 11, padding: '2px 8px' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic('light');
                            onAddCustomIdiom({
                              word: pair.formal,
                              explanation: `大白话：${pair.casual} → 申论规范词：${pair.formal}（${pair.scene}）`,
                            });
                            setCopyToast('已收进个人闪卡本');
                            window.setTimeout(() => setCopyToast(null), 1600);
                          }}
                        >
                          收进闪卡本
                        </button>
                      ) : null}
                      <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>
                        {revealed ? '点击隐藏' : '点击翻看规范词'}
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>大白话：{pair.casual}</div>
                  <div
                    style={{
                      marginTop: 7,
                      padding: '7px 11px',
                      borderRadius: 14,
                      fontSize: 13.5,
                      fontWeight: 700,
                      background: revealed ? 'rgba(52, 199, 89, 0.12)' : 'var(--accent-soft)',
                      color: revealed ? 'var(--good)' : 'var(--accent)',
                    }}
                  >
                    {revealed ? `✓ ${pair.formal}` : '先在脑中提炼申论规范表达，再点此核对'}
                  </div>
                </div>
              );
            })}
          </div>
          <PaginationBar
            page={Math.min(termPage, Math.max(0, Math.ceil(activeTerms.length / 10) - 1))}
            pageCount={Math.max(1, Math.ceil(activeTerms.length / 10))}
            totalItems={activeTerms.length}
            unitLabel="组"
            ariaLabel="申论规范词分页"
            onChangePage={setTermPage}
          />
        </>
      )}

      {/* =====================================================================
          TAB: 考场 10 条死规矩与改写对照
         ===================================================================== */}
      {tab === 'redlines' && (() => {
        const diagFiltered = SHENLUN_ERROR_DIAGNOSIS_CASES.filter(
          (c) => diagRootFilter === '全部' || c.rootCause === diagRootFilter
        );
        const diagPageCount = Math.max(1, Math.ceil(diagFiltered.length / 10));
        const safeDiagPage = Math.min(diagPage, diagPageCount - 1);
        const curSpot = SHENLUN_POINT_SPOT_DRILLS[Math.min(spotIdx, SHENLUN_POINT_SPOT_DRILLS.length - 1)];
        const pickedSpanIds = curSpot ? (spotPickedMap[curSpot.id] ?? []) : [];
        const pickedSet = new Set(pickedSpanIds);
        const totalPointSpans = curSpot ? curSpot.spans.filter((s) => s.isPoint).length : 0;
        const hitPointSpans = curSpot ? curSpot.spans.filter((s) => s.isPoint && pickedSet.has(s.id)).length : 0;

        return (
        <>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([
              { id: 'rules', label: '10条死规矩' },
              { id: 'diagnosis', label: '50例诊断' },
              { id: 'spot', label: '20题划点' },
              { id: 'cases', label: '14题真题病历' },
              { id: 'superordinate', label: '60上位词特训' },
              { id: 'budget', label: '篇幅预算器' },
              { id: 'dialectical', label: '12辩证立意' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`chip ${redlineSubView === opt.id ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '6px 12px' }}
                onClick={() => setRedlineSubView(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {redlineSubView === 'rules' && (
          <>
          <div className="card card-blue" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  考场 10 条死规矩 · 改写对照
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                  源自 16 套真卷 80 题共性掉分复盘 · 点卡片标记自查完成
                </div>
              </div>
              {checkedRedlines.size > 0 ? (
                <button
                  type="button"
                  className="chip"
                  style={{ padding: '4px 10px', fontSize: 11 }}
                  onClick={() => setCheckedRedlines(new Set())}
                >
                  重置
                </button>
              ) : null}
            </div>
            <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'rgba(0, 122, 255, 0.14)', overflow: 'hidden' }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.round((checkedRedlines.size / SHENLUN_EXAM_REDLINES.length) * 100)}%`,
                    background: 'var(--good)',
                    borderRadius: 99,
                    transition: 'width 0.25s ease',
                  }}
                />
              </div>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                已自查 {checkedRedlines.size} / {SHENLUN_EXAM_REDLINES.length}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {(['全部', '小题六条', '大作文四条'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${redlineGroup === g ? 'active' : ''}`}
                  style={{ padding: '5px 12px', fontSize: 12 }}
                  onClick={() => setRedlineGroup(g)}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="tablet-2col" style={{ gap: 10 }}>
            {SHENLUN_EXAM_REDLINES.filter((r) => redlineGroup === '全部' || r.group === redlineGroup).map((item) => {
              const checked = checkedRedlines.has(item.id);
              return (
                <div
                  key={item.id}
                  className="card"
                  style={{
                    padding: 16,
                    borderRadius: 24,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    borderColor: checked ? 'rgba(52, 199, 89, 0.45)' : undefined,
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    setCheckedRedlines((prev) => {
                      const next = new Set(prev);
                      if (next.has(item.id)) next.delete(item.id);
                      else next.add(item.id);
                      return next;
                    });
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: '#ffffff',
                          background: item.group === '小题六条' ? '#007AFF' : '#5856D6',
                          padding: '2px 8px',
                          borderRadius: 999,
                          flexShrink: 0,
                        }}
                      >
                        {item.code}
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                    </div>
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 999,
                        border: checked ? 'none' : '1.5px solid var(--border-strong)',
                        background: checked ? 'var(--good)' : 'transparent',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {checked ? <Check size={13} /> : null}
                    </span>
                  </div>

                  <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                    {item.rule}
                  </div>

                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '8px 10px', borderRadius: 14 }}>
                    <strong>失分写法：</strong>{item.badSample}
                  </div>

                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '8px 10px', borderRadius: 14 }}>
                    <strong>改写示范：</strong>{item.goodSample}
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)' }}>
                    {item.checkpoint}
                  </div>
                </div>
              );
            })}
          </div>
          </>
          )}

          {redlineSubView === 'diagnosis' && (
            <>
              <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  申论常见 50 例错因对比诊断
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  点击卡片先识别丢分病灶，再翻看高分改写对照
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {(['全部', '先细后粗', '缺上位词', '脱离材料', '格式串位', '立意跑偏'] as const).map((rc) => (
                    <button
                      key={rc}
                      type="button"
                      className={`chip ${diagRootFilter === rc ? 'active' : ''}`}
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={() => {
                        setDiagRootFilter(rc);
                        setDiagPage(0);
                      }}
                    >
                      {rc}
                    </button>
                  ))}
                </div>
              </div>
              <div className="tablet-2col" style={{ gap: 10 }}>
                {diagFiltered.slice(safeDiagPage * 10, safeDiagPage * 10 + 10).map((item) => {
                  const open = diagRevealed.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className="card"
                      style={{ padding: 14, borderRadius: 24, cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 8 }}
                      onClick={() => {
                        triggerHaptic('light');
                        setDiagRevealed((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.id)) next.delete(item.id);
                          else next.add(item.id);
                          return next;
                        });
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                          {item.rootCause} · {item.questionType}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.paperRef}</span>
                      </div>
                      <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--bad)', background: 'rgba(255, 59, 48, 0.08)', padding: '8px 10px', borderRadius: 14 }}>
                        <strong>失分作答：</strong>{item.flawedDraft}
                      </div>
                      {open ? (
                        <>
                          <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)', padding: '4px 6px' }}>
                            <strong>错因诊断：</strong>{item.diagnosis}
                          </div>
                          <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--good)', background: 'rgba(52, 199, 89, 0.1)', padding: '8px 10px', borderRadius: 14 }}>
                            <strong>高分改写：</strong>{item.upgradedDraft}
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                          点击查看错因诊断与高分改写
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              <PaginationBar
                page={safeDiagPage}
                pageCount={diagPageCount}
                totalItems={diagFiltered.length}
                unitLabel="例"
                ariaLabel="错因诊断分页"
                onChangePage={setDiagPage}
              />
            </>
          )}

          {redlineSubView === 'spot' && curSpot && (
            <>
              <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                    {curSpot.sourceTag} · 第 {spotIdx + 1}/{SHENLUN_POINT_SPOT_DRILLS.length} 题
                  </span>
                  <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)' }}>
                    已划出得分点 {hitPointSpans} / {totalPointSpans}
                  </span>
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>{curSpot.title}</div>
                <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                  {curSpot.questionPrompt}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 12, padding: '4px 10px' }}
                    onClick={() => setSpotRevealedAll((v) => !v)}
                  >
                    {spotRevealedAll ? '收起解析答案' : '全部揭晓解析'}
                  </button>
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 12, padding: '4px 10px' }}
                    onClick={() => {
                      setSpotRevealedAll(false);
                      setSpotPickedMap((prev) => ({ ...prev, [curSpot.id]: [] }));
                    }}
                  >
                    重置本题
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {curSpot.spans.map((sp) => {
                  const chosen = pickedSet.has(sp.id) || spotRevealedAll;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      className="card"
                      style={{
                        textAlign: 'left',
                        padding: '12px 14px',
                        borderRadius: 18,
                        border: chosen
                          ? `1.5px solid ${sp.isPoint ? 'var(--good)' : 'var(--bad)'}`
                          : '0.5px solid var(--border)',
                        background: chosen
                          ? sp.isPoint
                            ? 'rgba(52, 199, 89, 0.1)'
                            : 'rgba(255, 59, 48, 0.08)'
                          : 'var(--surface-elevated)',
                      }}
                      onClick={() => {
                        triggerHaptic('light');
                        setSpotPickedMap((prev) => {
                          const cur = prev[curSpot.id] ?? [];
                          const next = cur.includes(sp.id) ? cur.filter((x) => x !== sp.id) : [...cur, sp.id];
                          return { ...prev, [curSpot.id]: next };
                        });
                      }}
                    >
                      <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text)', fontWeight: 600 }}>
                        {sp.text}
                      </div>
                      {chosen ? (
                        <div style={{ fontSize: 12, lineHeight: 1.5, marginTop: 6, color: sp.isPoint ? 'var(--good)' : 'var(--bad)' }}>
                          <strong>{sp.isPoint ? '✓ 得分点：' : '× 干扰/背景句：'}</strong>
                          {sp.reason}
                        </div>
                      ) : (
                        <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 4 }}>
                          点击判定是否为核心得分点
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <PaginationBar
                page={spotIdx}
                pageCount={SHENLUN_POINT_SPOT_DRILLS.length}
                totalItems={SHENLUN_POINT_SPOT_DRILLS.length}
                unitLabel="题"
                ariaLabel="材料划点题目翻页"
                onChangePage={(p) => {
                  setSpotIdx(p);
                  setSpotRevealedAll(false);
                }}
              />
            </>
          )}

          {redlineSubView === 'cases' && (
            <>
              <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  16 套真题档案 · 14 道低分重灾区病历复盘
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  全部源于 2025.10–11 完成的 16 套真卷（均分地市 75.25 / 执法 74.00 / 副省 70.00）得分率 ≤ 61.4% 题单，定位高频丢分根因。
                </div>
              </div>
              <div className="tablet-2col" style={{ gap: 10 }}>
                {SHENLUN_16SET_HIGH_RISK_CASES.map((cs) => (
                  <div key={cs.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 8px' }}>
                        {cs.setCode} · {cs.paperName} {cs.questionNo}
                      </span>
                      <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--bad)' }}>
                        {cs.score}/{cs.fullScore}（{cs.ratePct}%）
                      </span>
                    </div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                      病根标签：{cs.rootCauseTag} · {cs.questionType}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255,59,48,0.08)', padding: '8px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                      <strong>病灶：</strong>{cs.symptomSummary}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--good)', background: 'rgba(52,199,89,0.1)', padding: '8px 10px', borderRadius: 14, lineHeight: 1.5 }}>
                      <strong>止血方案：</strong>{cs.fixRule}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {redlineSubView === 'superordinate' && (() => {
            const supFiltered = SHENLUN_SUPERORDINATE_DRILLS.filter(
              (d) => supDomain === '全部' || d.domain === supDomain,
            );
            const supPageCount = Math.max(1, Math.ceil(supFiltered.length / 8));
            const safeSupPage = Math.min(supPage, supPageCount - 1);
            const curQ = supQuiz?.[supIdx];

            return (
              <>
                <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                        60 组「材料具体做法 → 4~6 字上位总括词」特训
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        专治「只抄表层、不戴小标题」每题固定丢 2–4 分难题
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ fontSize: 12, padding: '8px 14px' }}
                      onClick={() => {
                        triggerHaptic('light');
                        setSupQuiz(buildSuperordinateBatch(8, supDomain));
                        setSupIdx(0);
                        setSupPicked(null);
                        setSupHits(0);
                        setSupDone(false);
                      }}
                    >
                      <Sparkles size={14} /> 8 题上位词快测
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(['全部', '民生服务', '数字治理', '产业发展', '法治监管', '文化生态', '基层减负'] as const).map((dm) => (
                      <button
                        key={dm}
                        type="button"
                        className={`chip ${supDomain === dm ? 'chip--active' : ''}`}
                        style={{ fontSize: 12, padding: '5px 10px' }}
                        onClick={() => {
                          setSupDomain(dm);
                          setSupPage(0);
                        }}
                      >
                        {dm}
                      </button>
                    ))}
                  </div>
                </div>

                {supQuiz ? (
                  <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {supDone ? (
                      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
                          本轮命中 {supHits} / {supQuiz.length} 组上位词
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          记住「申4」铁律：4~6 字动宾上位小标题定位踩分，原词具体抓落实！
                        </div>
                        <button type="button" className="btn btn-primary btn-pill" style={{ padding: '10px 16px' }} onClick={() => setSupQuiz(null)}>
                          返回 60 组列表
                        </button>
                      </div>
                    ) : curQ ? (
                      <>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                            {curQ.domain} · 第 {supIdx + 1}/{supQuiz.length}
                          </span>
                          <button type="button" className="chip" style={{ fontSize: 11, padding: '3px 8px' }} onClick={() => setSupQuiz(null)}>
                            退出测验
                          </button>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
                          材料原句：{curQ.materialCue}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--bad)' }}>低分平铺抄法：{curQ.naiveCopy}</div>
                        <div className="tablet-2col" style={{ gap: 8 }}>
                          {curQ.options.map((opt, oi) => {
                            const picked = supPicked !== null;
                            const isAns = oi === curQ.answerIndex;
                            const isSelected = supPicked === oi;
                            return (
                              <button
                                key={opt}
                                type="button"
                                className="card"
                                style={{
                                  padding: 12,
                                  borderRadius: 14,
                                  textAlign: 'left',
                                  fontSize: 14,
                                  fontWeight: 700,
                                  border: picked
                                    ? `1.5px solid ${isAns ? 'var(--good)' : isSelected ? 'var(--bad)' : 'var(--border)'}`
                                    : '1px solid var(--border)',
                                }}
                                onClick={() => {
                                  if (supPicked !== null) return;
                                  setSupPicked(oi);
                                  if (oi === curQ.answerIndex) {
                                    setSupHits((h) => h + 1);
                                    triggerHaptic('success');
                                  } else {
                                    triggerHaptic('error');
                                  }
                                }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {supPicked !== null && (
                          <>
                            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{curQ.reason}</div>
                            <button
                              type="button"
                              className="btn btn-primary btn-pill"
                              style={{ padding: '10px 16px' }}
                              onClick={() => {
                                if (supIdx + 1 >= supQuiz.length) setSupDone(true);
                                else {
                                  setSupIdx((i) => i + 1);
                                  setSupPicked(null);
                                }
                              }}
                            >
                              {supIdx + 1 >= supQuiz.length ? '查看成绩' : '下一题'}
                            </button>
                          </>
                        )}
                      </>
                    ) : null}
                  </div>
                ) : (
                  <>
                    <div className="tablet-2col" style={{ gap: 10 }}>
                      {supFiltered.slice(safeSupPage * 8, safeSupPage * 8 + 8).map((item) => (
                        <div key={item.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>{item.domain}</span>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>{item.materialCue}</div>
                          <div style={{ fontSize: 12, color: 'var(--bad)' }}>× 直抄：{item.naiveCopy}</div>
                          <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--good)' }}>✓ 上位词：{item.heading4to6}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{item.reason}</div>
                        </div>
                      ))}
                    </div>
                    <PaginationBar
                      page={safeSupPage}
                      pageCount={supPageCount}
                      totalItems={supFiltered.length}
                      unitLabel="组"
                      ariaLabel="上位词特训分页"
                      onChangePage={setSupPage}
                    />
                  </>
                )}
              </>
            );
          })()}

          {redlineSubView === 'budget' && (() => {
            const preset = SHENLUN_BUDGET_PRESETS.find((p) => p.id === budgetPresetId) ?? SHENLUN_BUDGET_PRESETS[0];
            const dynamicModules = preset.modules.map((m, idx) =>
              idx === 0
                ? { ...m, weight: budgetIntroPct }
                : { ...m, weight: Math.max(10, Math.round((100 - budgetIntroPct) / Math.max(1, preset.modules.length - 1))) },
            );
            const result = computeShenlunSpaceBudget(preset.totalLimit, dynamicModules, preset.includeTitle);
            return (
              <div className="card card-blue" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  复合题「写前算格子」篇幅预算分配器
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  执行「申1」铁律：背景/成效超过 35% 即预警，强制给后半段「问题+具体建议」留足格子！
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {SHENLUN_BUDGET_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`chip ${budgetPresetId === p.id ? 'chip--active' : ''}`}
                      style={{ fontSize: 12, padding: '6px 12px' }}
                      onClick={() => {
                        setBudgetPresetId(p.id);
                        setBudgetIntroPct(p.modules[0]?.weight ?? 28);
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                    <span>调节「{preset.modules[0]?.label}」占比测试预警线</span>
                    <span className="tabular" style={{ color: result.introSharePct > 35 ? 'var(--bad)' : 'var(--good)' }}>
                      {result.introSharePct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={65}
                    value={budgetIntroPct}
                    onChange={(e) => setBudgetIntroPct(Number(e.target.value))}
                  />
                </div>
                <div className="tablet-2col" style={{ gap: 8 }}>
                  {result.allocations.map((al) => (
                    <div key={al.id} className="card" style={{ padding: 12, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{al.label}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>占净字数 {al.pct}%</div>
                      </div>
                      <div className="tabular" style={{ fontSize: 16, fontWeight: 800, color: 'var(--accent)' }}>
                        {al.allocatedChars} 字
                      </div>
                    </div>
                  ))}
                </div>
                {result.warnings.length > 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--bad)', background: 'rgba(255,59,48,0.08)', padding: '10px 12px', borderRadius: 14, lineHeight: 1.5 }}>
                    {result.warnings.join('；')}
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 700 }}>
                    配额合理：背景铺垫受控，安全写满 {result.safeMaxChars}/{result.totalLimit} 字（留足后半段建议格子）。
                  </div>
                )}
              </div>
            );
          })()}

          {redlineSubView === 'dialectical' && (
            <>
              <div className="card card-blue" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  12 组抽象辩证大作文立意拆解（高半层 1:2:2）
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  拒绝「故事复述 + 重复名言」掉档，直接对照三个抽象层面写 230–250 字黄金段落。
                </div>
              </div>
              <div className="tablet-2col" style={{ gap: 10 }}>
                {SHENLUN_DIALECTICAL_ESSAYS.map((de) => (
                  <div key={de.id} className="card" style={{ padding: 14, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 14, color: 'var(--text)' }}>{de.title}</strong>
                      <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>{de.paperOrigin}</span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--bad)' }}>易掉档误区：{de.trapAngle}</div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)', lineHeight: 1.5 }}>
                      总论点：{de.centralThesis}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 3 }}>
                      <div>1. {de.dim1}</div>
                      <div>2. {de.dim2}</div>
                      <div>3. {de.dim3}</div>
                    </div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--good)' }}>{de.ratioGuide}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
        );
      })()}

      {/* =====================================================================
          TAB 4: 我的考前收藏本
         ===================================================================== */}
      {tab === 'saved' && (
        <>
          {savedIds.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '36px 20px', borderRadius: 24 }}>
              <BookMarked size={28} color="var(--accent)" style={{ marginBottom: 8 }} />
              <div style={{ fontSize: 16.5, fontWeight: 700, color: 'var(--text)' }}>还没有收藏申论素材</div>
              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                在「对策积累」「公文格式」「安徽A/B/C」中点击星标 ⭐，即可沉淀你的专属考前速背手册
              </div>
            </div>
          ) : (
            <div className="tablet-2col" style={{ gap: 11 }}>
              {SHENLUN_COUNTERMEASURES.filter((c) => savedSet.has(c.id)).map((item) => (
                <div key={item.id} className="card" style={{ padding: '14px 15px', borderRadius: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>对策 · {item.category}</span>
                    <button type="button" className="btn btn-icon" style={{ width: 28, height: 28, color: '#F59E0B' }} onClick={() => onToggleSaved(item.id)}>
                      <Star size={14} fill="#F59E0B" />
                    </button>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{item.actionTitle}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.7 }}>{item.fullTemplate}</div>
                </div>
              ))}
              {OFFICIAL_DOC_FORMATS.filter((d) => savedSet.has(d.id)).map((doc) => (
                <div key={doc.id} className="card" style={{ padding: '14px 15px', borderRadius: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>公文格式 · {doc.group}</span>
                    <button type="button" className="btn btn-icon" style={{ width: 28, height: 28, color: '#F59E0B' }} onClick={() => onToggleSaved(doc.id)}>
                      <Star size={14} fill="#F59E0B" />
                    </button>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{doc.name}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7 }}>
                    {elementBadge(doc.hasTitle, '标题')}
                    {elementBadge(doc.hasSalutation, '称谓')}
                    {elementBadge(doc.hasSignature, '落款')}
                    {elementBadge(doc.hasDate, '日期')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--bad)', marginTop: 7, lineHeight: 1.5 }}>⚠️ {doc.pitfall}</div>
                </div>
              ))}
              {ANHUI_CASE_MATERIALS.filter((c) => savedSet.has(c.id)).map((item) => (
                <div key={item.id} className="card" style={{ padding: '14px 15px', borderRadius: 24 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>安徽 {item.paper} 卷 · {item.topic}</span>
                    <button type="button" className="btn btn-icon" style={{ width: 28, height: 28, color: '#F59E0B' }} onClick={() => onToggleSaved(item.id)}>
                      <Star size={14} fill="#F59E0B" />
                    </button>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>{item.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.5 }}>{item.summary}</div>
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', marginTop: 7 }}>✨ 「{item.goldenSentence}」</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
