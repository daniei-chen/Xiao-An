import React, { useState } from 'react';
import { ChevronLeft, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  ANALOGY_SECONDARY_DRILLS,
  ARGUMENT_KILLSHOT_DRILLS,
  ARGUMENT_PK_MICRO_DRILLS,
  AnalogySecondaryAxis,
  ArgumentPkKind,
  AuxiliaryDrillPrefs,
  DEFINITION_COMPONENT_DRILLS,
  GRAPHIC_FEATURE_TRIGGER_DRILLS,
  LOGIC_BREAKTHROUGH_DRILLS,
  LOGIC_FALLACY_SET_DRILLS,
  LOGIC_TRANSLATION_MICRO_DRILLS,
  LogicTranslationKind,
  MistakeItem,
  PracticeRecord,
  prioritizeAndShuffleDrills,
  prioritizeUnseenDrills,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../../components/MicroDrillRunner';
import { UnifiedFsrsRecorder } from '../../hooks/useUnifiedDrillFeedback';
import { triggerHaptic } from '../../utils/nativeBridge';
import { scrollPageToTop } from '../../utils/scroll';

export type JudgmentMicroMode =
  | 'feature_trigger'
  | 'analogy_secondary'
  | 'def_component'
  | 'logic_translation'
  | 'argument_pk'
  | 'logic_breakthrough'
  | 'argument_killshot'
  | 'logic_fallacy';

interface JudgmentMicroViewProps {
  mode: JudgmentMicroMode;
  soundEnabled: boolean;
  drillPrefs?: AuxiliaryDrillPrefs;
  seenIds?: string[];
  onMarkSeen?: (ids: string[]) => void;
  onUpdateDrillPrefs?: (patch: AuxiliaryDrillPrefs) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onToggleSound: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onBack: () => void;
}

const ANALOGY_AXES: { id: AnalogySecondaryAxis | 'all'; label: string }[] = [
  { id: 'all', label: '全部 6 类 (36题)' },
  { id: '必然/或然', label: '必然/或然' },
  { id: '自然/人工', label: '自然/人工' },
  { id: '语法结构', label: '语法结构' },
  { id: '主体一致', label: '主体一致' },
  { id: '感情色彩', label: '感情色彩' },
  { id: '功能主次', label: '功能主次' },
];

const LOGIC_RULE_KINDS: { id: LogicTranslationKind | 'all'; label: string }[] = [
  { id: 'all', label: '全部 5 类 (40题)' },
  { id: '前推后(如果就)', label: '如果就' },
  { id: '后推前(只有才)', label: '只有才' },
  { id: '除非否则', label: '除非否则' },
  { id: '逆否与摩根定律', label: '摩根与矛盾' },
  { id: '递推与且或否', label: '递推且或' },
];

const ARGUMENT_PK_KINDS: { id: ArgumentPkKind | 'all'; label: string }[] = [
  { id: 'all', label: '全部 4 类 (36题)' },
  { id: '削弱·否论点 vs 另有他因', label: '否论点/他因' },
  { id: '削弱·拆桥 vs 举反例', label: '拆桥/反例' },
  { id: '加强·搭桥 vs 补论据', label: '搭桥/补论据' },
  { id: '因果倒置 vs 对比实验', label: '因果倒置' },
];

export const JudgmentMicroView: React.FC<JudgmentMicroViewProps> = ({
  mode,
  soundEnabled,
  drillPrefs,
  seenIds,
  onMarkSeen,
  onUpdateDrillPrefs,
  onRecordFsrs,
  onSaveMemoryCard,
  onToggleSound,
  onCompleteSession,
  onMistake,
  onBack,
}) => {
  const [axis, setAxis] = useState<AnalogySecondaryAxis | 'all'>('all');
  const [logicKind, setLogicKind] = useState<LogicTranslationKind | 'all'>('all');
  const [pkKind, setPkKind] = useState<ArgumentPkKind | 'all'>('all');
  const [roundSize, setRoundSize] = useState<number>(mode === 'def_component' ? 8 : 10);
  const [activeItems, setActiveItems] = useState<MicroDrillItem[] | null>(null);

  const title =
    mode === 'feature_trigger'
      ? '特征图 3 秒反应'
      : mode === 'analogy_secondary'
        ? '类比二级辨析'
        : mode === 'logic_translation'
          ? '翻译推理 3 秒换算'
          : mode === 'argument_pk'
            ? '削弱加强力度 PK'
            : mode === 'logic_breakthrough'
              ? '朴素逻辑·突破口秒锁'
              : mode === 'argument_killshot'
                ? '论证杀招秒判'
                : mode === 'logic_fallacy'
                  ? '集合推理与逻辑谬误'
                  : '定义成分高亮';

  const featurePool = GRAPHIC_FEATURE_TRIGGER_DRILLS;
  const analogyPool =
    axis === 'all' ? ANALOGY_SECONDARY_DRILLS : ANALOGY_SECONDARY_DRILLS.filter((d) => d.axis === axis);
  const logicPool =
    logicKind === 'all'
      ? LOGIC_TRANSLATION_MICRO_DRILLS
      : LOGIC_TRANSLATION_MICRO_DRILLS.filter((d) => d.ruleKind === logicKind);
  const pkPool =
    pkKind === 'all' ? ARGUMENT_PK_MICRO_DRILLS : ARGUMENT_PK_MICRO_DRILLS.filter((d) => d.pkKind === pkKind);
  const defPool = DEFINITION_COMPONENT_DRILLS;

  const currentPool =
    mode === 'feature_trigger'
      ? featurePool
      : mode === 'analogy_secondary'
        ? analogyPool
        : mode === 'logic_translation'
          ? logicPool
          : mode === 'argument_pk'
            ? pkPool
            : mode === 'logic_breakthrough'
              ? LOGIC_BREAKTHROUGH_DRILLS
              : mode === 'argument_killshot'
                ? ARGUMENT_KILLSHOT_DRILLS
                : mode === 'logic_fallacy'
                  ? LOGIC_FALLACY_SET_DRILLS
                  : defPool;
  const poolStats = prioritizeUnseenDrills<{ id: string }>(currentPool, seenIds, roundSize);

  const startRound = () => {
    triggerHaptic('light');
    if (mode === 'feature_trigger') {
      const { batch } = prioritizeAndShuffleDrills(featurePool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: `特征图 · ${d.triggerHint}`,
          prompt: d.prompt,
          graphicPanels: d.panels,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    } else if (mode === 'analogy_secondary') {
      const { batch } = prioritizeAndShuffleDrills(analogyPool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: `${d.axis} · ${d.primaryRelation}`,
          prompt: `题干：${d.stem}`,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    } else if (mode === 'logic_translation') {
      const { batch } = prioritizeAndShuffleDrills(logicPool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: d.ruleKind,
          prompt: d.prompt,
          highlightSegments: d.segments,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    } else if (mode === 'argument_pk') {
      const { batch } = prioritizeAndShuffleDrills(pkPool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: d.pkKind,
          prompt: d.prompt,
          highlightSegments: d.segments,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    } else if (mode === 'logic_breakthrough') {
      const { batch } = prioritizeAndShuffleDrills(LOGIC_BREAKTHROUGH_DRILLS, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: d.tagLabel,
          prompt: d.prompt,
          highlightSegments: d.highlightSegments,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.detailExplanation,
        }))
      );
    } else if (mode === 'argument_killshot' || mode === 'logic_fallacy') {
      const targetPool = mode === 'argument_killshot' ? ARGUMENT_KILLSHOT_DRILLS : LOGIC_FALLACY_SET_DRILLS;
      const { batch } = prioritizeAndShuffleDrills(targetPool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: d.tagLabel,
          prompt: d.prompt,
          highlightSegments: d.highlightSegments,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.detailExplanation,
        }))
      );
    } else {
      const { batch } = prioritizeAndShuffleDrills(defPool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: `成分拆解 · ${d.term}`,
          prompt: d.prompt,
          highlightSegments: d.components,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    }
    scrollPageToTop(false);
  };

  if (activeItems) {
    return (
      <MicroDrillRunner
        title={title}
        backLabel={title}
        category="judgment"
        subType={
          mode === 'analogy_secondary'
            ? `judgment_analogy_secondary_${axis}`
            : `judgment_${mode}`
        }
        items={activeItems}
        soundEnabled={soundEnabled}
        defaultFastFlow
        drillPrefs={drillPrefs}
        seenIds={seenIds}
        totalPoolCount={poolStats.totalPool}
        onMarkSeen={onMarkSeen}
        onUpdateDrillPrefs={onUpdateDrillPrefs}
        onRecordFsrs={onRecordFsrs}
        onSaveMemoryCard={onSaveMemoryCard}
        onToggleSound={onToggleSound}
        onCompleteSession={onCompleteSession}
        onMistake={onMistake}
        onRestart={startRound}
        onExit={() => {
          setActiveItems(null);
          scrollPageToTop(false);
        }}
      />
    );
  }

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 判断
        </button>
        <span className="subject-nav__title">{title}</span>
        <button
          type="button"
          className="btn btn-icon"
          onClick={onToggleSound}
          aria-label={soundEnabled ? '关闭音效' : '开启音效'}
        >
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>

      <section className="card subject-settings" aria-label={`${title}设置`}>
        <p className="subject-stats">
          {mode === 'feature_trigger'
            ? '见到日字/田字/端点/对称轴等高辨识图形，3 秒内反射锁定首要考点。'
            : mode === 'analogy_secondary'
              ? '专攻一级关系相同时的二级杀招：必然/或然、自然/人工、语法、主体与主次功能。'
              : mode === 'logic_translation'
                ? '专练前推后、只有才、除非否则、摩根定律与连锁递推条件反射，杜绝犹豫绕弯。'
                : mode === 'argument_pk'
                  ? '直给论点与高纠结双选对比，训练否论点/他因/拆桥/搭桥/因果倒置最强力度秒判。'
                  : mode === 'logic_breakthrough'
                    ? '专练确定信息、最大信息、矛盾/反对锁与一拖五约束复用，5 秒锁死切入口。'
                    : '先用四色要素拆「主体 / 条件 / 方式 / 结果」，判题后再对照避坑细节。'}
          <span style={{ marginLeft: 8, color: 'var(--accent)', fontWeight: 700 }}>
            已刷 {poolStats.seenInPool}/{poolStats.totalPool} 题（优先抽未刷）
          </span>
        </p>

        {mode === 'logic_translation' ? (
          <fieldset className="subject-fieldset">
            <legend>规则分项</legend>
            <div className="subject-options">
              {LOGIC_RULE_KINDS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`chip ${logicKind === a.id ? 'active' : ''}`}
                  aria-pressed={logicKind === a.id}
                  onClick={() => setLogicKind(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {mode === 'argument_pk' ? (
          <fieldset className="subject-fieldset">
            <legend>力度题型</legend>
            <div className="subject-options">
              {ARGUMENT_PK_KINDS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`chip ${pkKind === a.id ? 'active' : ''}`}
                  aria-pressed={pkKind === a.id}
                  onClick={() => setPkKind(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {mode === 'analogy_secondary' ? (
          <fieldset className="subject-fieldset">
            <legend>二级考点</legend>
            <div className="subject-options">
              {ANALOGY_AXES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  className={`chip ${axis === a.id ? 'active' : ''}`}
                  aria-pressed={axis === a.id}
                  onClick={() => setAxis(a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset className="subject-fieldset">
          <legend>每轮题量</legend>
          <div className="subject-options">
            {(mode === 'analogy_secondary' ? [6, 10, 18] : [8, 12, 24]).map((n) => (
              <button
                key={n}
                type="button"
                className={`chip ${roundSize === n ? 'active' : ''}`}
                aria-pressed={roundSize === n}
                onClick={() => setRoundSize(n)}
              >
                {n} 题
              </button>
            ))}
          </div>
        </fieldset>

        <button type="button" className="btn btn-primary btn-pill" onClick={startRound}>
          <Zap size={16} /> 开始极速微专练
        </button>
      </section>
    </div>
  );
};
