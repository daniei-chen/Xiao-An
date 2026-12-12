import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Flag,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import {
  CustomMemoryCard,
  DATA_3STEP_CHAIN_DRILLS,
  DataThreeStepChainDrill,
  MistakeCauseTag,
  MistakeItem,
  PracticeRecord,
  shuffleDrillOptions,
} from '@xingce/core';
import { SubpageNav } from './ui/SubpageNav';
import { SettlementRing } from './SettlementRing';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface DataThreeStepRunnerProps {
  backLabel?: string;
  soundEnabled?: boolean;
  onBack: () => void;
  onRecord: (record: PracticeRecord) => void;
  onMistake: (mistake: MistakeItem) => void;
  onSaveCard?: (card: Omit<CustomMemoryCard, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const TOPICS: ('all' | DataThreeStepChainDrill['topic'])[] = [
  'all',
  '基期与现期',
  '增长率与隔年/混合',
  '比重与两期比较',
  '平均数与倍数',
];

export const DataThreeStepRunner: React.FC<DataThreeStepRunnerProps> = ({
  backLabel = '资料分析',
  soundEnabled = true,
  onBack,
  onRecord,
  onMistake,
  onSaveCard,
}) => {
  const [topic, setTopic] = useState<'all' | DataThreeStepChainDrill['topic']>('all');
  const [roundNonce, setRoundNonce] = useState(0);
  const pool = useMemo(() => {
    const filtered =
      topic === 'all'
        ? DATA_3STEP_CHAIN_DRILLS
        : DATA_3STEP_CHAIN_DRILLS.filter((d) => d.topic === topic);
    return filtered.map((d) => ({
      ...d,
      step1Type: { ...d.step1Type, ...shuffleDrillOptions(d.step1Type.options, d.step1Type.answerIndex) },
      step2Formula: { ...d.step2Formula, ...shuffleDrillOptions(d.step2Formula.options, d.step2Formula.answerIndex) },
      step3Estimate: { ...d.step3Estimate, ...shuffleDrillOptions(d.step3Estimate.options, d.step3Estimate.answerIndex) },
    }));
  }, [topic, roundNonce]);

  const [cursor, setCursor] = useState(0);
  const [subStep, setSubStep] = useState<1 | 2 | 3>(1);
  const [picks, setPicks] = useState<{ s1?: number; s2?: number; s3?: number }>({});
  const [stepTimes, setStepTimes] = useState<number[]>([]);
  const [correctItems, setCorrectItems] = useState(0);
  const [finished, setFinished] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const stageStartRef = useRef<number>(Date.now());
  const lastMistakeIdRef = useRef<Record<string, string>>({});

  useEffect(() => {
    return registerBackHandler(() => {
      if (cursor > 0 || finished) {
        resetRound();
        return true;
      }
      onBack();
      return true;
    });
  }, [cursor, finished, onBack]);

  const current = pool[cursor];

  const resetRound = (nextTopic = topic) => {
    setTopic(nextTopic);
    setRoundNonce((n) => n + 1);
    setCursor(0);
    setSubStep(1);
    setPicks({});
    setStepTimes([]);
    setCorrectItems(0);
    setFinished(false);
    setSavedNotice(null);
    stageStartRef.current = Date.now();
  };

  if (!current) {
    return null;
  }

  const activeStage =
    subStep === 1 ? current.step1Type : subStep === 2 ? current.step2Formula : current.step3Estimate;
  const currentPick = subStep === 1 ? picks.s1 : subStep === 2 ? picks.s2 : picks.s3;
  const stageDone = picks.s3 !== undefined;

  const handleSelectOption = (optIdx: number) => {
    if (currentPick !== undefined) return;
    const elapsedSec = Math.max(1, Math.round((Date.now() - stageStartRef.current) / 100) / 10);
    setStepTimes((prev) => [...prev, elapsedSec]);

    const nextPicks =
      subStep === 1
        ? { ...picks, s1: optIdx }
        : subStep === 2
          ? { ...picks, s2: optIdx }
          : { ...picks, s3: optIdx };
    setPicks(nextPicks);

    const ok = optIdx === activeStage.answerIndex;
    if (ok) {
      triggerHaptic('light');
      playCorrectSound(soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(soundEnabled);
    }

    if (subStep === 3) {
      const allRight =
        nextPicks.s1 === current.step1Type.answerIndex &&
        nextPicks.s2 === current.step2Formula.answerIndex &&
        optIdx === current.step3Estimate.answerIndex;
      if (allRight) {
        setCorrectItems((c) => c + 1);
      } else {
        const misId = `da3_${current.id}_${Date.now()}`;
        lastMistakeIdRef.current[current.id] = misId;
        onMistake({
          id: misId,
          timestamp: Date.now(),
          category: 'data_analysis',
          subType: 'data_3step',
          subTypeLabel: `资料三步连环 · ${current.topic}`,
          prompt: `${current.material}\n${current.question}`,
          userAnswer: `${activeStage.options[optIdx] ?? ''}`,
          expectedAnswer: current.step3Estimate.options[current.step3Estimate.answerIndex] ?? '',
          formula: current.oneLineVerdict,
          explanation: current.detailExplanation,
          mastered: false,
        });
      }
    } else {
      window.setTimeout(() => {
        stageStartRef.current = Date.now();
        setSubStep((s) => (s === 1 ? 2 : 3));
      }, 360);
    }
  };

  const handleNextQuestion = () => {
    if (cursor + 1 >= pool.length) {
      setFinished(true);
      const totalDuration = Math.max(10, Math.round(stepTimes.reduce((a, b) => a + b, 0)));
      onRecord({
        id: `da3_round_${Date.now()}`,
        timestamp: Date.now(),
        category: 'data_analysis',
        subType: 'data_3step',
        subTypeLabel: '资料 10 秒三步连环',
        correctCount: correctItems,
        totalCount: pool.length,
        durationMs: totalDuration * 1000,
      });
      return;
    }
    setCursor((c) => c + 1);
    setSubStep(1);
    setPicks({});
    setSavedNotice(null);
    stageStartRef.current = Date.now();
  };

  const handleSaveCard = () => {
    if (!onSaveCard) return;
    onSaveCard({
      front: `【10秒三步 · ${current.topic}】${current.question}`,
      back: `{{${current.step2Formula.options[current.step2Formula.answerIndex]}}}\n${current.oneLineVerdict}`,
      tag: '资料三步反射',
      deck: '资料分析公式卡',
      source: `da3:${current.id}`,
    });
    setSavedNotice('已收进记忆卡');
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || finished || errataTarget) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const up = e.key.toUpperCase();
    const mapped = map[up];
    if (mapped !== undefined && currentPick === undefined && mapped < activeStage.options.length) {
      e.preventDefault();
      handleSelectOption(mapped);
    } else if (stageDone && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleNextQuestion();
    } else if (stageDone && up === 'S' && onSaveCard) {
      e.preventDefault();
      handleSaveCard();
    }
  };

  useEffect(() => {
    const fn = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <SubpageNav
        backLabel={backLabel}
        title="资料 10 秒三步连环（不动笔）"
        onBack={onBack}
      />

      <div className="pill-scroll" style={{ maxWidth: '100%', paddingBottom: 4 }}>
        {TOPICS.map((t) => (
          <button
            key={t}
            type="button"
            className={`chip ${topic === t ? 'chip--active' : ''}`}
            onClick={() => resetRound(t)}
          >
            {t === 'all' ? `全部 (${DATA_3STEP_CHAIN_DRILLS.length})` : t}
          </button>
        ))}
      </div>

      {!finished ? (
        <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="pill-tag">{current.topic}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Timer size={12} /> 3s + 3s + 4s
              </span>
              <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                {cursor + 1} / {pool.length}
              </span>
            </div>
          </div>

          <div
            style={{
              padding: 12,
              borderRadius: 14,
              background: 'var(--surface-alt)',
              fontSize: 14,
              lineHeight: 1.7,
            }}
          >
            <div style={{ color: 'var(--text-secondary)', marginBottom: 4 }}>{current.material}</div>
            <strong>{current.question}</strong>
          </div>

          <div className="three-step-rail">
            {[
              { n: 1 as const, label: '1 判题型', pick: picks.s1, ans: current.step1Type.answerIndex },
              { n: 2 as const, label: '2 选列式', pick: picks.s2, ans: current.step2Formula.answerIndex },
              { n: 3 as const, label: '3 挑估算', pick: picks.s3, ans: current.step3Estimate.answerIndex },
            ].map((s) => {
              const active = subStep === s.n && !stageDone;
              const ok = s.pick !== undefined && s.pick === s.ans;
              const bad = s.pick !== undefined && s.pick !== s.ans;
              return (
                <div
                  key={s.n}
                  className={`three-step-pill ${active ? 'active' : ''} ${ok ? 'ok' : ''} ${bad ? 'bad' : ''}`}
                >
                  {s.label}
                </div>
              );
            })}
          </div>

          <div style={{ fontSize: 14, fontWeight: 700 }}>{activeStage.prompt}</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {activeStage.options.map((opt, idx) => {
              const revealed = currentPick !== undefined;
              const isRight = idx === activeStage.answerIndex;
              const isPicked = idx === currentPick;
              return (
                <button
                  key={`${current.id}_s${subStep}_${idx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelectOption(idx)}
                  style={{
                    textAlign: 'left',
                    padding: '12px 14px',
                    borderRadius: 14,
                    border: `1.5px solid ${
                      revealed
                        ? isRight
                          ? 'var(--good)'
                          : isPicked
                            ? 'var(--bad)'
                            : 'var(--border)'
                        : 'var(--border)'
                    }`,
                    background: revealed
                      ? isRight
                        ? 'var(--good-soft)'
                        : isPicked
                          ? 'var(--bad-soft)'
                          : 'var(--surface)'
                      : 'var(--surface)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    fontSize: 14,
                  }}
                >
                  <span>{opt}</span>
                  {revealed && isRight && <CheckCircle2 size={16} color="var(--good)" />}
                  {revealed && isPicked && !isRight && <XCircle size={16} color="var(--bad)" />}
                </button>
              );
            })}
          </div>

          {stageDone && (
            <div className="explanation-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                {current.oneLineVerdict}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {current.detailExplanation}
              </div>
              <ErrataInlineBanner questionId={current.id} moduleKey="data_3step" />
              <OptionAuditCollapse
                options={current.step3Estimate.options}
                answerIndex={current.step3Estimate.answerIndex}
                analysis={current.detailExplanation}
              />
              {(picks.s1 !== current.step1Type.answerIndex ||
                picks.s2 !== current.step2Formula.answerIndex ||
                picks.s3 !== current.step3Estimate.answerIndex) ? (
                <QuickCauseTagPicker
                  subject="data_analysis"
                  selected={causeTags[current.id] ?? ''}
                  onSelect={(tag) => {
                    setCauseTags((prev) => ({ ...prev, [current.id]: tag }));
                    onMistake({
                      id: lastMistakeIdRef.current[current.id] ?? `da3_cause_${current.id}`,
                      timestamp: Date.now(),
                      category: 'data_analysis',
                      subType: 'data_3step',
                      subTypeLabel: `资料三步连环 · ${current.topic}`,
                      prompt: `${current.material}\n${current.question}`,
                      userAnswer: `${current.step3Estimate.options[picks.s3 ?? 0] ?? ''}`,
                      expectedAnswer: current.step3Estimate.options[current.step3Estimate.answerIndex] ?? '',
                      formula: current.oneLineVerdict,
                      explanation: current.detailExplanation,
                      mastered: false,
                      causeTag: tag,
                    });
                  }}
                />
              ) : null}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {onSaveCard && (
                  <button type="button" className="btn btn-sm" onClick={handleSaveCard}>
                    <BookmarkPlus size={14} /> {savedNotice ?? '收进记忆卡'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setErrataTarget({
                      questionId: current.id,
                      moduleTitle: '资料 10 秒三步连环',
                      prompt: current.question,
                    })
                  }
                >
                  <Flag size={13} /> 纠错
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={handleNextQuestion}
                >
                  {cursor + 1 >= pool.length ? '看战报' : '下一题'} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <SettlementRing acc={pool.length > 0 ? Math.round((correctItems / pool.length) * 100) : 0} />
          <strong style={{ fontSize: 16 }}>资料三步连环训练完成</strong>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            三步全通 {correctItems} / {pool.length} 题
          </span>
          <button type="button" className="btn btn-primary" onClick={() => resetRound(topic)}>
            <RotateCcw size={14} /> 再来一轮
          </button>
        </div>
      )}

      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
