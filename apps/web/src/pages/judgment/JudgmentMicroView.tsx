import React, { useState } from 'react';
import { ChevronLeft, Volume2, VolumeX, Zap } from 'lucide-react';
import {
  AnalogySecondaryAxis,
  MistakeItem,
  PracticeRecord,
  buildAnalogySecondaryBatch,
  buildDefinitionComponentBatch,
  buildGraphicFeatureTriggerBatch,
} from '@xingce/core';
import { MicroDrillItem, MicroDrillRunner } from '../../components/MicroDrillRunner';
import { triggerHaptic } from '../../utils/nativeBridge';
import { scrollPageToTop } from '../../utils/scroll';

export type JudgmentMicroMode = 'feature_trigger' | 'analogy_secondary' | 'def_component';

interface JudgmentMicroViewProps {
  mode: JudgmentMicroMode;
  soundEnabled: boolean;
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

export const JudgmentMicroView: React.FC<JudgmentMicroViewProps> = ({
  mode,
  soundEnabled,
  onToggleSound,
  onCompleteSession,
  onMistake,
  onBack,
}) => {
  const [axis, setAxis] = useState<AnalogySecondaryAxis | 'all'>('all');
  const [roundSize, setRoundSize] = useState<number>(mode === 'def_component' ? 8 : 10);
  const [activeItems, setActiveItems] = useState<MicroDrillItem[] | null>(null);

  const title =
    mode === 'feature_trigger'
      ? '特征图 3 秒反应'
      : mode === 'analogy_secondary'
        ? '类比二级辨析'
        : '定义成分高亮';

  const startRound = () => {
    triggerHaptic('light');
    if (mode === 'feature_trigger') {
      const batch = buildGraphicFeatureTriggerBatch(roundSize);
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
      const batch = buildAnalogySecondaryBatch(axis, roundSize);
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
    } else {
      const batch = buildDefinitionComponentBatch(roundSize);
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
              : '先用四色要素拆「主体 / 条件 / 方式 / 结果」，判题后再对照避坑细节。'}
        </p>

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
