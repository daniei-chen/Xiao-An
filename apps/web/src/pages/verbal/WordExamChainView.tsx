import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Flag,
  Layers,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  CustomMemoryCard,
  MistakeItem,
  PracticeRecord,
  buildWordExamChainBatches,
} from '@xingce/core';
import { SubpageNav } from '../../components/ui/SubpageNav';
import { SettlementRing } from '../../components/SettlementRing';
import { QuestionErrataModal, QuestionErrataTarget } from '../../components/QuestionErrataModal';
import { triggerHaptic } from '../../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../../utils/sound';

interface WordExamChainViewProps {
  weakWords?: string[];
  soundEnabled?: boolean;
  onBack: () => void;
  onRecord: (record: PracticeRecord) => void;
  onMistake: (mistake: MistakeItem) => void;
  onSaveCard?: (card: Omit<CustomMemoryCard, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export const WordExamChainView: React.FC<WordExamChainViewProps> = ({
  weakWords = [],
  soundEnabled = true,
  onBack,
  onRecord,
  onMistake,
  onSaveCard,
}) => {
  const batches = useMemo(
    () => buildWordExamChainBatches({ weakWords, limit: 24 }),
    [weakWords]
  );
  const [selectedWordIdx, setSelectedWordIdx] = useState(0);
  const activeBatch = batches[selectedWordIdx] ?? batches[0];
  const [cursor, setCursor] = useState(0);
  const [chosenIdx, setChosenIdx] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errataTarget, setErrataTarget] = useState<QuestionErrataTarget | null>(null);

  const drills = activeBatch?.drills ?? [];
  const current = drills[cursor];

  const selectWord = (idx: number) => {
    setSelectedWordIdx(idx);
    setCursor(0);
    setChosenIdx(null);
    setCorrectCount(0);
    setDone(false);
    setSavedNotice(null);
  };

  const handleChoose = (optIdx: number) => {
    if (!current || chosenIdx !== null) return;
    setChosenIdx(optIdx);
    const isCorrect = optIdx === current.answerIndex;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      triggerHaptic('success');
      playCorrectSound(soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(soundEnabled);
      onMistake({
        id: `word_chain_${activeBatch.word}_${current.id}_${Date.now()}`,
        timestamp: Date.now(),
        category: 'idioms',
        subType: 'word_exam_chain',
        subTypeLabel: `一词多题串刷 · ${activeBatch.word}`,
        prompt: current.sentence,
        userAnswer: current.options[optIdx] ?? '',
        expectedAnswer: current.options[current.answerIndex] ?? '',
        formula: current.keyPoint,
        explanation: current.analysis,
        mastered: false,
      });
    }
  };

  const handleNext = () => {
    if (cursor + 1 >= drills.length) {
      setDone(true);
      onRecord({
        id: `word_chain_${activeBatch.word}_${Date.now()}`,
        timestamp: Date.now(),
        category: 'idioms',
        subType: 'word_exam_chain',
        subTypeLabel: `十年一词多题 · ${activeBatch.word}`,
        correctCount,
        totalCount: drills.length,
        durationMs: Math.max(15, drills.length * 14) * 1000,
      });
      return;
    }
    setCursor((c) => c + 1);
    setChosenIdx(null);
    setSavedNotice(null);
  };

  const handleSaveMemory = () => {
    if (!current || !onSaveCard) return;
    const expected = current.options[current.answerIndex] ?? '';
    onSaveCard({
      front: `【一词多题 · ${activeBatch.word}】${current.sentence.slice(0, 72)}`,
      back: `答案：{{${expected}}}\n${current.keyPoint}`,
      tag: '十年真题一词多题',
      deck: '言语高频对比库',
      source: `word_chain:${current.id}`,
    });
    setSavedNotice('已收进个人记忆 OS');
    triggerHaptic('light');
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <SubpageNav
        backLabel="言语"
        title="十年真题 · 一词多题串刷"
        onBack={onBack}
      />

      <div className="card" style={{ padding: 14, borderRadius: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Layers size={14} color="var(--accent)" /> 选择高频实词/成语连续对比
          </span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            共 {batches.length} 组高复现词串
          </span>
        </div>
        <div className="pill-scroll" style={{ maxWidth: '100%', paddingBottom: 4 }}>
          {batches.map((b, idx) => (
            <button
              key={b.word}
              type="button"
              className={`chip ${idx === selectedWordIdx ? 'chip--active' : ''}`}
              onClick={() => selectWord(idx)}
            >
              {b.word}
              <span style={{ opacity: 0.75, marginLeft: 4 }}>({b.drills.length}题)</span>
            </button>
          ))}
        </div>
      </div>

      {activeBatch && !done && current && (
        <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="pill-tag">{activeBatch.word}</span>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                本词题库出现 {activeBatch.questionCount} 次（作对答案 {activeBatch.answerCount} 次）
                {activeBatch.corpusFrequency
                  ? ` · 十年真题考 ${activeBatch.corpusFrequency.questionCount} 次`
                  : ''}
              </span>
            </div>
            <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              第 {cursor + 1} / {drills.length} 题
            </span>
          </div>

          {(current.sourceTag || current.sourceRef?.label) && (
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              来源：{current.sourceTag || current.sourceRef?.label}
            </div>
          )}

          <div style={{ fontSize: 16, lineHeight: 1.7, fontWeight: 500 }}>
            {current.sentence}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {current.options.map((opt, idx) => {
              const revealed = chosenIdx !== null;
              const isRight = idx === current.answerIndex;
              const isPicked = idx === chosenIdx;
              const includesWord = opt.includes(activeBatch.word);
              let borderColor = 'var(--border)';
              let bg = 'var(--surface)';
              if (revealed) {
                if (isRight) {
                  borderColor = 'var(--good)';
                  bg = 'var(--good-soft)';
                } else if (isPicked) {
                  borderColor = 'var(--bad)';
                  bg = 'var(--bad-soft)';
                }
              }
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
                    border: `1.5px solid ${borderColor}`,
                    background: bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    cursor: revealed ? 'default' : 'pointer',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: includesWord ? 700 : 500 }}>
                    {String.fromCharCode(65 + idx)}. {opt}
                  </span>
                  {revealed && isRight && <CheckCircle2 size={16} color="var(--good)" />}
                  {revealed && isPicked && !isRight && <XCircle size={16} color="var(--bad)" />}
                </button>
              );
            })}
          </div>

          {chosenIdx !== null && (
            <div className="explanation-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
                核心判据：{current.keyPoint}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {current.analysis}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                {onSaveCard && (
                  <button type="button" className="btn btn-sm" onClick={handleSaveMemory}>
                    <BookmarkPlus size={14} /> {savedNotice ?? '收进记忆卡'}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() =>
                    setErrataTarget({
                      questionId: current.id,
                      moduleTitle: `一词多题 · ${activeBatch.word}`,
                      prompt: current.sentence,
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
                  {cursor + 1 >= drills.length ? '看本串战报' : '下一题'} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {done && activeBatch && (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <SettlementRing acc={drills.length > 0 ? Math.round((correctCount / drills.length) * 100) : 0} />
          <strong style={{ fontSize: 16 }}>
            「{activeBatch.word}」{drills.length} 题真题语境串刷完成
          </strong>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            答对 {correctCount} / {drills.length} 题 · 已同步对比不同考场语境边界
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="btn" onClick={() => selectWord(selectedWordIdx)}>
              <RotateCcw size={14} /> 重刷本词
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => selectWord((selectedWordIdx + 1) % batches.length)}
            >
              下一高频词 <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
