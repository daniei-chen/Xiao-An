import React, { useState } from 'react';
import { ChevronLeft, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  AuxiliaryDrillPrefs,
  MistakeItem,
  PracticeRecord,
  READING_DISTRACTOR_DRILLS,
  READING_STRUCTURE_DRILLS,
  ReadingStructureKind,
  VERBAL_ORDER_ANCHOR_DRILLS,
  VERBAL_PAIR_NUANCE_DRILLS,
  VerbalNuanceKind,
  prioritizeAndShuffleDrills,
  prioritizeUnseenDrills,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../../components/MicroDrillRunner';
import { UnifiedFsrsRecorder } from '../../hooks/useUnifiedDrillFeedback';
import { triggerHaptic } from '../../utils/nativeBridge';
import { scrollPageToTop } from '../../utils/scroll';

export type VerbalMicroMode = 'pair_nuance' | 'reading_structure' | 'order_anchor' | 'reading_distractor';

interface VerbalMicroViewProps {
  mode: VerbalMicroMode;
  soundEnabled: boolean;
  drillPrefs?: AuxiliaryDrillPrefs;
  seenIds?: string[];
  onMarkSeen?: (ids: string[]) => void;
  onUpdateDrillPrefs?: (patch: AuxiliaryDrillPrefs) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; source?: string }) => void;
  onToggleSound: () => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onBack: () => void;
}

const NUANCE_FILTERS: { id: VerbalNuanceKind | 'all'; label: string }[] = [
  { id: 'all', label: '全部 5 类 (40题)' },
  { id: '语义轻重', label: '语义轻重' },
  { id: '搭配对象', label: '搭配对象' },
  { id: '适用语境', label: '适用语境' },
  { id: '感情色彩', label: '感情色彩' },
  { id: '语法功能', label: '语法功能' },
];

const STRUCTURE_FILTERS: { id: ReadingStructureKind | 'all'; label: string }[] = [
  { id: 'all', label: '全部 4 类 (32题)' },
  { id: '转折结构', label: '转折结构' },
  { id: '因果结构', label: '因果结构' },
  { id: '对策结构', label: '对策结构' },
  { id: '总分结构', label: '总分结构' },
];

export const VerbalMicroView: React.FC<VerbalMicroViewProps> = ({
  mode,
  soundEnabled,
  drillPrefs,
  seenIds,
  onMarkSeen,
  onUpdateDrillPrefs,
  onRecordFsrs,
  onSaveMemoryCard,
  onToggleSound,
  onSavePracticeRecord,
  onAddMistakes,
  onBack,
}) => {
  const [nuanceKind, setNuanceKind] = useState<VerbalNuanceKind | 'all'>('all');
  const [structureKind, setStructureKind] = useState<ReadingStructureKind | 'all'>('all');
  const [roundSize, setRoundSize] = useState<number>(mode === 'pair_nuance' ? 10 : 8);
  const [activeItems, setActiveItems] = useState<MicroDrillItem[] | null>(null);

  const isNuance = mode === 'pair_nuance';
  const isOrder = mode === 'order_anchor';
  const isDistractor = mode === 'reading_distractor';
  const title = isNuance
    ? '双词微差快判'
    : isOrder
      ? '语句排序·首句与捆绑'
      : isDistractor
        ? '四大干扰项 5 秒排雷'
        : '主旨结构快刷';
  const nuancePool =
    nuanceKind === 'all'
      ? VERBAL_PAIR_NUANCE_DRILLS
      : VERBAL_PAIR_NUANCE_DRILLS.filter((d) => d.nuanceKind === nuanceKind);
  const structurePool =
    structureKind === 'all'
      ? READING_STRUCTURE_DRILLS
      : READING_STRUCTURE_DRILLS.filter((d) => d.structure === structureKind);
  const poolStats = isNuance
    ? prioritizeUnseenDrills(nuancePool, seenIds, roundSize)
    : isOrder
      ? prioritizeUnseenDrills(VERBAL_ORDER_ANCHOR_DRILLS, seenIds, roundSize)
      : isDistractor
        ? prioritizeUnseenDrills(READING_DISTRACTOR_DRILLS, seenIds, roundSize)
        : prioritizeUnseenDrills(structurePool, seenIds, roundSize);

  const startRound = () => {
    triggerHaptic('light');
    if (isNuance) {
      const { batch } = prioritizeAndShuffleDrills(nuancePool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: `${d.nuanceKind} · ${d.pairTitle}`,
          prompt: d.sentence,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.explanation,
        }))
      );
    } else if (isOrder) {
      const { batch } = prioritizeAndShuffleDrills(VERBAL_ORDER_ANCHOR_DRILLS, seenIds, roundSize);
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
    } else if (isDistractor) {
      const { batch } = prioritizeAndShuffleDrills(READING_DISTRACTOR_DRILLS, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: d.tagLabel,
          prompt: d.prompt,
          options: d.options,
          answerIndex: d.answerIndex,
          oneLineVerdict: d.oneLineVerdict,
          detailExplanation: d.detailExplanation,
        }))
      );
    } else {
      const { batch } = prioritizeAndShuffleDrills(structurePool, seenIds, roundSize);
      setActiveItems(
        batch.map((d) => ({
          id: d.id,
          tagLabel: `${d.structure} · 标志「${d.signalWord}」`,
          prompt: d.prompt,
          highlightSegments: d.segments,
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
        category="idioms"
        subType={
          isNuance
            ? `verbal_pair_nuance_${nuanceKind}`
            : isOrder
              ? 'verbal_order_anchor'
              : isDistractor
                ? 'verbal_reading_distractor'
                : `verbal_reading_structure_${structureKind}`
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
        onCompleteSession={(rec, mistakes) => {
          onSavePracticeRecord(rec);
          if (mistakes.length > 0) onAddMistakes?.(mistakes);
        }}
        onMistake={(m) => onAddMistakes?.([m])}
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
          <ChevronLeft size={20} /> 言语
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
          {isNuance
            ? '聚焦二选一高频易混微差，每题仅判 1 个决定性语境特征。'
            : isOrder
              ? '专攻语句排序 5 秒起手式：剔除指代词/关联词首句，抓顶针与话题捆绑。'
              : isDistractor
                ? '5 秒揪出片段阅读四大高频病灶：偷换概念 / 无中生有 / 强加因果 / 绝对化表述。'
                : '判题后即时高亮「铺垫 / 主旨 / 陷阱」三色结构，一眼锁定重心句。'}
          <span style={{ marginLeft: 8, color: 'var(--accent)', fontWeight: 700 }}>
            已刷 {poolStats.seenInPool}/{poolStats.totalPool} 题（优先抽未刷）
          </span>
        </p>

        {!isOrder && !isDistractor ? (
          <fieldset className="subject-fieldset">
            <legend>{isNuance ? '微差维度' : '行文结构'}</legend>
            <div className="subject-options">
              {isNuance
                ? NUANCE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip ${nuanceKind === f.id ? 'active' : ''}`}
                      aria-pressed={nuanceKind === f.id}
                      onClick={() => setNuanceKind(f.id)}
                    >
                      {f.label}
                    </button>
                  ))
                : STRUCTURE_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`chip ${structureKind === f.id ? 'active' : ''}`}
                      aria-pressed={structureKind === f.id}
                      onClick={() => setStructureKind(f.id)}
                    >
                      {f.label}
                    </button>
                  ))}
            </div>
          </fieldset>
        ) : null}

        <fieldset className="subject-fieldset">
          <legend>每轮题量</legend>
          <div className="subject-options">
            {(isNuance ? [8, 10, 15] : [8, 12, 16]).map((n) => (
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
