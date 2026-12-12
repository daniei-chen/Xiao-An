import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, CheckCircle2, ChevronRight, Flag, RotateCcw, XCircle } from 'lucide-react';
import {
  CustomMemoryCard,
  GRAPHIC_TWIN_BRANCH_DRILLS,
  MistakeCauseTag,
  MistakeItem,
  PracticeRecord,
  shuffleDrillOptions,
} from '@xingce/core';
import { SubpageNav } from './ui/SubpageNav';
import { GraphicReasoningSvg } from './GraphicReasoningSvg';
import { SettlementRing } from './SettlementRing';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface GraphicTwinBranchViewProps {
  backLabel?: string;
  soundEnabled?: boolean;
  onBack: () => void;
  onRecord: (record: PracticeRecord) => void;
  onMistake: (mistake: MistakeItem) => void;
  onSaveCard?: (card: Omit<CustomMemoryCard, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const GraphicTwinBranchView: React.FC<GraphicTwinBranchViewProps> = ({
  backLabel = '判断推理',
  soundEnabled = true,
  onBack,
  onRecord,
  onMistake,
  onSaveCard,
}) => {
  const [roundNonce, setRoundNonce] = useState(0);
  const drills = useMemo(
    () =>
      GRAPHIC_TWIN_BRANCH_DRILLS.map((d) => ({
        ...d,
        ...shuffleDrillOptions(d.options, d.answerIndex),
      })),
    [roundNonce]
  );
  const [cursor, setCursor] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);
  const [causeTags, setCauseTags] = useState<Record<string, MistakeCauseTag>>({});
  const lastMistakeIdRef = useRef<Record<string, string>>({});

  useEffect(() => {
    return registerBackHandler(() => {
      if (cursor > 0 || done) {
        setCursor(0);
        setChosen(null);
        setCorrectCount(0);
        setDone(false);
        return true;
      }
      onBack();
      return true;
    });
  }, [cursor, done, onBack]);

  const current = drills[cursor];
  if (!current) return null;

  const handleChoose = (optIdx: number) => {
    if (chosen !== null) return;
    setChosen(optIdx);
    const ok = optIdx === current.answerIndex;
    if (ok) {
      setCorrectCount((c) => c + 1);
      triggerHaptic('success');
      playCorrectSound(soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(soundEnabled);
      const misId = `gtb_${current.id}_${Date.now()}`;
      lastMistakeIdRef.current[current.id] = misId;
      onMistake({
        id: misId,
        timestamp: Date.now(),
        category: 'judgment',
        subType: 'graphic_twin',
        subTypeLabel: `双图分流树 · ${current.pairTitle}`,
        prompt: current.prompt,
        userAnswer: current.options[optIdx] ?? '',
        expectedAnswer: current.options[current.answerIndex] ?? '',
        formula: current.oneLineVerdict,
        explanation: current.detailExplanation,
        mastered: false,
      });
    }
  };

  const handleNext = () => {
    if (cursor + 1 >= drills.length) {
      setDone(true);
      onRecord({
        id: `gtb_round_${Date.now()}`,
        timestamp: Date.now(),
        category: 'judgment',
        subType: 'graphic_twin',
        subTypeLabel: '易混特征图双图分流树',
        correctCount,
        totalCount: drills.length,
        durationMs: drills.length * 10 * 1000,
      });
      return;
    }
    setCursor((c) => c + 1);
    setChosen(null);
    setSavedNotice(null);
  };

  const handleRestart = () => {
    setRoundNonce((n) => n + 1);
    setCursor(0);
    setChosen(null);
    setCorrectCount(0);
    setDone(false);
    setSavedNotice(null);
  };

  const handleSaveCard = () => {
    if (!onSaveCard) return;
    onSaveCard({
      front: `【双图分流 · ${current.pairTitle}】${current.triggerCue}`,
      back: `{{${current.oneLineVerdict}}}\n${current.detailExplanation}`,
      tag: '图推双图分流',
      deck: '判断图推反应树',
      source: `gtb:${current.id}`,
    });
    setSavedNotice('已收进记忆卡');
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keyRef.current = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || done || errataTarget) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (document.querySelector('.modal-backdrop')) return;
    const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, '4': 3, A: 0, B: 1, C: 2, D: 3 };
    const up = e.key.toUpperCase();
    const mapped = map[up];
    if (mapped !== undefined && chosen === null && mapped < current.options.length) {
      e.preventDefault();
      handleChoose(mapped);
    } else if (chosen !== null && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleNext();
    } else if (chosen !== null && up === 'S' && onSaveCard) {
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
        title="易混特征图 · 双图分流树"
        onBack={onBack}
      />

      {!done ? (
        <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="pill-tag">{current.pairTitle}</span>
            <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              {cursor + 1} / {drills.length}
            </span>
          </div>

          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{current.triggerCue}</div>

          <div className="twin-graphic-compare">
            <div className="twin-graphic-pane">
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginBottom: 6 }}>
                图 A
              </div>
              <GraphicReasoningSvg descriptor={current.panelA} size={86} />
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                {current.panelAHint}
              </div>
            </div>
            <div className="twin-graphic-pane">
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-indigo, #5856d6)', marginBottom: 6 }}>
                图 B
              </div>
              <GraphicReasoningSvg descriptor={current.panelB} size={86} />
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 6 }}>
                {current.panelBHint}
              </div>
            </div>
          </div>

          <div style={{ fontSize: 14, fontWeight: 700 }}>{current.prompt}</div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {current.options.map((opt, idx) => {
              const revealed = chosen !== null;
              const isRight = idx === current.answerIndex;
              const isPicked = idx === chosen;
              return (
                <button
                  key={`${current.id}_opt_${idx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleChoose(idx)}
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
                    lineHeight: 1.5,
                  }}
                >
                  <span>{opt}</span>
                  {revealed && isRight && <CheckCircle2 size={16} color="var(--good)" />}
                  {revealed && isPicked && !isRight && <XCircle size={16} color="var(--bad)" />}
                </button>
              );
            })}
          </div>

          {chosen !== null && (
            <div className="explanation-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                {current.oneLineVerdict}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {current.detailExplanation}
              </div>
              <ErrataInlineBanner questionId={current.id} moduleKey="graphic_twin" />
              <OptionAuditCollapse
                options={current.options}
                answerIndex={current.answerIndex}
                analysis={current.detailExplanation}
              />
              {chosen !== current.answerIndex ? (
                <QuickCauseTagPicker
                  subject="judgment"
                  selected={causeTags[current.id] ?? ''}
                  onSelect={(tag) => {
                    setCauseTags((prev) => ({ ...prev, [current.id]: tag }));
                    onMistake({
                      id: lastMistakeIdRef.current[current.id] ?? `gtb_cause_${current.id}`,
                      timestamp: Date.now(),
                      category: 'judgment',
                      subType: 'graphic_twin',
                      subTypeLabel: `双图分流树 · ${current.pairTitle}`,
                      prompt: current.prompt,
                      userAnswer: current.options[chosen ?? 0] ?? '',
                      expectedAnswer: current.options[current.answerIndex] ?? '',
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
                      moduleTitle: '双图分流树',
                      prompt: current.prompt,
                    })
                  }
                >
                  <Flag size={13} /> 纠错
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={handleNext}
                >
                  {cursor + 1 >= drills.length ? '看战报' : '下一组对照'} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <SettlementRing acc={Math.round((correctCount / drills.length) * 100)} />
          <strong style={{ fontSize: 16 }}>{drills.length} 组双图分流树训练完成</strong>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            3 秒分流判断命中 {correctCount} / {drills.length} 组
          </span>
          <button type="button" className="btn btn-primary" onClick={handleRestart}>
            <RotateCcw size={14} /> 重新训练
          </button>
        </div>
      )}

      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
