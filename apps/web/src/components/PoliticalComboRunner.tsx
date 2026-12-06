import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  MistakeItem,
  POLITICAL_COMBO_DRILLS,
  PoliticalComboQuestion,
  PracticeRecord,
  buildPoliticalComboBatch,
  politicalComboToPracticeQuestion,
  uid,
} from '@xingce/core';
import { triggerHaptic } from '../utils/nativeBridge';
import { stableOptionOrder } from '../utils/optionOrder';
import { playCorrectSound, playStageChime, playWrongSound } from '../utils/sound';

interface PoliticalComboRunnerProps {
  soundEnabled: boolean;
  onOpenCard: (cardId: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onMistake?: (item: MistakeItem) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const PoliticalComboRunner: React.FC<PoliticalComboRunnerProps> = ({
  soundEnabled,
  onOpenCard,
  onSavePracticeRecord,
  onMistake,
}) => {
  const [batchSize, setBatchSize] = useState<6 | 12>(12);
  const [roundKey, setRoundKey] = useState<number>(1);
  const [idx, setIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [streak, setStreak] = useState<number>(0);
  const [startedAt, setStartedAt] = useState<number>(() => Date.now());
  const [finished, setFinished] = useState<boolean>(false);

  const questions: PoliticalComboQuestion[] = useMemo(
    () => buildPoliticalComboBatch(batchSize),
    [batchSize, roundKey]
  );

  const current = questions[idx] ?? questions[0];

  const displayOptions = useMemo(() => {
    if (!current) return [];
    const order = stableOptionOrder(current.options.length, `${current.id}_r${roundKey}`);
    return order.map((origIdx, dispIdx) => ({
      dispIdx,
      origIdx,
      letter: OPTION_LETTERS[dispIdx] ?? 'A',
      label: current.options[origIdx],
    }));
  }, [current, roundKey]);

  const restartBatch = (size: 6 | 12) => {
    triggerHaptic('light');
    setBatchSize(size);
    setRoundKey((k) => k + 1);
    setIdx(0);
    setAnswers({});
    setStreak(0);
    setStartedAt(Date.now());
    setFinished(false);
  };

  const selectedOrigIdx = current ? answers[current.id] : undefined;
  const isAnswered = selectedOrigIdx !== undefined;
  const isCorrect = current && isAnswered ? selectedOrigIdx === current.answerIndex : false;

  const correctTotal = useMemo(
    () => questions.filter((q) => answers[q.id] === q.answerIndex).length,
    [questions, answers]
  );

  const handleSelectOption = (origIdx: number) => {
    if (!current || answers[current.id] !== undefined) return;
    const right = origIdx === current.answerIndex;
    const nextAnswers = { ...answers, [current.id]: origIdx };
    setAnswers(nextAnswers);
    const nextStreak = right ? streak + 1 : 0;
    setStreak(nextStreak);

    if (right) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      if (onMistake) {
        onMistake({
          id: uid('mis'),
          timestamp: Date.now(),
          category: 'theory',
          subType: 'theory_combo',
          subTypeLabel: '政治理论 · 组合判断',
          prompt: `${current.title}｜${current.stem}`,
          materialText: current.statements.map((s) => `${s.num} ${s.text}`).join('\n'),
          userAnswer: current.options[origIdx] ?? '',
          expectedAnswer: current.options[current.answerIndex] ?? '',
          formula: current.topicTag,
          explanation: current.analysis,
          mastered: false,
          questionSnapshot: politicalComboToPracticeQuestion(current),
        });
      }
    }
  };

  const handleNextOrFinish = () => {
    triggerHaptic('light');
    if (idx + 1 < questions.length) {
      setIdx((i) => i + 1);
      return;
    }
    if (!finished) {
      setFinished(true);
      const totalRight = questions.filter((q) => answers[q.id] === q.answerIndex).length;
      if (totalRight >= Math.ceil(questions.length * 0.7)) {
        playStageChime(soundEnabled);
      }
      onSavePracticeRecord({
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'theory',
        subType: 'theory_combo',
        subTypeLabel: '政治理论 · 组合判断',
        totalCount: questions.length,
        correctCount: totalRight,
        durationMs: Math.max(3000, Date.now() - startedAt),
        evaluationKind: 'objective',
      });
    }
  };

  if (finished) {
    const rate = Math.round((correctTotal / Math.max(1, questions.length)) * 100);
    return (
      <div className="card card-blue" style={{ padding: 20, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>政治理论 · 组合判断练习完成</div>
            <h2 style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 800 }}>
              答对 {correctTotal} / {questions.length} 题（{rate}%）
            </h2>
          </div>
          <Sparkles size={24} color="var(--accent)" />
        </div>
        <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
          错题已自动带材料快照收录至「复盘 → 错题本」，可按遗忘曲线定期重刷并点击原卡巩固限定词。
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1 }}
            onClick={() => restartBatch(batchSize)}
          >
            <RotateCcw size={14} /> 再刷一轮 ({batchSize} 题)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => restartBatch(batchSize === 12 ? 6 : 12)}
          >
            切到 {batchSize === 12 ? 6 : 12} 题模式
          </button>
        </div>
      </div>
    );
  }

  if (!current) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Top Batch & Progress Strip */}
      <div className="card" style={{ padding: '12px 14px', borderRadius: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className={`chip ${batchSize === 12 ? 'chip--active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => batchSize !== 12 && restartBatch(12)}
          >
            全套模拟 ({POLITICAL_COMBO_DRILLS.length}题)
          </button>
          <button
            type="button"
            className={`chip ${batchSize === 6 ? 'chip--active' : ''}`}
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={() => batchSize !== 6 && restartBatch(6)}
          >
            精选 6 题
          </button>
        </div>
        <div className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)' }}>
          第 {idx + 1} / {questions.length} 题 · 已对 {correctTotal}
        </div>
      </div>

      {/* Question Card */}
      <div className="card" style={{ padding: '16px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--accent)',
              background: 'var(--accent-soft)',
              padding: '3px 10px',
              borderRadius: 999,
            }}
          >
            {current.topicTag}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: current.mode === 'incorrect' ? 'var(--bad)' : 'var(--good)',
              background: current.mode === 'incorrect' ? 'rgba(255,59,48,0.1)' : 'rgba(52,199,89,0.12)',
              padding: '3px 10px',
              borderRadius: 999,
            }}
          >
            {current.mode === 'incorrect' ? '审题：选出错误项' : '审题：选出正确项'}
          </span>
        </div>

        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
            {current.title}
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.4, color: 'var(--text)' }}>
            {current.stem}
          </div>
        </div>

        {/* 4 Numbered Statements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {current.statements.map((st) => {
            const borderCol = !isAnswered
              ? 'var(--border)'
              : st.isCorrect
              ? 'var(--good)'
              : 'var(--bad)';
            const bgCol = !isAnswered
              ? 'var(--surface)'
              : st.isCorrect
              ? 'rgba(52,199,89,0.08)'
              : 'rgba(255,59,48,0.08)';
            return (
              <div
                key={st.num}
                style={{
                  border: '1px solid',
                  borderColor: borderCol,
                  background: bgCol,
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 14, lineHeight: 1.5, color: 'var(--text)' }}>
                  <span style={{ fontWeight: 800, color: 'var(--accent)', flexShrink: 0 }}>{st.num}</span>
                  <span style={{ flex: 1 }}>{st.text}</span>
                </div>
                {isAnswered ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, paddingTop: 4, borderTop: '0.5px solid var(--border)' }}>
                    <span
                      style={{
                        fontSize: 12,
                        lineHeight: 1.4,
                        color: st.isCorrect ? 'var(--good)' : 'var(--bad)',
                        fontWeight: 600,
                      }}
                    >
                      {st.isCorrect ? '✓ 表述正确：' : '✗ 设坑点：'}
                      {st.reason}
                    </span>
                    <button
                      type="button"
                      className="chip"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      onClick={() => onOpenCard(st.cardId)}
                    >
                      <BookOpen size={11} /> 查看原文卡
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Options Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {displayOptions.map((opt) => {
            const picked = selectedOrigIdx === opt.origIdx;
            const actualRight = opt.origIdx === current.answerIndex;
            let border = 'var(--border)';
            let bg = 'var(--surface-elevated)';
            let fg = 'var(--text)';
            if (isAnswered) {
              if (actualRight) {
                border = 'var(--good)';
                bg = 'rgba(52,199,89,0.14)';
                fg = 'var(--good)';
              } else if (picked) {
                border = 'var(--bad)';
                bg = 'rgba(255,59,48,0.12)';
                fg = 'var(--bad)';
              }
            }
            return (
              <button
                key={opt.letter}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(opt.origIdx)}
                style={{
                  border: '1.5px solid',
                  borderColor: border,
                  background: bg,
                  color: fg,
                  borderRadius: 14,
                  padding: '11px 12px',
                  fontSize: 14,
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: isAnswered ? 'default' : 'pointer',
                }}
              >
                <span>{opt.letter}. {opt.label}</span>
                {isAnswered && actualRight ? <CheckCircle2 size={16} /> : null}
                {isAnswered && picked && !actualRight ? <XCircle size={16} /> : null}
              </button>
            );
          })}
        </div>

        {/* Resolution & Next CTA */}
        {isAnswered ? (
          <div
            style={{
              background: isCorrect ? 'rgba(52,199,89,0.09)' : 'rgba(255,59,48,0.08)',
              border: '1px solid',
              borderColor: isCorrect ? 'var(--good)' : 'var(--bad)',
              borderRadius: 14,
              padding: '12px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 13, fontWeight: 700, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? '判断准确！' : `正确答案：${current.options[current.answerIndex]}（已自动存入错题本）`}
            </div>
            <div style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)' }}>
              {current.analysis}
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleNextOrFinish}
              style={{ width: '100%' }}
            >
              <span>{idx + 1 < questions.length ? '下一题' : '完成并记录成绩'}</span>
              <ChevronRight size={15} />
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};
