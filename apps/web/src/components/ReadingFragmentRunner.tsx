import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Flame,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  MistakeItem,
  PracticeRecord,
  READING_FRAGMENT_DRILLS,
  ReadingFragmentDrill,
  buildReadingFragmentBatch,
  readingFragmentToPracticeQuestion,
  uid,
} from '@xingce/core';
import { XiaoAnMascotFx, pickXiaoAnReactionLine, pickXiaoAnSettlementLine } from './XiaoAnMascotFx';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playRecordBreakSound, playStageChime, playWrongSound } from '../utils/sound';

interface ReadingFragmentRunnerProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onBack: () => void;
}

interface FragmentLog {
  drill: ReadingFragmentDrill;
  pickedIndex: number;
  correct: boolean;
}

export const ReadingFragmentRunner: React.FC<ReadingFragmentRunnerProps> = ({
  soundEnabled,
  onToggleSound,
  onSavePracticeRecord,
  onAddMistakes,
  onBack,
}) => {
  const [drills, setDrills] = useState<ReadingFragmentDrill[] | null>(null);
  const [roundCount, setRoundCount] = useState<number>(10);
  const [idx, setIdx] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [logs, setLogs] = useState<FragmentLog[]>([]);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const sessionLoggedRef = useRef(false);

  useEffect(() => {
    return registerBackHandler(() => {
      if (drills) {
        setDrills(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [drills, onBack]);

  const startBatch = (count: number) => {
    triggerHaptic('light');
    const batch = buildReadingFragmentBatch(count);
    setRoundCount(count);
    setDrills(batch);
    setIdx(0);
    setPickedIndex(null);
    setLogs([]);
    setStreak(0);
    setDone(false);
    startedAtRef.current = Date.now();
    sessionLoggedRef.current = false;
    scrollPageToTop(false);
  };

  const finalizeRound = (finalLogs: FragmentLog[]) => {
    if (sessionLoggedRef.current) return;
    sessionLoggedRef.current = true;
    const total = finalLogs.length;
    const right = finalLogs.filter((l) => l.correct).length;
    const acc = total > 0 ? Math.round((right / total) * 100) : 0;
    const durationMs = Math.max(1000, Date.now() - startedAtRef.current);

    onSavePracticeRecord({
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'idioms',
      subType: 'reading_fragment',
      subTypeLabel: '片段阅读',
      totalCount: total,
      correctCount: right,
      durationMs,
      evaluationKind: 'objective',
    });

    if (acc >= 85) playRecordBreakSound(soundEnabled);
    else playStageChime(soundEnabled);
  };

  const handlePick = (optIdx: number) => {
    if (!drills || pickedIndex !== null) return;
    const cur = drills[idx];
    const correct = optIdx === cur.answerIndex;
    setPickedIndex(optIdx);

    const nextLogs = [...logs, { drill: cur, pickedIndex: optIdx, correct }];
    setLogs(nextLogs);

    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playCorrectSound(soundEnabled, Math.min(8, nextStreak));
      triggerHaptic('success');
    } else {
      setStreak(0);
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      if (onAddMistakes) {
        const snapshot = readingFragmentToPracticeQuestion(cur);
        onAddMistakes([
          {
            id: uid('mis'),
            timestamp: Date.now(),
            category: 'idioms',
            subType: 'reading_fragment',
            subTypeLabel: '片段阅读',
            prompt: `${cur.questionType}\n${cur.passage.slice(0, 88)}...`,
            materialText: cur.passage,
            userAnswer: cur.options[optIdx] ?? '',
            expectedAnswer: cur.options[cur.answerIndex] ?? '',
            formula: cur.sourceTag,
            explanation: cur.analysis,
            mastered: false,
            questionSnapshot: snapshot,
          },
        ]);
      }
    }
  };

  const handleNext = () => {
    if (!drills) return;
    if (idx + 1 >= drills.length) {
      finalizeRound(logs);
      setDone(true);
      scrollPageToTop(false);
    } else {
      setIdx((i) => i + 1);
      setPickedIndex(null);
      scrollPageToTop(false);
    }
  };

  // Setup Screen
  if (!drills) {
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={21} /> 返回言语
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>片段阅读训练</span>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>

        <div className="card card-blue" style={{ padding: 18, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
              2026 安徽回忆卷 · 片段阅读与语句表达
            </span>
            <span
              className="tabular"
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: 'var(--accent)',
                background: 'var(--surface-elevated)',
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              共 {READING_FRAGMENT_DRILLS.length} 题
            </span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            涵盖主旨意图、下文推断、语句排序、标题填入与逻辑推出；每次组卷动态打乱选项顺序，答错自动带原文材料记入错题本。
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 4 }}>
            {[5, 10, READING_FRAGMENT_DRILLS.length].map((n) => (
              <button
                key={n}
                type="button"
                className={`btn btn-pill ${n === roundCount ? 'btn-primary' : 'btn-tonal'}`}
                style={{ padding: '11px 8px', fontSize: 13 }}
                onClick={() => startBatch(n)}
              >
                {n === READING_FRAGMENT_DRILLS.length ? `全部 ${n} 题` : `刷 ${n} 题`}
              </button>
            ))}
          </div>
        </div>

        <div className="section-label">题型速览（Q56–Q70）</div>
        <div className="card" style={{ padding: '14px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {['这段文字意在说明 / 概括最恰当', '接下来作者最有可能讲述', '语句排序（段落逻辑链还原）', '最适合做这段文字标题 / 填入最恰当'].map((t) => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
              <BookOpen size={14} color="var(--accent)" style={{ flexShrink: 0 }} />
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Settlement Screen
  if (done) {
    const right = logs.filter((l) => l.correct).length;
    const acc = Math.round((right / Math.max(1, logs.length)) * 100);
    const wrongLogs = logs.filter((l) => !l.correct);
    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={() => setDrills(null)}>
            <ChevronLeft size={21} /> 返回选题
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>片段阅读结算</span>
          <div style={{ width: 54 }} />
        </div>

        <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '22px 18px', borderRadius: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
            <XiaoAnMascotFx mood={acc >= 80 ? 'celebrate' : 'encourage'} size="lg" />
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
            {pickXiaoAnSettlementLine(acc)}
          </div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 700, color: acc >= 80 ? 'var(--good)' : 'var(--accent)', margin: '8px 0 4px', lineHeight: 1.1 }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            答对 {right} / {logs.length} 题
            {wrongLogs.length > 0 ? ` · ${wrongLogs.length} 道错题已带材料记入错题本` : ' · 全对零失误！'}
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
            <button type="button" className="btn btn-pill" onClick={onBack}>
              返回言语
            </button>
            <button type="button" className="btn btn-primary btn-pill" onClick={() => startBatch(roundCount)}>
              <RotateCcw size={14} /> 再刷 {roundCount} 题
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Question Screen
  const cur = drills[idx];
  const answered = pickedIndex !== null;
  const isRight = answered && pickedIndex === cur.answerIndex;
  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={() => setDrills(null)}>
          <ChevronLeft size={21} /> 退出本轮
        </button>
        <span className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
          {idx + 1} / {drills.length}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {streak >= 2 ? (
            <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12, fontWeight: 700, color: '#D97706' }}>
              <Flame size={14} /> {streak}
            </span>
          ) : null}
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
            onClick={onToggleSound}
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
        </div>
      </div>

      <div className="tablet-game-stage" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="card" style={{ padding: '18px 16px', borderRadius: 24, maxWidth: 720, width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
              {cur.questionType}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{cur.sourceTag}</span>
          </div>

          <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text)', whiteSpace: 'pre-line' }}>
            {cur.passage}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
            {cur.options.map((opt, oIdx) => {
              const isSelected = pickedIndex === oIdx;
              const isAnswer = oIdx === cur.answerIndex;
              let bg = 'var(--surface)';
              let border = '1px solid var(--border)';
              let fg = 'var(--text)';
              if (answered) {
                if (isAnswer) {
                  bg = 'rgba(52, 199, 89, 0.14)';
                  border = '1px solid rgba(52, 199, 89, 0.5)';
                  fg = 'var(--good)';
                } else if (isSelected) {
                  bg = 'rgba(255, 59, 48, 0.12)';
                  border = '1px solid rgba(255, 59, 48, 0.45)';
                  fg = 'var(--bad)';
                }
              }
              return (
                <button
                  key={oIdx}
                  type="button"
                  disabled={answered}
                  onClick={() => handlePick(oIdx)}
                  style={{
                    border,
                    background: bg,
                    color: fg,
                    borderRadius: 14,
                    padding: '11px 13px',
                    textAlign: 'left',
                    fontSize: 13,
                    fontWeight: answered && isAnswer ? 700 : 500,
                    lineHeight: 1.5,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    cursor: answered ? 'default' : 'pointer',
                  }}
                >
                  <span style={{ fontWeight: 700, flexShrink: 0 }}>{letters[oIdx]}.</span>
                  <span style={{ flex: 1 }}>{opt}</span>
                  {answered && isAnswer ? <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} /> : null}
                  {answered && isSelected && !isAnswer ? <XCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} /> : null}
                </button>
              );
            })}
          </div>

          {answered ? (
            <div className="anim-pop" style={{ marginTop: 14, padding: '12px 14px', borderRadius: 18, background: 'var(--surface-blue)', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: isRight ? 'var(--good)' : 'var(--bad)' }}>
                {pickXiaoAnReactionLine(isRight, streak)}
                {!isRight ? ' · 已自动带材料记入错题本' : ''}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
                <strong style={{ color: 'var(--text)' }}>材料依据：</strong>
                {cur.analysis}
              </div>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ alignSelf: 'flex-end', marginTop: 4, padding: '8px 16px', fontSize: 13 }}
                onClick={handleNext}
              >
                {idx + 1 >= drills.length ? '查看结算' : '下一题'} <ArrowRight size={14} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
