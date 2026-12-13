import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Box,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Download,
  FileText,
  Headphones,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  AuxiliaryStudyState,
  CustomClozeNote,
  CustomMemoryCard,
  DATA_CHART_FINDER_SETS,
  ESSAY_BUILDER_BLOCKS,
  FsrsCardState,
  FsrsRating,
  GraphClusterId,
  KNOWLEDGE_GRAPH_EDGES,
  KNOWLEDGE_GRAPH_NODES,
  LAW_SCENARIO_DRILLS,
  MegaPrecisionSubject,
  MistakeItem,
  ModuleCategory,
  PITFALL_MUSEUM,
  POLITICAL_CONFUSABLE_DRILLS,
  PROVINCE_SHENLUN_PACKS,
  PracticeRecord,
  QUANT_INSTANT_KILL_DRILLS,
  ReflexSprintBestStats,
  SHENLUN_FOUR_STEP_CASES,
  STARTER_MEMORY_CARDS,
  VERBAL_XRAY_CASES,
  buildMegaPrecisionBatch,
  buildPocketFoldableHtml,
  customMemoryCardFsrsKey,
  exportMemoryCardsToMarkdown,
  generateCubeFoldQuestion,
  parseCustomClozeNote,
  parseExternalStudyNotes,
  shuffleDrillOptions,
  type ExternalNoteFormat,
  uid,
} from '@xingce/core';
import { AudioStudyPlayer } from '../components/AudioStudyPlayer';
import { MicroDrillItem, MicroDrillRunner } from '../components/MicroDrillRunner';
import { QuickFlashcardStream } from '../components/QuickFlashcardStream';
import { SegmentedControl } from '../components/SegmentedControl';
import { BottomSheet } from '../components/ui/BottomSheet';
import { PaginationBar } from '../components/ui/PaginationBar';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

const DeckHealthPanel = lazy(() =>
  import('../components/DeckHealthPanel').then((m) => ({ default: m.DeckHealthPanel }))
);
const ReflexSprintModal = lazy(() =>
  import('../components/ReflexSprintModal').then((m) => ({ default: m.ReflexSprintModal }))
);

interface GenesisLabPageProps {
  initialTab?: LabTab;
  customClozeNotes: CustomClozeNote[];
  customMemoryCards?: CustomMemoryCard[];
  mistakes?: MistakeItem[];
  fsrsStates?: Record<string, FsrsCardState>;
  desiredRetention?: number;
  reflexSprintBest?: ReflexSprintBestStats;
  examName?: string;
  targetExamDate?: string;
  onSaveClozeNote: (note: CustomClozeNote) => void;
  onDeleteClozeNote: (id: string) => void;
  onAddMemoryCard?: (card: { front: string; back: string; tag?: string; deck?: string; mnemonic?: string; starred?: boolean; source?: string }) => void;
  onUpdateMemoryCard?: (id: string, patch: Partial<Pick<CustomMemoryCard, 'front' | 'back' | 'tag' | 'deck' | 'mnemonic' | 'starred'>>) => void;
  onAddMemoryCardsBulk?: (cards: CustomMemoryCard[]) => void;
  onDeleteMemoryCard?: (id: string) => void;
  onReplaceMemoryCards?: (nextCards: CustomMemoryCard[]) => void;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  onRateFsrsExact?: (cardId: string, rating: FsrsRating) => void;
  onCompleteSession?: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onBack: () => void;
}

type LabTab = 'cube' | 'charts' | 'xray_quant' | 'law_hotspots' | 'graph_museum' | 'cloze_import';

interface HotspotItem {
  id: string;
  title: string;
  dateTag: string;
  summary: string;
  examAngle: string;
  quizPrompt: string;
  quizOptions: string[];
  answerIndex: number;
  explanation: string;
}

export const GenesisLabPage: React.FC<GenesisLabPageProps> = ({
  initialTab,
  customClozeNotes,
  customMemoryCards = [],
  mistakes = [],
  fsrsStates,
  desiredRetention = 0.9,
  reflexSprintBest,
  examName,
  targetExamDate,
  onSaveClozeNote,
  onDeleteClozeNote,
  onAddMemoryCard,
  onUpdateMemoryCard,
  onAddMemoryCardsBulk,
  onDeleteMemoryCard,
  onReplaceMemoryCards,
  onUpdateAuxiliaryState,
  onRateFsrsExact,
  onCompleteSession,
  onMistake,
  onRecordFsrs,
  onBack,
}) => {
  const [tab, setTab] = useState<LabTab>(initialTab ?? 'cube');
  const [combatHits, setCombatHits] = useState(0);
  const [combatTotal, setCombatTotal] = useState(0);
  const [sprintOpen, setSprintOpen] = useState(false);
  const [megaBatch, setMegaBatch] = useState<{
    subject: MegaPrecisionSubject | 'all';
    title: string;
    category: ModuleCategory;
    items: MicroDrillItem[];
  } | null>(null);
  const [customCardSubset, setCustomCardSubset] = useState<{ label: string; cards: CustomMemoryCard[] } | null>(null);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const startMegaPrecision = (subject: MegaPrecisionSubject | 'all', label: string, count = 15) => {
    triggerHaptic('light');
    const drills = buildMegaPrecisionBatch(subject, count);
    const cat: ModuleCategory =
      subject === 'verbal'
        ? 'idioms'
        : subject === 'data'
          ? 'data_analysis'
          : subject === 'judgment'
            ? 'judgment'
            : 'theory';
    setMegaBatch({
      subject,
      title: label,
      category: cat,
      items: drills.map((d) => ({
        id: d.id,
        tagLabel: d.topic,
        prompt: d.prompt,
        options: [...d.options],
        answerIndex: d.answerIndex,
        oneLineVerdict: d.oneLineVerdict,
        detailExplanation: d.detailExplanation,
        optionAudit: [...d.optionAudit],
      })),
    });
  };

  const recordLabOutcome = (opts: {
    fsrsId: string;
    category: ModuleCategory;
    subType: string;
    subTypeLabel: string;
    prompt: string;
    userAnswer: string;
    expectedAnswer: string;
    explanation: string;
    correct: boolean;
  }) => {
    const now = Date.now();
    setCombatTotal((t) => t + 1);
    if (opts.correct) setCombatHits((h) => h + 1);
    onRecordFsrs?.(opts.fsrsId, { correct: opts.correct, elapsedSec: 8 });
    const mistakeItem: MistakeItem | null = !opts.correct
      ? {
          id: uid('labm'),
          timestamp: now,
          category: opts.category,
          subType: opts.subType,
          subTypeLabel: opts.subTypeLabel,
          prompt: opts.prompt.slice(0, 260),
          userAnswer: opts.userAnswer,
          expectedAnswer: opts.expectedAnswer,
          formula: opts.subTypeLabel,
          explanation: opts.explanation.slice(0, 320),
          mastered: false,
        }
      : null;
    if (mistakeItem) onMistake?.(mistakeItem);
    onCompleteSession?.(
      {
        id: uid('lab'),
        timestamp: now,
        category: opts.category,
        subType: opts.subType,
        subTypeLabel: opts.subTypeLabel,
        totalCount: 1,
        correctCount: opts.correct ? 1 : 0,
        durationMs: 7000,
        evaluationKind: 'objective',
      },
      mistakeItem && !onMistake ? [mistakeItem] : []
    );
  };

  // 1. 3D Cube fold state
  const [cubeSeed, setCubeSeed] = useState(0);
  const cubeQ = useMemo(() => generateCubeFoldQuestion(cubeSeed), [cubeSeed]);
  const [cubePicked, setCubePicked] = useState<number | null>(null);

  // 2. Data Chart Finder state
  const [chartIdx, setChartIdx] = useState(0);
  const [chartAns, setChartAns] = useState<number | null>(null);
  const activeChart = DATA_CHART_FINDER_SETS[chartIdx];

  // 3. Verbal X-ray + Quant Instant Kill
  const [xqSub, setXqSub] = useState<'xray' | 'quant'>('xray');
  const [xrayIdx, setXrayIdx] = useState(0);
  const [qkIdx, setQkIdx] = useState(0);
  const [qkAns, setQkAns] = useState<number | null>(null);
  const activeQuantKill = useMemo(() => {
    const raw = QUANT_INSTANT_KILL_DRILLS[qkIdx];
    const sh = shuffleDrillOptions(raw.options, raw.answerIndex);
    return { ...raw, options: sh.options, answerIndex: sh.answerIndex };
  }, [qkIdx]);

  // 4. Political Red/Blue + Law Scenario + Hotspots
  const [lhpSub, setLhpSub] = useState<'politics' | 'law' | 'hotspots'>('politics');
  const [pcIdx, setPcIdx] = useState(0);
  const [pcPick, setPcPick] = useState<boolean | null>(null);
  const [lawIdx, setLawIdx] = useState(0);
  const [lawAns, setLawAns] = useState<number | null>(null);
  const activeLawScenario = useMemo(() => {
    const raw = LAW_SCENARIO_DRILLS[lawIdx];
    const sh = shuffleDrillOptions(raw.options, raw.answerIndex);
    return { ...raw, options: sh.options, answerIndex: sh.answerIndex };
  }, [lawIdx]);
  const [hotspots, setHotspots] = useState<HotspotItem[]>([]);
  const [hotVer, setHotVer] = useState('内置月报');
  const [graphCluster, setGraphCluster] = useState<'all' | GraphClusterId>('all');
  const [hotAnsMap, setHotAnsMap] = useState<Record<string, number>>({});

  // 5. Knowledge Graph + Pitfall Museum + Shenlun Multi-Province
  const [gmSub, setGmSub] = useState<'graph' | 'pitfall' | 'shenlun_pro'>('graph');
  const [selectedNodeId, setSelectedNodeId] = useState(KNOWLEDGE_GRAPH_NODES[0].id);
  const [pitfallCat, setPitfallCat] = useState<string>('全部');
  const [provIdx, setProvIdx] = useState(0);

  // 6. Custom Notes + Personal Memory Cards Deck
  const [notesSub, setNotesSub] = useState<'cards' | 'cloze'>('cards');
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardTag, setCardTag] = useState('考前易混');
  const [bulkRaw, setBulkRaw] = useState(
    '两期比重差 :: (A/B)×(a-b)/(1+a) :: 资料分析\n只能说“推动”，不能说“主导” :: 市场对资源配置起决定性作用 :: 政治理论'
  );
  const [bulkTag, setBulkTag] = useState('批量笔记');
  const [bulkFormat, setBulkFormat] = useState<ExternalNoteFormat>('auto');
  const [bulkOpen, setBulkOpen] = useState(false);
  const [deckFilterSheetOpen, setDeckFilterSheetOpen] = useState(false);
  const [cardDeckFilter, setCardDeckFilter] = useState<string>('all');
  const [cardStarOnly, setCardStarOnly] = useState(false);
  const [cardPage, setCardPage] = useState(0);
  const CARDS_PER_PAGE = 30;
  const [cardFlashOpen, setCardFlashOpen] = useState(false);
  const [cardReverseLaunch, setCardReverseLaunch] = useState(false);
  const [cardAudioOpen, setCardAudioOpen] = useState(false);
  const [cardDeckInput, setCardDeckInput] = useState('默认卡组');
  const [cardMnemonicInput, setCardMnemonicInput] = useState('');
  const [noteTitle, setNoteTitle] = useState('二十届三中全会核心速记');
  const [noteRaw, setNoteRaw] = useState(
    '全会提出，进一步全面深化改革，要聚焦构建**高水平社会主义市场经济体制**，发挥==市场在资源配置中的决定性作用==，更好发挥【政府作用】。'
  );
  const [revealedBlanks, setRevealedBlanks] = useState<Record<number, boolean>>({});
  const parsedPreview = useMemo(() => parseCustomClozeNote(noteRaw, noteTitle), [noteRaw, noteTitle]);
  const parsedExternalResult = useMemo(
    () => parseExternalStudyNotes(bulkRaw, bulkFormat),
    [bulkRaw, bulkFormat]
  );
  const parsedBulkPreview = parsedExternalResult.cards;

  useEffect(() => {
    if (cardFlashOpen || cardAudioOpen) return;
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [cardFlashOpen, cardAudioOpen, onBack]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/content/hotspots')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ok?: boolean; packVersion?: string; items?: HotspotItem[] } | null) => {
        if (!cancelled && d?.ok && Array.isArray(d.items)) {
          setHotspots(d.items);
          if (d.packVersion) setHotVer(d.packVersion);
        }
      })
      .catch(() => {
        // offline clean fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedNode = useMemo(
    () => KNOWLEDGE_GRAPH_NODES.find((n) => n.id === selectedNodeId) ?? KNOWLEDGE_GRAPH_NODES[0],
    [selectedNodeId]
  );

  const filteredPitfalls = useMemo(
    () => (pitfallCat === '全部' ? PITFALL_MUSEUM : PITFALL_MUSEUM.filter((p) => p.category === pitfallCat)),
    [pitfallCat]
  );

  const maxBar = useMemo(() => Math.max(...activeChart.bars, 1), [activeChart]);

  const availableDecks = useMemo(
    () => Array.from(new Set(customMemoryCards.map((c) => c.deck || c.tag || '默认卡组'))),
    [customMemoryCards]
  );

  const filteredMemoryCards = useMemo(
    () =>
      customMemoryCards.filter((c) => {
        if (cardStarOnly && !c.starred) return false;
        const deckName = c.deck || c.tag || '默认卡组';
        if (cardDeckFilter !== 'all' && deckName !== cardDeckFilter) return false;
        return true;
      }),
    [customMemoryCards, cardStarOnly, cardDeckFilter]
  );

  if (megaBatch) {
    return (
      <MicroDrillRunner
        title={megaBatch.title}
        backLabel="实验室"
        category={megaBatch.category}
        subType={`mega_precision_${megaBatch.subject}`}
        items={megaBatch.items}
        soundEnabled
        defaultFastFlow
        onRecordFsrs={onRecordFsrs}
        onCompleteSession={(rec, miss) => {
          onCompleteSession?.(rec, miss);
        }}
        onMistake={onMistake}
        onRestart={() => startMegaPrecision(megaBatch.subject, megaBatch.title, megaBatch.items.length)}
        onExit={() => setMegaBatch(null)}
      />
    );
  }

  if (cardFlashOpen) {
    const targetDeck = customCardSubset?.cards ?? (filteredMemoryCards.length > 0 ? filteredMemoryCards : customMemoryCards);
    return (
      <QuickFlashcardStream
        title={customCardSubset?.label ?? (cardReverseLaunch ? '私人记忆卡 · 反向抽测' : '私人记忆卡 · 3D 闪卡')}
        backLabel="记忆卡"
        initialReverse={cardReverseLaunch}
        fsrsStates={fsrsStates}
        desiredRetention={desiredRetention}
        items={targetDeck.map((c) => ({
          id: c.id,
          tag: c.tag || '自建笔记',
          front: c.front,
          hint: c.source,
          back: c.back,
          starred: c.starred,
          deck: c.deck,
          mnemonic: c.mnemonic,
        }))}
        onRateFsrs={(id, known) => onRecordFsrs?.(customMemoryCardFsrsKey(id), { correct: known, elapsedSec: 5 })}
        onRateFsrsExact={onRateFsrsExact ? (id, rating) => onRateFsrsExact(customMemoryCardFsrsKey(id), rating) : undefined}
        onToggleStar={
          onUpdateMemoryCard
            ? (cardId, nextStarred) => onUpdateMemoryCard(cardId, { starred: nextStarred })
            : undefined
        }
        onEditCard={
          onUpdateMemoryCard
            ? (cardId, patch) => onUpdateMemoryCard(cardId, patch)
            : undefined
        }
        onBack={() => {
          setCardFlashOpen(false);
          setCustomCardSubset(null);
        }}
      />
    );
  }

  if (cardAudioOpen) {
    const audioDeck = customCardSubset?.cards ?? customMemoryCards;
    return (
      <AudioStudyPlayer
        title={customCardSubset?.label ?? '私人记忆卡 · 磨耳朵'}
        backLabel="记忆卡"
        items={audioDeck.map((c) => ({
          id: c.id,
          tag: c.tag || '自建笔记',
          front: c.front,
          hint: c.source,
          back: c.back,
        }))}
        onRateFsrs={(id, known) => onRecordFsrs?.(customMemoryCardFsrsKey(id), { correct: known, elapsedSec: 4 })}
        onBack={() => {
          setCardAudioOpen(false);
          setCustomCardSubset(null);
        }}
      />
    );
  }

  return (
    <div className="app-shell app-shell--no-tab">
      <div className="ios-nav-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button
          type="button"
          className="btn"
          style={{ background: 'transparent', color: 'var(--accent)', padding: '4px 6px', fontSize: 14, boxShadow: 'none' }}
          onClick={onBack}
        >
          <ChevronLeft size={18} /> 返回
        </button>
        <span style={{ fontSize: 16, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <Zap size={16} color="var(--accent)" /> 创世纪硬核实验室
        </span>
        <span className="tabular" style={{ minWidth: 48, textAlign: 'right', fontSize: 11.5, fontWeight: 700, color: combatTotal > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>
          {combatTotal > 0 ? `${combatHits}/${combatTotal}` : ''}
        </span>
      </div>

      <div className="pill-scroll">
        {(
          [
            { id: 'cube', label: '六面体空间折叠' },
            { id: 'charts', label: '真图表找数' },
            { id: 'xray_quant', label: '言语X光 & 数量秒杀' },
            { id: 'law_hotspots', label: '政治找茬 / 法律 / 时政' },
            { id: 'graph_museum', label: '图谱 / 坑点 / 多省申论' },
            { id: 'cloze_import', label: `记忆卡(${customMemoryCards.length}) & 蓝字自测` },
          ] as { id: LabTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${tab === t.id ? 'active' : ''}`}
            style={{ fontSize: 12, padding: '6px 12px' }}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: '10px 12px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 13 }}>⚡ 四科 160 题精题特训（带逐项判据）</strong>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ borderRadius: 999 }}
            onClick={() => setSprintOpen(true)}
          >
            60 秒极速冲刺{reflexSprintBest ? ` · PB ${reflexSprintBest.bestScore}` : ''}
          </button>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              { subject: 'verbal' as const, label: '言语微差 40题' },
              { subject: 'data' as const, label: '资料精算 40题' },
              { subject: 'judgment' as const, label: '论证推理 40题' },
              { subject: 'politics_law' as const, label: '政法红线 40题' },
              { subject: 'all' as const, label: '四科混刷 20题', count: 20 },
            ] as Array<{ subject: MegaPrecisionSubject | 'all'; label: string; count?: number }>
          ).map((b) => (
            <button
              key={b.subject}
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '4px 10px' }}
              onClick={() => startMegaPrecision(b.subject, b.label, b.count ?? 15)}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. 3D Cube Net Folding */}
      {tab === 'cube' && (
        <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Box size={16} color="var(--accent)" /> 1-4-1 立体六面体折叠
            </strong>
            <button
              type="button"
              className="btn btn-soft btn-pill"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => {
                setCubeSeed((s) => s + 1);
                setCubePicked(null);
              }}
            >
              <RefreshCw size={12} /> 换一题
            </button>
          </div>
          <div style={{ fontSize: 13 }}>{cubeQ.prompt}</div>

          {/* 3x4 Net SVG-Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 46px)', gap: 4, alignSelf: 'center', padding: 12, background: 'var(--surface)', borderRadius: 14 }}>
            {[0, 1, 2, 3].flatMap((r) =>
              [0, 1, 2].map((c) => {
                const cell = cubeQ.netCells.find((x) => x.row === r && x.col === c);
                return (
                  <div
                    key={`${r}-${c}`}
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 6,
                      border: cell ? '1px solid var(--border-strong)' : 'none',
                      background: cell ? 'var(--bg)' : 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 20,
                      color: 'var(--accent)',
                    }}
                  >
                    {cell?.face.glyph ?? ''}
                  </div>
                );
              })
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {cubeQ.options.map((opt, oi) => {
              const isPicked = cubePicked === oi;
              const isCorrect = cubePicked !== null && opt.isCorrect;
              const isWrong = isPicked && !opt.isCorrect;
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={cubePicked !== null}
                  onClick={() => {
                    if (cubePicked !== null) return;
                    const correct = oi === cubeQ.answerIndex;
                    triggerHaptic(correct ? 'success' : 'error');
                    setCubePicked(oi);
                    recordLabOutcome({
                      fsrsId: `lab:cube:${cubeSeed}`,
                      category: 'judgment',
                      subType: 'lab_cube_fold',
                      subTypeLabel: '实验室·1-4-1六面体',
                      prompt: cubeQ.prompt,
                      userAnswer: `选项 ${['A', 'B', 'C', 'D'][oi]}`,
                      expectedAnswer: `选项 ${['A', 'B', 'C', 'D'][cubeQ.answerIndex]}`,
                      explanation: cubeQ.explanation,
                      correct,
                    });
                  }}
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    border: isCorrect ? '2px solid var(--good)' : isWrong ? '2px solid var(--bad)' : '1px solid var(--border-strong)',
                    background: 'var(--surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <svg width="92" height="78" viewBox="0 0 92 78">
                    <polygon points="46,6 82,22 46,38 10,22" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.5" />
                    <polygon points="10,22 46,38 46,72 10,56" fill="var(--surface-elevated)" stroke="var(--border-strong)" strokeWidth="1.5" />
                    <polygon points="46,38 82,22 82,56 46,72" fill="var(--bg)" stroke="var(--border-strong)" strokeWidth="1.5" />
                    <text x="46" y="26" textAnchor="middle" fontSize="14" fill="var(--accent)">{opt.faces[0].glyph}</text>
                    <text x="28" y="51" textAnchor="middle" fontSize="14" fill="var(--text)">{opt.faces[1].glyph}</text>
                    <text x="64" y="51" textAnchor="middle" fontSize="14" fill="var(--text)">{opt.faces[2].glyph}</text>
                  </svg>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>选项 {['A', 'B', 'C', 'D'][oi]}</span>
                </button>
              );
            })}
          </div>

          {cubePicked !== null ? (
            <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
              <strong>{cubePicked === cubeQ.answerIndex ? '折叠正确！' : '触发相对面冲突：'}</strong>
              {cubeQ.explanation}
            </div>
          ) : null}
        </div>
      )}

      {/* 2. Composite Bar + Line SVG Data Charts */}
      {tab === 'charts' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="pill-scroll">
            {DATA_CHART_FINDER_SETS.map((c, i) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${chartIdx === i ? 'active' : ''}`}
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  setChartIdx(i);
                  setChartAns(null);
                }}
              >
                图表 {i + 1}
              </button>
            ))}
          </div>

          <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14 }}>{activeChart.title}</strong>
              <span className="chip" style={{ fontSize: 10 }}>{activeChart.unit}</span>
            </div>

            <svg viewBox="0 0 360 170" style={{ width: '100%', background: 'var(--surface)', borderRadius: 14 }}>
              {activeChart.bars.map((val, idx) => {
                const bw = 34;
                const gap = 360 / activeChart.bars.length;
                const cx = gap * idx + gap / 2;
                const h = Math.max(12, Math.round((val / maxBar) * 95));
                const y = 135 - h;
                return (
                  <g key={idx}>
                    <rect x={cx - bw / 2} y={y} width={bw} height={h} rx="6" fill="var(--accent)" opacity="0.82" />
                    <text x={cx} y={y - 5} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text)">{val}</text>
                    <text x={cx} y="154" textAnchor="middle" fontSize="10" fill="var(--text-secondary)">{activeChart.labels[idx]}</text>
                    <text x={cx} y={y - 17} textAnchor="middle" fontSize="10" fill="var(--warn)">{activeChart.linePct[idx]}%</text>
                  </g>
                );
              })}
            </svg>

            <div style={{ fontSize: 11, color: 'var(--warn)', fontWeight: 700 }}>坑点提醒：{activeChart.trapTag}</div>
            <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{activeChart.question}</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {activeChart.options.map((opt, oi) => (
                <button
                  key={oi}
                  type="button"
                  className={`tile-btn ${chartAns === oi ? 'active' : ''}`}
                  style={{ padding: '10px 12px', justifyContent: 'flex-start' }}
                  disabled={chartAns !== null}
                  onClick={() => {
                    if (chartAns !== null) return;
                    const correct = oi === activeChart.answerIndex;
                    triggerHaptic(correct ? 'success' : 'error');
                    setChartAns(oi);
                    recordLabOutcome({
                      fsrsId: `lab:chart:${activeChart.id}`,
                      category: 'data_analysis',
                      subType: 'lab_chart_finder',
                      subTypeLabel: `实验室·图表(${activeChart.trapTag})`,
                      prompt: `${activeChart.title}：${activeChart.question}`,
                      userAnswer: opt,
                      expectedAnswer: activeChart.options[activeChart.answerIndex] ?? '',
                      explanation: activeChart.explanation,
                      correct,
                    });
                  }}
                >
                  <strong className="tabular">{['A', 'B', 'C', 'D'][oi]}.</strong> {opt}
                </button>
              ))}
            </div>

            {chartAns !== null ? (
              <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                <strong style={{ color: chartAns === activeChart.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                  {chartAns === activeChart.answerIndex ? '找数精准！' : `参考正解：${activeChart.options[activeChart.answerIndex]}。`}
                </strong>{' '}
                {activeChart.explanation}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* 3. Verbal X-Ray & Quant Instant Kill */}
      {tab === 'xray_quant' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={xqSub}
            onChange={setXqSub}
            options={[
              { id: 'xray', label: `言语 X 光透视 (${VERBAL_XRAY_CASES.length})` },
              { id: 'quant', label: `数量 1 分钟秒杀 (${QUANT_INSTANT_KILL_DRILLS.length})` },
            ]}
          />

          {xqSub === 'xray' ? (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="pill-scroll">
                {VERBAL_XRAY_CASES.map((vx, i) => (
                  <button
                    key={vx.id}
                    type="button"
                    className={`chip ${xrayIdx === i ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => setXrayIdx(i)}
                  >
                    {vx.title}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                {VERBAL_XRAY_CASES[xrayIdx].questionType}
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.8 }}>
                {VERBAL_XRAY_CASES[xrayIdx].spans.map((sp, i) => {
                  const styleMap = {
                    context: { color: 'var(--text-muted)', background: 'transparent' },
                    pivot: { color: '#fff', background: 'var(--warn)', padding: '1px 6px', borderRadius: 6, fontWeight: 700 },
                    thesis: { color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 4px', borderRadius: 6, fontWeight: 700 },
                    evidence: { color: 'var(--text-secondary)', background: 'transparent' },
                    echo: { color: 'var(--good)', background: 'rgba(52,199,89,0.14)', padding: '2px 4px', borderRadius: 6, fontWeight: 700 },
                  }[sp.role];
                  return (
                    <span key={i} style={styleMap}>{sp.text}</span>
                  );
                })}
              </div>
              <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                <strong>透视规律：</strong>{VERBAL_XRAY_CASES[xrayIdx].keyTakeaway}
              </div>
            </div>
          ) : (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>
                  {activeQuantKill.methodTag}
                </span>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    setQkIdx((i) => (i + 1) % QUANT_INSTANT_KILL_DRILLS.length);
                    setQkAns(null);
                  }}
                >
                  下一题 ({qkIdx + 1}/{QUANT_INSTANT_KILL_DRILLS.length})
                </button>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{activeQuantKill.prompt}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {activeQuantKill.options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    className={`tile-btn ${qkAns === oi ? 'active' : ''}`}
                    style={{ padding: '10px 12px' }}
                    disabled={qkAns !== null}
                    onClick={() => {
                      if (qkAns !== null) return;
                      const q = activeQuantKill;
                      const correct = oi === q.answerIndex;
                      triggerHaptic(correct ? 'success' : 'error');
                      setQkAns(oi);
                      recordLabOutcome({
                        fsrsId: `lab:quant:${q.id}`,
                        category: 'basic_calc',
                        subType: 'lab_quant_instant',
                        subTypeLabel: `实验室·${q.methodTag}`,
                        prompt: q.prompt,
                        userAnswer: opt,
                        expectedAnswer: q.options[q.answerIndex] ?? '',
                        explanation: `${q.instantTrick}｜${q.explanation}`,
                        correct,
                      });
                    }}
                  >
                    {['A', 'B', 'C', 'D'][oi]}. {opt}
                  </button>
                ))}
              </div>
              {qkAns !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <div style={{ fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
                    秒杀绝招：{activeQuantKill.instantTrick}
                  </div>
                  {activeQuantKill.explanation}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* 4. Political Red/Blue + Law Scenario + Hotspots */}
      {tab === 'law_hotspots' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={lhpSub}
            onChange={setLhpSub}
            options={[
              { id: 'politics', label: `政治找茬 (${POLITICAL_CONFUSABLE_DRILLS.length})` },
              { id: 'law', label: `法律情景 (${LAW_SCENARIO_DRILLS.length})` },
              { id: 'hotspots', label: `时政月报 (${hotspots.length || 4})` },
            ]}
          />

          {lhpSub === 'politics' && (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: 13 }}>红蓝易混表述快判（防偷换主语/定位）</strong>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>{pcIdx + 1}/{POLITICAL_CONFUSABLE_DRILLS.length}</span>
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.5, background: 'var(--surface)', padding: 14, borderRadius: 14 }}>
                “{POLITICAL_CONFUSABLE_DRILLS[pcIdx].statement}”
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  disabled={pcPick !== null}
                  className="btn btn-tonal btn-pill"
                  style={{ padding: 11, color: 'var(--good)' }}
                  onClick={() => {
                    if (pcPick !== null) return;
                    const item = POLITICAL_CONFUSABLE_DRILLS[pcIdx];
                    const correct = true === item.isCorrect;
                    triggerHaptic(correct ? 'success' : 'error');
                    setPcPick(true);
                    recordLabOutcome({
                      fsrsId: `lab:pol:${item.id}`,
                      category: 'theory',
                      subType: 'lab_political_confusable',
                      subTypeLabel: '实验室·政治红蓝找茬',
                      prompt: item.statement,
                      userAnswer: '表述准确',
                      expectedAnswer: item.isCorrect ? '表述准确' : `有误（${item.rightText}）`,
                      explanation: `${item.rightText}｜${item.trapPoint}`,
                      correct,
                    });
                  }}
                >
                  <CheckCircle2 size={15} /> 表述准确
                </button>
                <button
                  type="button"
                  disabled={pcPick !== null}
                  className="btn btn-tonal btn-pill"
                  style={{ padding: 11, color: 'var(--bad)' }}
                  onClick={() => {
                    if (pcPick !== null) return;
                    const item = POLITICAL_CONFUSABLE_DRILLS[pcIdx];
                    const correct = false === item.isCorrect;
                    triggerHaptic(correct ? 'success' : 'error');
                    setPcPick(false);
                    recordLabOutcome({
                      fsrsId: `lab:pol:${item.id}`,
                      category: 'theory',
                      subType: 'lab_political_confusable',
                      subTypeLabel: '实验室·政治红蓝找茬',
                      prompt: item.statement,
                      userAnswer: '存在偷换错误',
                      expectedAnswer: item.isCorrect ? '表述准确' : `有误（${item.rightText}）`,
                      explanation: `${item.rightText}｜${item.trapPoint}`,
                      correct,
                    });
                  }}
                >
                  <XCircle size={15} /> 存在偷换错误
                </button>
              </div>
              {pcPick !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <strong>{pcPick === POLITICAL_CONFUSABLE_DRILLS[pcIdx].isCorrect ? '判断正确！' : '掉进命题坑啦！'}</strong>
                  <div>规范原话：{POLITICAL_CONFUSABLE_DRILLS[pcIdx].rightText}</div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{POLITICAL_CONFUSABLE_DRILLS[pcIdx].trapPoint}</div>
                </div>
              ) : null}
              <button
                type="button"
                className="btn btn-soft btn-pill"
                onClick={() => {
                  setPcIdx((i) => (i + 1) % POLITICAL_CONFUSABLE_DRILLS.length);
                  setPcPick(null);
                }}
              >
                下一句快判
              </button>
            </div>
          )}

          {lhpSub === 'law' && (
            <div className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="chip active" style={{ fontSize: 11, padding: '4px 10px' }}>{activeLawScenario.lawTag}</span>
                <button
                  type="button"
                  className="btn btn-soft btn-pill"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  onClick={() => {
                    setLawIdx((i) => (i + 1) % LAW_SCENARIO_DRILLS.length);
                    setLawAns(null);
                  }}
                >
                  下一案 ({lawIdx + 1}/{LAW_SCENARIO_DRILLS.length})
                </button>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.5 }}>{activeLawScenario.scenario}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activeLawScenario.options.map((opt, oi) => (
                  <button
                    key={oi}
                    type="button"
                    className={`tile-btn ${lawAns === oi ? 'active' : ''}`}
                    style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 12px' }}
                    disabled={lawAns !== null}
                    onClick={() => {
                      if (lawAns !== null) return;
                      const item = activeLawScenario;
                      const correct = oi === item.answerIndex;
                      triggerHaptic(correct ? 'success' : 'error');
                      setLawAns(oi);
                      recordLabOutcome({
                        fsrsId: `lab:law:${item.id}`,
                        category: 'common_sense',
                        subType: 'lab_law_scenario',
                        subTypeLabel: `实验室·${item.lawTag}`,
                        prompt: item.scenario,
                        userAnswer: opt,
                        expectedAnswer: item.options[item.answerIndex] ?? '',
                        explanation: `${item.legalBasis}：${item.analysis}`,
                        correct,
                      });
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {lawAns !== null ? (
                <div className="card card-blue" style={{ padding: 12, fontSize: 12, lineHeight: 1.5 }}>
                  <strong>{activeLawScenario.legalBasis}：</strong>
                  {activeLawScenario.analysis}
                </div>
              ) : null}
            </div>
          )}

          {lhpSub === 'hotspots' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>时政热更包版本：{hotVer}（服务端免发版直推）</div>
              {hotspots.map((h) => (
                <div key={h.id} className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 14 }}>{h.title}</strong>
                    <span className="chip active" style={{ fontSize: 10 }}>{h.dateTag}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{h.summary}</div>
                  <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>考向：{h.examAngle}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{h.quizPrompt}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {h.quizOptions.map((opt, oi) => (
                      <button
                        key={oi}
                        type="button"
                        className={`chip ${hotAnsMap[h.id] === oi ? 'active' : ''}`}
                        style={{ fontSize: 11, padding: '5px 10px' }}
                        disabled={hotAnsMap[h.id] !== undefined}
                        onClick={() => {
                          if (hotAnsMap[h.id] !== undefined) return;
                          const correct = oi === h.answerIndex;
                          triggerHaptic(correct ? 'success' : 'error');
                          setHotAnsMap((m) => ({ ...m, [h.id]: oi }));
                          recordLabOutcome({
                            fsrsId: `lab:hot:${h.id}`,
                            category: 'theory',
                            subType: 'lab_hotspot_quiz',
                            subTypeLabel: `时政·${h.dateTag}`,
                            prompt: h.quizPrompt,
                            userAnswer: opt,
                            expectedAnswer: h.quizOptions[h.answerIndex] ?? '',
                            explanation: h.explanation,
                            correct,
                          });
                        }}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                  {hotAnsMap[h.id] !== undefined ? (
                    <div style={{ fontSize: 12, color: hotAnsMap[h.id] === h.answerIndex ? 'var(--good)' : 'var(--bad)' }}>
                      {hotAnsMap[h.id] === h.answerIndex ? '命中！' : '再琢磨：'} {h.explanation}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. Knowledge Graph + Pitfall Museum + Shenlun Multi-Province */}
      {tab === 'graph_museum' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <SegmentedControl
            value={gmSub}
            onChange={setGmSub}
            options={[
              { id: 'graph', label: '交互知识图谱' },
              { id: 'pitfall', label: `坑点博物馆 (${PITFALL_MUSEUM.length})` },
              { id: 'shenlun_pro', label: '多省包 / 四步提炼' },
            ]}
          />

          {gmSub === 'graph' && (
            <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                点击图谱任意节点，透视政治理论、经济、法律与申论之间的政策脉络关联（共 {KNOWLEDGE_GRAPH_NODES.length} 节点 · {KNOWLEDGE_GRAPH_EDGES.length} 连边）
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {([
                  { id: 'all', label: '全部簇' },
                  { id: 'politics', label: '政治纲领' },
                  { id: 'economy', label: '经济体制' },
                  { id: 'law', label: '法治执法' },
                  { id: 'governance', label: '基层治理' },
                  { id: 'shenlun', label: '申论立意' },
                ] as const).map((cl) => (
                  <button
                    key={cl.id}
                    type="button"
                    className={`chip ${graphCluster === cl.id ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '4px 10px' }}
                    onClick={() => setGraphCluster(cl.id)}
                  >
                    {cl.label}
                  </button>
                ))}
              </div>
              <svg viewBox="0 0 100 100" style={{ width: '100%', maxHeight: 320, background: 'var(--surface)', borderRadius: 14 }}>
                {KNOWLEDGE_GRAPH_EDGES.map((e, i) => {
                  const a = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.from);
                  const b = KNOWLEDGE_GRAPH_NODES.find((n) => n.id === e.to);
                  if (!a || !b) return null;
                  const hi = a.id === selectedNode.id || b.id === selectedNode.id;
                  const visible = graphCluster === 'all' || a.cluster === graphCluster || b.cluster === graphCluster;
                  return (
                    <line
                      key={i}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={hi ? 'var(--accent)' : 'var(--border-strong)'}
                      strokeOpacity={visible ? 1 : 0.2}
                      strokeWidth={hi ? '0.8' : '0.35'}
                    />
                  );
                })}
                {KNOWLEDGE_GRAPH_NODES.map((n) => {
                  const active = n.id === selectedNode.id;
                  const highlightedCluster = graphCluster === 'all' || n.cluster === graphCluster;
                  return (
                    <g key={n.id} style={{ cursor: 'pointer', opacity: highlightedCluster ? 1 : 0.3 }} onClick={() => setSelectedNodeId(n.id)}>
                      <circle cx={n.x} cy={n.y} r={active ? 4.2 : 3} fill={active ? 'var(--accent)' : 'var(--surface-elevated)'} stroke="var(--accent)" strokeWidth="0.6" />
                      <text x={n.x} y={n.y + 5.6} textAnchor="middle" fontSize="2.7" fontWeight={active ? '700' : '500'} fill="var(--text)">
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </svg>

              <div className="card card-blue" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Compass size={15} color="var(--accent)" /> {selectedNode.label}
                </strong>
                <div style={{ fontSize: 12, lineHeight: 1.5 }}>{selectedNode.summary}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {selectedNode.relatedTerms.map((t) => (
                    <span key={t} className="chip active" style={{ fontSize: 11, padding: '3px 8px' }}>{t}</span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {gmSub === 'pitfall' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="pill-scroll">
                {['全部', '资料分析', '言语理解与表达', '判断推理', '数量关系', '申论', '政治与常识'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`chip ${pitfallCat === c ? 'active' : ''}`}
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => setPitfallCat(c)}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {filteredPitfalls.map((pf) => (
                <div key={pf.id} className="card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <ShieldAlert size={14} color="var(--bad)" /> {pf.title}
                    </strong>
                    <span className="chip" style={{ fontSize: 10 }}>{pf.category}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>{pf.miniCase}</div>
                  <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 700 }}>破局口诀：{pf.counterSpell}</div>
                </div>
              ))}
            </div>
          )}

          {gmSub === 'shenlun_pro' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="pill-scroll">
                {PROVINCE_SHENLUN_PACKS.map((p, i) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip ${provIdx === i ? 'active' : ''}`}
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    onClick={() => setProvIdx(i)}
                  >
                    {p.badge}
                  </button>
                ))}
              </div>
              <div className="card card-blue" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14 }}>{PROVINCE_SHENLUN_PACKS[provIdx].name}</strong>
                {PROVINCE_SHENLUN_PACKS[provIdx].focusAreas.map((fa, i) => (
                  <div key={i} style={{ fontSize: 12, lineHeight: 1.5 }}>• {fa}</div>
                ))}
                {PROVINCE_SHENLUN_PACKS[provIdx].goldenQuotes.map((gq, i) => (
                  <div key={i} className="surface-pill" style={{ padding: 8, borderRadius: 10, fontSize: 12 }}>
                    <strong>金句：</strong>{gq.quote} <span style={{ color: 'var(--text-muted)' }}>（{gq.scene}）</span>
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Layers size={15} color="var(--accent)" /> 5 分钟大作文积木破题器
                </strong>
                {ESSAY_BUILDER_BLOCKS.map((eb) => (
                  <div key={eb.id} className="surface-pill" style={{ padding: 10, borderRadius: 14 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>{eb.themeTag} · {eb.stanceTitle}</div>
                    {eb.subPoints.map((sp, i) => (
                      <div key={i} style={{ fontSize: 12, marginTop: 4 }}>{i + 1}. {sp}</div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <FileText size={15} color="var(--good)" /> 真题「四步提炼演变」精拆
                </strong>
                {SHENLUN_FOUR_STEP_CASES.slice(0, 2).map((c) => (
                  <div key={c.id} className="surface-pill" style={{ padding: 10, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{c.questionType}：{c.prompt}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>原文摘录：{c.step1RawExcerpt}</div>
                    <div style={{ fontSize: 12, color: 'var(--good)', lineHeight: 1.5 }}>满分终稿：{c.step4FullAnswer}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Personal Memory Cards & Custom Cloze Note */}
      {tab === 'cloze_import' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SegmentedControl
            value={notesSub}
            onChange={setNotesSub}
            options={[
              { id: 'cards', label: `私人记忆卡 (${customMemoryCards.length})` },
              { id: 'cloze', label: `蓝字自测卡 (${customClozeNotes.length})` },
            ]}
          />

          {notesSub === 'cards' ? (
            <>
              <Suspense fallback={null}>
                <DeckHealthPanel
                  cards={customMemoryCards}
                  fsrsStates={fsrsStates}
                  soundEnabled
                  onStartDeckFlashcards={(deckCards, deckLabel) => {
                    setCustomCardSubset({ label: deckLabel, cards: deckCards });
                    setCardReverseLaunch(false);
                    setCardFlashOpen(true);
                  }}
                  onStartDeckAudio={(deckCards, deckLabel) => {
                    setCustomCardSubset({ label: deckLabel, cards: deckCards });
                    setCardAudioOpen(true);
                  }}
                  onReplaceMemoryCards={onReplaceMemoryCards}
                  onRecordFsrs={onRecordFsrs}
                />
              </Suspense>
              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>私人记忆卡资产库</strong>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`chip ${bulkOpen ? 'chip--active' : ''}`}
                      style={{ fontSize: 11, padding: '4px 9px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      onClick={() => setBulkOpen(true)}
                    >
                      <Upload size={12} /> 智能导入 (粉笔/微信读书/Anki)
                    </button>
                    <button
                      type="button"
                      className="chip"
                      style={{ fontSize: 11, padding: '4px 9px' }}
                      onClick={() => setDeckFilterSheetOpen(true)}
                    >
                      筛选卡组 ({cardDeckFilter === 'all' ? '全部' : cardDeckFilter})
                    </button>
                    {customMemoryCards.length > 0 ? (
                      <>
                        <button
                          type="button"
                          className="chip"
                          style={{ fontSize: 11, padding: '4px 9px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          onClick={() => {
                            const html = buildPocketFoldableHtml({
                              cards: filteredMemoryCards.length > 0 ? filteredMemoryCards : customMemoryCards,
                              mistakes,
                              examName,
                              targetDate: targetExamDate,
                            });
                            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `小岸口袋双栏折页-${new Date().toISOString().slice(0, 10)}.html`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                        >
                          <Download size={12} /> A4 折页
                        </button>
                        <button
                          type="button"
                          className="chip"
                          style={{ fontSize: 11, padding: '4px 9px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                          onClick={() => {
                            const md = exportMemoryCardsToMarkdown(customMemoryCards);
                            const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `小岸私人记忆卡-${new Date().toISOString().slice(0, 10)}.md`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                        >
                          <Download size={12} /> 导出 .md
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {customMemoryCards.length > 0 ? (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ flex: 1, minWidth: 120, fontSize: 12.5, padding: '9px 12px' }}
                      onClick={() => {
                        triggerHaptic('light');
                        setCardReverseLaunch(false);
                        setCardFlashOpen(true);
                      }}
                    >
                      <Zap size={14} /> 3D 单手闪卡 ({filteredMemoryCards.length})
                    </button>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ flex: 1, minWidth: 110, fontSize: 12.5, padding: '9px 12px' }}
                      onClick={() => {
                        triggerHaptic('light');
                        setCardReverseLaunch(true);
                        setCardFlashOpen(true);
                      }}
                    >
                      反向抽测
                    </button>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ flex: 1, minWidth: 120, fontSize: 12.5, padding: '9px 12px' }}
                      onClick={() => {
                        triggerHaptic('light');
                        setCardAudioOpen(true);
                      }}
                    >
                      <Headphones size={14} /> 磨耳朵电台听背
                    </button>
                  </div>
                ) : null}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input
                      className="input-field"
                      value={cardFront}
                      onChange={(e) => setCardFront(e.target.value)}
                      placeholder="卡片正面（问题 / 易混口诀 / 高频词）"
                    />
                    <textarea
                      className="input-field"
                      rows={2}
                      value={cardBack}
                      onChange={(e) => setCardBack(e.target.value)}
                      placeholder="卡片背面（正解公式 / 核心区分点 / 原文原话）"
                    />
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input
                        className="input-field"
                        style={{ maxWidth: 110 }}
                        value={cardTag}
                        onChange={(e) => setCardTag(e.target.value)}
                        placeholder="标签"
                      />
                      <input
                        className="input-field"
                        style={{ maxWidth: 110 }}
                        value={cardDeckInput}
                        onChange={(e) => setCardDeckInput(e.target.value)}
                        placeholder="卡组"
                      />
                      <input
                        className="input-field"
                        value={cardMnemonicInput}
                        onChange={(e) => setCardMnemonicInput(e.target.value)}
                        placeholder="防坑口诀（可选）"
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ width: '100%', fontSize: 13 }}
                      disabled={!cardFront.trim() || !cardBack.trim() || !onAddMemoryCard}
                      onClick={() => {
                        if (!cardFront.trim() || !cardBack.trim()) return;
                        triggerHaptic('success');
                        onAddMemoryCard?.({
                          front: cardFront.trim(),
                          back: cardBack.trim(),
                          tag: cardTag.trim() || '自建笔记',
                          deck: cardDeckInput.trim() || undefined,
                          mnemonic: cardMnemonicInput.trim() || undefined,
                        });
                        setCardFront('');
                        setCardBack('');
                        setCardMnemonicInput('');
                      }}
                    >
                      <Plus size={14} /> 存入私人卡库（支持 **关键词** / {'{{关键词}}'}）
                    </button>
                  </div>
              </div>

              {customMemoryCards.length > 0 ? (
                <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13 }}>已入库记忆卡 ({filteredMemoryCards.length}/{customMemoryCards.length})</strong>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className={`chip ${cardStarOnly ? 'chip--active' : ''}`}
                        style={{ fontSize: 11, padding: '3px 8px' }}
                        onClick={() => {
                          setCardStarOnly((v) => !v);
                          setCardPage(0);
                        }}
                      >
                        仅看标星
                      </button>
                      <button
                        type="button"
                        className={`chip ${cardDeckFilter === 'all' ? 'chip--active' : ''}`}
                        style={{ fontSize: 11, padding: '3px 8px' }}
                        onClick={() => {
                          setCardDeckFilter('all');
                          setCardPage(0);
                        }}
                      >
                        全部卡组
                      </button>
                      {availableDecks.slice(0, 6).map((dk) => (
                        <button
                          key={dk}
                          type="button"
                          className={`chip ${cardDeckFilter === dk ? 'chip--active' : ''}`}
                          style={{ fontSize: 11, padding: '3px 8px' }}
                          onClick={() => {
                            setCardDeckFilter(dk);
                            setCardPage(0);
                          }}
                        >
                          {dk}
                        </button>
                      ))}
                    </div>
                  </div>
                  {(() => {
                    const cardPageCount = Math.max(1, Math.ceil(filteredMemoryCards.length / CARDS_PER_PAGE));
                    const safeCardPage = Math.min(cardPage, cardPageCount - 1);
                    return (
                      <>
                        {filteredMemoryCards
                          .slice(safeCardPage * CARDS_PER_PAGE, (safeCardPage + 1) * CARDS_PER_PAGE)
                          .map((c) => (
                            <div key={c.id} className="surface-pill" style={{ padding: '9px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 700 }}>
                                  {c.tag}{c.deck ? ` · ${c.deck}` : ''}{c.source ? ` · ${c.source}` : ''}
                                </div>
                                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{c.front}</div>
                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>{c.back}</div>
                                {c.mnemonic ? (
                                  <div style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 600, marginTop: 3 }}>
                                    口诀：{c.mnemonic}
                                  </div>
                                ) : null}
                              </div>
                              <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                                {onUpdateMemoryCard ? (
                                  <button
                                    type="button"
                                    className="btn btn-icon"
                                    style={{ width: 28, height: 28, color: c.starred ? '#F59E0B' : 'var(--text-muted)' }}
                                    aria-label={`标星 ${c.front}`}
                                    onClick={() => onUpdateMemoryCard(c.id, { starred: !c.starred })}
                                  >
                                    <Star size={13} fill={c.starred ? 'currentColor' : 'none'} />
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  className="btn btn-icon"
                                  style={{ width: 28, height: 28, color: 'var(--bad)' }}
                                  aria-label={`删除记忆卡 ${c.front}`}
                                  onClick={() => onDeleteMemoryCard?.(c.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          ))}
                        {cardPageCount > 1 ? (
                          <PaginationBar
                            page={safeCardPage}
                            pageCount={cardPageCount}
                            totalItems={filteredMemoryCards.length}
                            unitLabel="张"
                            ariaLabel="私人记忆卡分页"
                            scrollTopOnChange={false}
                            onChangePage={(p) => setCardPage(p)}
                          />
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>还没有私人记忆卡？一键载入起步卡包</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    精选 {STARTER_MEMORY_CARDS.length} 张成语对比、两期比重/隔年增长公式、宪法/行政法高频数字与申论规范词卡片，随时可删改。
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-pill"
                    style={{ fontSize: 12, padding: '8px 12px', alignSelf: 'flex-start' }}
                    disabled={!onAddMemoryCard}
                    onClick={() => {
                      if (!onAddMemoryCard) return;
                      triggerHaptic('success');
                      for (const c of STARTER_MEMORY_CARDS) {
                        onAddMemoryCard({
                          front: c.front,
                          back: c.back,
                          tag: c.tag,
                          deck: c.deck,
                          mnemonic: c.mnemonic,
                          starred: c.starred,
                        });
                      }
                    }}
                  >
                    <Plus size={13} /> 一键载入 {STARTER_MEMORY_CARDS.length} 张起步记忆卡
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong style={{ fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <BookOpen size={15} color="var(--accent)" /> 自定义机构笔记 → 蓝字自测卡
                </strong>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  用 <code style={{ fontWeight: 700 }}>**重点**</code>、<code style={{ fontWeight: 700 }}>==重点==</code> 或 <code style={{ fontWeight: 700 }}>【重点】</code> 标记考点词，保存后自动纳管 FSRS 与「我的私人笔记台」电台！
                </div>
                <input className="input-field" value={noteTitle} onChange={(e) => setNoteTitle(e.target.value)} placeholder="笔记标题" />
                <textarea
                  className="input-field"
                  rows={4}
                  value={noteRaw}
                  onChange={(e) => {
                    setNoteRaw(e.target.value);
                    setRevealedBlanks({});
                  }}
                  style={{ fontSize: 13, lineHeight: 1.5 }}
                />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    style={{ flex: 1, fontSize: 13, padding: 10 }}
                    onClick={() => {
                      const now = Date.now();
                      onSaveClozeNote({
                        id: uid('cloze'),
                        title: noteTitle.trim() || '自建蓝字讲义',
                        rawText: noteRaw,
                        createdAt: now,
                        updatedAt: now,
                      });
                    }}
                  >
                    <Plus size={14} /> 保存到我的讲义库 ({parsedPreview.blankCount} 处考点)
                  </button>
                </div>
              </div>

              <div className="card card-blue" style={{ padding: 16 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 8 }}>
                  互动蓝字自测预览（点击蓝色胶囊翻开/合上）
                </div>
                <div style={{ fontSize: 14, lineHeight: 1.8 }}>
                  {parsedPreview.segments.map((seg, i) =>
                    seg.isBlank ? (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setRevealedBlanks((m) => ({ ...m, [seg.index]: !m[seg.index] }))}
                        style={{
                          border: 'none',
                          borderRadius: 10,
                          padding: '2px 8px',
                          margin: '0 2px',
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: revealedBlanks[seg.index] ? 'rgba(52,199,89,0.16)' : 'var(--accent)',
                          color: revealedBlanks[seg.index] ? 'var(--good)' : '#ffffff',
                        }}
                      >
                        {revealedBlanks[seg.index] ? seg.text : '点按回忆'}
                      </button>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    )
                  )}
                </div>
              </div>

              {customClozeNotes.length > 0 ? (
                <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>已保存的个人自测卡 ({customClozeNotes.length})</strong>
                  {customClozeNotes.map((n) => (
                    <div key={n.id} className="surface-pill" style={{ padding: '8px 12px', borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <button
                        type="button"
                        style={{ background: 'transparent', border: 'none', textAlign: 'left', flex: 1, cursor: 'pointer', color: 'var(--text)', fontSize: 13, fontWeight: 600 }}
                        onClick={() => {
                          setNoteTitle(n.title);
                          setNoteRaw(n.rawText);
                          setRevealedBlanks({});
                        }}
                      >
                        {n.title}
                      </button>
                      <button type="button" className="btn btn-icon" style={{ width: 28, height: 28, color: 'var(--bad)' }} onClick={() => onDeleteClozeNote(n.id)}>
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>还没有私人记忆卡？一键载入起步卡包</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    精选 {STARTER_MEMORY_CARDS.length} 张成语对比、两期比重/隔年增长公式、宪法/行政法高频数字与申论规范词卡片，随时可删改。
                  </div>
                  <button
                    type="button"
                    className="btn btn-soft btn-pill"
                    style={{ fontSize: 12, padding: '8px 12px', alignSelf: 'flex-start' }}
                    disabled={!onAddMemoryCard}
                    onClick={() => {
                      if (!onAddMemoryCard) return;
                      triggerHaptic('success');
                      for (const c of STARTER_MEMORY_CARDS) {
                        onAddMemoryCard({
                          front: c.front,
                          back: c.back,
                          tag: c.tag,
                          deck: c.deck,
                          mnemonic: c.mnemonic,
                          starred: c.starred,
                        });
                      }
                    }}
                  >
                    <Plus size={13} /> 一键载入 {STARTER_MEMORY_CARDS.length} 张起步记忆卡
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <BottomSheet
        open={bulkOpen}
        title="智能切卡批量导入"
        subtitle="支持粉笔错题解析 / 微信读书笔记 / Anki Tab / Markdown CSV（全本地零依赖）"
        onClose={() => setBulkOpen(false)}
        footer={
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%' }}
            disabled={parsedBulkPreview.length === 0 || !onAddMemoryCardsBulk}
            onClick={() => {
              if (parsedBulkPreview.length === 0) return;
              triggerHaptic('success');
              onAddMemoryCardsBulk?.(parsedBulkPreview);
              setBulkOpen(false);
            }}
          >
            <Plus size={14} /> 导入 {parsedBulkPreview.length} 张记忆卡（格式：{parsedExternalResult.formatDetected}）
          </button>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="chip-row">
            {[
              { id: 'auto' as const, label: '自动识别' },
              { id: 'fenbi' as const, label: '粉笔错题' },
              { id: 'weread' as const, label: '微信读书' },
              { id: 'anki' as const, label: 'Anki 制表符' },
            ].map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                className={`chip ${bulkFormat === fmt.id ? 'chip--active' : ''}`}
                onClick={() => setBulkFormat(fmt.id)}
              >
                {fmt.label}
              </button>
            ))}
          </div>
          <input
            className="input-field"
            value={bulkTag}
            onChange={(e) => setBulkTag(e.target.value)}
            placeholder="默认标签（行内未带标签时使用）"
          />
          <textarea
            className="input-field"
            rows={6}
            value={bulkRaw}
            onChange={(e) => setBulkRaw(e.target.value)}
            placeholder="粘贴粉笔【题目】【答案】【解析】、微信读书 ◆ 划线、Anki Tab 或 正面::背面…"
            style={{ fontSize: 12, lineHeight: 1.5 }}
          />
          {parsedBulkPreview.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                预览首 {Math.min(3, parsedBulkPreview.length)} 张（共解析 {parsedBulkPreview.length} 张）
              </div>
              {parsedBulkPreview.slice(0, 3).map((card) => (
                <div
                  key={card.id}
                  style={{
                    padding: 10,
                    borderRadius: 14,
                    background: 'var(--surface-alt)',
                    fontSize: 12,
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{card.front}</div>
                  <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>{card.back}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        open={deckFilterSheetOpen}
        title="筛选记忆卡组"
        onClose={() => setDeckFilterSheetOpen(false)}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className={`chip ${cardStarOnly ? 'chip--active' : ''}`}
            style={{ justifyContent: 'center' }}
            onClick={() => setCardStarOnly((v) => !v)}
          >
            <Star size={12} /> {cardStarOnly ? '已启用：仅看标星卡' : '全部（含未标星）'}
          </button>
          <div className="chip-row">
            <button
              type="button"
              className={`chip ${cardDeckFilter === 'all' ? 'chip--active' : ''}`}
              onClick={() => {
                setCardDeckFilter('all');
                setDeckFilterSheetOpen(false);
              }}
            >
              全部卡组 ({customMemoryCards.length})
            </button>
            {availableDecks.map((dk) => (
              <button
                key={dk}
                type="button"
                className={`chip ${cardDeckFilter === dk ? 'chip--active' : ''}`}
                onClick={() => {
                  setCardDeckFilter(dk);
                  setDeckFilterSheetOpen(false);
                }}
              >
                {dk}
              </button>
            ))}
          </div>
        </div>
      </BottomSheet>
      {sprintOpen ? (
        <Suspense fallback={null}>
          <ReflexSprintModal
            open={sprintOpen}
            soundEnabled
            bestStats={reflexSprintBest}
            onUpdateBestStats={(nextBest) =>
              onUpdateAuxiliaryState?.((prev) => ({
                ...prev,
                reflexSprintBest: nextBest,
              }))
            }
            onMistake={onMistake}
            onRecordFsrs={onRecordFsrs}
            onCompleteSession={(rec) => onCompleteSession?.(rec, [])}
            onClose={() => setSprintOpen(false)}
          />
        </Suspense>
      ) : null}
    </div>
  );
};
