import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Flame,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  IDIOM_CONTEXT_DRILLS,
  IdiomContextDrill,
  IdiomContextTag,
  IdiomEntry,
  MistakeItem,
  PracticeRecord,
  buildIdiomContextBatch,
  getSimilarWordsForDrill,
  idiomDrillToPracticeQuestion,
  lookupWordClarity,
  uid,
} from '@xingce/core';
import { XiaoAnMascotFx, pickXiaoAnReactionLine, pickXiaoAnSettlementLine } from './XiaoAnMascotFx';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { playCorrectSound, playRecordBreakSound, playStageChime, playWrongSound } from '../utils/sound';

const VerbalFrequencyEvidence = lazy(() => import('./VerbalFrequencyEvidence').then((module) => ({ default: module.VerbalFrequencyEvidence })));

interface IdiomContextRunnerProps {
  soundEnabled: boolean;
  customIdioms?: IdiomEntry[];
  initialCount?: number;
  initialTag?: 'all' | IdiomContextTag;
  onToggleSound: () => void;
  onQuickAddWord?: (word: string, exampleSentence?: string) => void;
  onSavePracticeRecord: (record: PracticeRecord) => void;
  onAddMistakes?: (mistakes: MistakeItem[]) => void;
  onBack: () => void;
}

interface ContextAnswerLog {
  drill: IdiomContextDrill;
  pickedIndex: number;
  correct: boolean;
}

const ANHUI_REAL_COUNT = IDIOM_CONTEXT_DRILLS.filter((d) => d.tag === '安徽真题').length;
const HIGH_FREQUENCY_COUNT = IDIOM_CONTEXT_DRILLS.filter((d) => d.tag === '高频词辨析').length;

const TAG_OPTIONS: { id: 'all' | IdiomContextTag; label: string }[] = [
  { id: 'all', label: `全部 (${IDIOM_CONTEXT_DRILLS.length})` },
  { id: '首批精编', label: `首批精编 (${IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === '首批精编').length})` },
  { id: '安徽真题', label: `安徽真题 (${ANHUI_REAL_COUNT})` },
  { id: '双空综合', label: '双空综合' },
  { id: '语境逻辑', label: '语境逻辑' },
  { id: '对象与搭配', label: '对象与搭配' },
  { id: '感情色彩', label: '感情色彩' },
  { id: '高频词辨析', label: `高频词辨析 (${HIGH_FREQUENCY_COUNT})` },
  { id: '十年高频专项', label: `十年高频专项 (${IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === '十年高频专项').length})` },
];

function renderSentenceWithBlanks(sentence: string, filledText?: string, isCorrect?: boolean) {
  const parts = sentence.split('______');
  if (parts.length <= 1) return sentence;
  const filledTokens = filledText ? filledText.trim().split(/\s+/) : [];
  return parts.map((part, idx) => (
    <React.Fragment key={idx}>
      {part}
      {idx < parts.length - 1 ? (
        <span
          style={{
            display: 'inline-block',
            minWidth: 68,
            padding: '0 8px',
            margin: '0 3px',
            borderBottom: `2px solid ${
              filledText
                ? isCorrect
                  ? 'var(--good)'
                  : 'var(--accent)'
                : 'var(--accent)'
            }`,
            color: filledText
              ? isCorrect
                ? 'var(--good)'
                : 'var(--accent)'
              : 'var(--accent)',
            fontWeight: 800,
            textAlign: 'center',
          }}
        >
          {filledTokens[idx] ?? filledTokens[0] ?? '　　'}
        </span>
      ) : null}
    </React.Fragment>
  ));
}

export const IdiomContextRunner: React.FC<IdiomContextRunnerProps> = ({
  soundEnabled,
  customIdioms = [],
  initialCount = 10,
  initialTag = 'all',
  onToggleSound,
  onQuickAddWord,
  onSavePracticeRecord,
  onAddMistakes,
  onBack,
}) => {
  const [tag, setTag] = useState<'all' | IdiomContextTag>(initialTag);
  const [count, setCount] = useState<number>(initialCount);
  const [drills, setDrills] = useState<IdiomContextDrill[]>(() =>
    buildIdiomContextBatch(initialTag, initialCount)
  );
  const [cursor, setCursor] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [logs, setLogs] = useState<ContextAnswerLog[]>([]);
  const [finished, setFinished] = useState(false);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    return registerBackHandler(() => {
      onBack();
      return true;
    });
  }, [onBack]);

  const startBatch = (nextTag: 'all' | IdiomContextTag = tag, nextCount: number = count, customList?: IdiomContextDrill[]) => {
    triggerHaptic('light');
    const nextDrills = customList ?? buildIdiomContextBatch(nextTag, nextCount);
    setTag(nextTag);
    setCount(nextCount);
    setDrills(nextDrills);
    setCursor(0);
    setPickedIndex(null);
    setStreak(0);
    setBestStreak(0);
    setLogs([]);
    setFinished(false);
    startedAtRef.current = Date.now();
    scrollPageToTop(false);
  };

  const current = drills[cursor] ?? null;

  const similarBundle = useMemo(
    () => (current ? getSimilarWordsForDrill(current, customIdioms) : { comparisons: [], addableWords: [] }),
    [current, customIdioms]
  );

  const handlePick = (optIdx: number) => {
    if (!current || pickedIndex !== null) return;
    setPickedIndex(optIdx);
    const isRight = optIdx === current.answerIndex;
    const nextStreak = isRight ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak((b) => Math.max(b, nextStreak));
    setLogs((prev) => [...prev, { drill: current, pickedIndex: optIdx, correct: isRight }]);

    if (isRight) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
    }
  };

  const handleNext = () => {
    if (cursor + 1 >= drills.length) {
      const rightCount = logs.filter((l) => l.correct).length;
      const total = Math.max(1, logs.length);
      onSavePracticeRecord({
        id: uid('rec'),
        timestamp: Date.now(),
        category: 'idioms',
        subType: 'idiom_context',
        subTypeLabel: tag === 'all' ? '逻辑填空 · 综合语境' : `逻辑填空 · ${tag}`,
        totalCount: total,
        correctCount: rightCount,
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
        evaluationKind: 'objective',
      });
      const wrongLogs = logs.filter((l) => !l.correct);
      if (wrongLogs.length > 0 && onAddMistakes) {
        onAddMistakes(
          wrongLogs.map((w) => {
            const questionSnapshot = idiomDrillToPracticeQuestion(w.drill);
            return {
              id: uid('mis'),
              timestamp: Date.now(),
              category: 'idioms',
              subType: 'idiom_context',
              subTypeLabel: `逻辑填空·${w.drill.tag}`,
              prompt: w.drill.sentence,
              userAnswer: w.drill.options[w.pickedIndex] ?? '未选',
              expectedAnswer: w.drill.options[w.drill.answerIndex],
              formula: w.drill.keyPoint,
              explanation: questionSnapshot.explanation,
              mastered: false,
              // 必须带 snapshot：错题本「重练」只收带 questionSnapshot 的错题，
              // 缺了它逻辑填空错题永远进不了重练队列（用户答错却无法重练）。
              questionSnapshot,
            };
          })
        );
      }
      if (rightCount / total >= 0.85) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
      setFinished(true);
      scrollPageToTop(false);
      return;
    }
    setCursor((c) => c + 1);
    setPickedIndex(null);
  };

  if (finished) {
    const rightCount = logs.filter((l) => l.correct).length;
    const wrongDrills = logs.filter((l) => !l.correct).map((l) => l.drill);
    const acc = Math.round((rightCount / Math.max(1, logs.length)) * 100);

    return (
      <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
        <div className="ios-nav-bar">
          <button type="button" className="ios-back-btn" onClick={onBack}>
            <ChevronLeft size={21} /> 返回成语库
          </button>
          <span style={{ fontWeight: 700, fontSize: 16 }}>逻辑填空 · 本轮结算</span>
          <button type="button" className="btn btn-icon" style={{ width: 34, height: 34 }} onClick={() => startBatch()}>
            <RotateCcw size={15} />
          </button>
        </div>

        <div className="card card-blue anim-pop" style={{ textAlign: 'center', padding: '22px 18px', borderRadius: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <XiaoAnMascotFx mood={acc >= 80 ? 'celebrate' : 'encourage'} size="lg" />
          </div>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', marginBottom: 4 }}>
            {pickXiaoAnSettlementLine(acc)}
          </div>
          <div
            className="tabular"
            style={{
              fontSize: 42,
              fontWeight: 800,
              letterSpacing: '-0.04em',
              color: acc >= 80 ? 'var(--good)' : acc >= 60 ? 'var(--accent)' : 'var(--bad)',
              lineHeight: 1.1,
            }}
          >
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 6 }}>
            答对 {rightCount}/{logs.length} 题 · 最高连对 🔥{bestStreak}
          </div>

          <div style={{ display: 'flex', gap: 9, justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-pill" onClick={onBack}>
              返回词库
            </button>
            {wrongDrills.length > 0 ? (
              <button
                type="button"
                className="btn btn-pill"
                style={{ background: 'rgba(255,59,48,0.12)', color: 'var(--bad)', border: 'none', boxShadow: 'none' }}
                onClick={() => startBatch(tag, wrongDrills.length, wrongDrills)}
              >
                重刷 {wrongDrills.length} 道错题
              </button>
            ) : null}
            <button type="button" className="btn btn-primary btn-pill" onClick={() => startBatch()}>
              <RotateCcw size={14.5} /> 再刷一组
            </button>
          </div>
        </div>

        <div className="section-label">本轮陷阱复盘</div>
        <div className="tablet-2col" style={{ gap: 9 }}>
          {logs.map((item, idx) => (
            <div key={`${item.drill.id}-${idx}`} className="card" style={{ padding: '13px 15px', borderRadius: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '2px 8px', borderRadius: 999 }}>
                  #{idx + 1} · {item.drill.tag}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: item.correct ? 'var(--good)' : 'var(--bad)' }}>
                  {item.correct ? '✓ 精准拿捏' : `× 选了 ${item.drill.options[item.pickedIndex]}`}
                </span>
              </div>
              <div style={{ fontSize: 13.5, lineHeight: 1.7, color: 'var(--text)' }}>
                {renderSentenceWithBlanks(item.drill.sentence, item.drill.options[item.drill.answerIndex], true)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 7, lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--accent)' }}>考点：</strong>
                {item.drill.analysis}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!current) return null;
  const answered = pickedIndex !== null;
  const isRightPick = answered && pickedIndex === current.answerIndex;

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 11 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={21} /> 返回
        </button>
        <span style={{ fontWeight: 700, fontSize: 16 }}>逻辑填空 · 综合训练</span>
        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
          onClick={onToggleSound}
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      </div>

      {/* Category & Round Size Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div className="pill-scroll" style={{ padding: 0, flex: 1 }}>
          {TAG_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip ${tag === t.id ? 'active' : ''}`}
              style={{ padding: '4.5px 10px', fontSize: 11.5 }}
              onClick={() => startBatch(t.id, count)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="tabular" style={{ display: 'flex', gap: 5 }}>
          {[10, 15, 20].map((n) => (
            <button
              key={n}
              type="button"
              className={`chip ${count === n ? 'active' : ''}`}
              style={{ padding: '4px 8px', fontSize: 11.5 }}
              onClick={() => startBatch(tag, n)}
            >
              {n}题
            </button>
          ))}
        </div>
      </div>

      {/* Progress & Streak */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
              {cursor + 1} / {drills.length}
            </span>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: current.difficulty === '高频陷阱' ? '#D97706' : 'var(--text-secondary)', background: current.difficulty === '高频陷阱' ? 'rgba(255,159,10,0.14)' : 'var(--surface-alt)', padding: '3px 9px', borderRadius: 999 }}>
              {current.tag} · {current.difficulty}
            </span>
            {current.sourceTag ? (
              <span style={{ fontSize: 11, fontWeight: 700, color: '#0284C7', background: 'rgba(14, 165, 233, 0.13)', padding: '3px 9px', borderRadius: 999 }}>
                {current.sourceTag}
              </span>
            ) : null}
          </div>
          {streak >= 2 ? (
            <span key={streak} className="anim-pop" style={{ fontSize: 12, fontWeight: 800, color: '#EA580C', background: 'rgba(251,146,60,0.16)', padding: '3px 9px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Flame size={13} /> 连对 ×{streak}
            </span>
          ) : null}
        </div>
        <div style={{ height: 4, borderRadius: 99, background: 'var(--surface-alt)', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${((cursor + 1) / Math.max(1, drills.length)) * 100}%`, background: 'var(--accent)', borderRadius: 99, transition: 'width 0.25s ease' }} />
        </div>
      </div>

      {/* Question Card + Options */}
      <div className="tablet-split" style={{ alignItems: 'start' }}>
        <div className="card" style={{ padding: '20px 18px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Sparkles size={13.5} color="var(--accent)" /> 填入画横线部分最恰当的一项是：
          </div>
          <div
            style={{
              fontSize: 16.5,
              fontWeight: 600,
              lineHeight: 1.8,
              color: 'var(--text)',
              background: 'var(--surface-elevated)',
              padding: '16px 15px',
              borderRadius: 18,
              boxShadow: 'var(--shadow-elevated)',
              // 限制栏宽：与讲义正文同一个 720px 上限。1380px 宽屏下不限会变成一行 70+ 字，
              // 中文阅读的舒适行长约 40 字（见 theme.css .mark-lecture-body）。
              maxWidth: 720,
              margin: '0 auto',
            }}
          >
            {renderSentenceWithBlanks(
              current.sentence,
              answered ? current.options[current.answerIndex] : undefined,
              isRightPick
            )}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            提示：先找语境照应词、感情色彩与适用对象，再排除陷阱选项。
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {current.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isPicked = pickedIndex === idx;
              const isRight = idx === current.answerIndex;
              const showGreen = answered && isRight;
              const showRed = answered && isPicked && !isRight;
              return (
                <button
                  key={`${current.id}-${idx}`}
                  type="button"
                  disabled={answered}
                  onClick={() => handlePick(idx)}
                  className={`btn tile-pressable ${showRed ? 'anim-shake' : ''}`}
                  style={{
                    opacity: 1,
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    padding: '14px 14px',
                    borderRadius: 18,
                    gap: 8,
                    border: showGreen
                      ? '2px solid var(--good)'
                      : showRed
                        ? '2px solid var(--bad)'
                        : '1px solid var(--border)',
                    background: showGreen
                      ? 'rgba(52, 199, 89, 0.13)'
                      : showRed
                        ? 'rgba(255, 59, 48, 0.11)'
                        : 'var(--surface-elevated)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: 999,
                          background: showGreen ? 'var(--good)' : showRed ? 'var(--bad)' : 'var(--accent-soft)',
                          color: showGreen || showRed ? '#ffffff' : 'var(--accent)',
                          fontSize: 12,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {letter}
                      </span>
                      <span
                        style={{
                          fontSize: 16,
                          fontWeight: 800,
                          color: showGreen ? 'var(--good)' : showRed ? 'var(--bad)' : 'var(--text)',
                        }}
                      >
                        {opt}
                      </span>
                    </div>
                    {showGreen ? <CheckCircle2 size={16} color="var(--good)" /> : null}
                    {showRed ? <XCircle size={16} color="var(--bad)" /> : null}
                  </div>
                  {answered ? (() => {
                    const tokens = opt
                      .split(/[\s、/／]+/)
                      .map((s) => s.trim())
                      .filter((s) => s.length >= 2);
                    const infos = tokens
                      .map((t) => lookupWordClarity(t, customIdioms))
                      .filter((x): x is NonNullable<typeof x> => Boolean(x));
                    if (infos.length === 0) return null;
                    return (
                      <div
                        style={{
                          borderTop: '1px solid var(--border)',
                          paddingTop: 6,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        {infos.map((info) => (
                          <div key={info.word} style={{ fontSize: 11, lineHeight: 1.4, color: 'var(--text-secondary)' }}>
                            <strong style={{ color: 'var(--text)' }}>{info.word}</strong>
                            {info.tone ? (
                              <span
                                style={{
                                  marginLeft: 4,
                                  marginRight: 4,
                                  padding: '1px 5px',
                                  borderRadius: 999,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  background:
                                    info.tone === '褒义'
                                      ? 'rgba(52,199,89,0.14)'
                                      : info.tone === '贬义'
                                        ? 'rgba(255,59,48,0.14)'
                                        : 'var(--surface-alt)',
                                  color:
                                    info.tone === '褒义'
                                      ? 'var(--good)'
                                      : info.tone === '贬义'
                                        ? 'var(--bad)'
                                        : 'var(--text-muted)',
                                }}
                              >
                                {info.tone}
                              </span>
                            ) : (
                              '：'
                            )}
                            <span>{info.explanation}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })() : null}
                  {answered && current.optionAudit?.[idx] ? (
                    <div
                      style={{
                        borderTop: '1px dashed var(--border)',
                        paddingTop: 6,
                        color: 'var(--text-secondary)',
                        fontSize: 11,
                        lineHeight: 1.4,
                      }}
                    >
                      <strong style={{ color: 'var(--accent)' }}>判据：</strong>
                      {current.optionAudit[idx]}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>

          {answered ? (
            <div className="card anim-pop" style={{ padding: '14px 16px', borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <XiaoAnMascotFx
                  mood={isRightPick ? (streak >= 3 ? 'streak' : 'happy') : 'oops'}
                  size="md"
                  badge={isRightPick ? (streak >= 3 ? `×${streak}` : '✓') : '×'}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: isRightPick ? 'var(--good)' : 'var(--bad)' }}>
                    {isRightPick ? '✓ 语境判断精准！' : `× 正解：${current.options[current.answerIndex]}`}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {pickXiaoAnReactionLine(isRightPick, streak)}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '7px 11px', borderRadius: 14 }}>
                🎯 考点拆解：{current.keyPoint}
              </div>

              {!current.optionAudit ? <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                {current.analysis}
              </div> : null}
              {current.contextClues ? <div style={{ display: 'grid', gap: 4, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                <strong style={{ color: 'var(--text)' }}>语境线索</strong>
                {current.contextClues.map((clue) => <div key={clue}>{clue}</div>)}
              </div> : null}
              {current.sourceRef ? (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {current.sourceRef.label}{current.sourceRef.pages ? ` · ${current.sourceRef.pages}` : ''}
                  {current.sourceRef.note ? ` · ${current.sourceRef.note}` : ''}
                </div>
              ) : null}
              {current.review ? <details style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                <summary style={{ cursor: 'pointer' }}>查看复核记录</summary>
                <p>复核日期 {current.review.checkedAt} · {current.review.revision}</p>
                {current.review.note ? <p>{current.review.note}</p> : null}
              </details> : null}
              {current.evidenceWords ? <Suspense fallback={<div style={{ fontSize: 12 }}>正在打开选词依据…</div>}>
                <VerbalFrequencyEvidence words={current.evidenceWords} />
              </Suspense> : null}

              {/* Post-answer Similar & Confusable Words Contrast Card */}
              {similarBundle.comparisons.length > 0 ? (
                <div
                  style={{
                    background: 'var(--surface)',
                    borderRadius: 18,
                    padding: '11px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                    border: '0.5px solid var(--border)',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <BookOpen size={13.5} /> 近似易混词辨析
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {similarBundle.comparisons.map((sim, sIdx) => (
                      <div
                        key={`${sim.word}-${sIdx}`}
                        style={{
                          fontSize: 12.5,
                          lineHeight: 1.5,
                          background: 'var(--surface-elevated)',
                          borderRadius: 14,
                          padding: '7px 10px',
                          boxShadow: 'var(--shadow-elevated)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <strong style={{ color: 'var(--text)', fontSize: 13 }}>{sim.word}</strong>
                          {sim.groupTitle ? (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                color: 'var(--accent)',
                                background: 'var(--accent-soft)',
                                padding: '1px 7px',
                                borderRadius: 999,
                              }}
                            >
                              {sim.groupTitle}
                            </span>
                          ) : null}
                        </div>
                        {sim.meaning ? (
                          <div style={{ color: 'var(--text-secondary)', marginTop: 2.5, fontSize: 12 }}>
                            {sim.meaning}
                          </div>
                        ) : null}
                        {sim.diff && similarBundle.comparisons.findIndex((item) => item.diff === sim.diff) === sIdx ? (
                          <div style={{ color: 'var(--accent)', marginTop: 2, fontSize: 11.5, fontWeight: 600 }}>
                            辨析：{sim.diff}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* 1-Tap Add Uncollected 4-Char Idioms to Personal Library (Strict Non-Duplicate) */}
              {onQuickAddWord && similarBundle.addableWords.length > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                    词库未收录新词：
                  </span>
                  {similarBundle.addableWords.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className="chip"
                      style={{
                        padding: '4px 10px',
                        fontSize: 11.5,
                        color: 'var(--accent)',
                        background: 'var(--accent-soft)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                      }}
                      onClick={() => onQuickAddWord(w, current.sentence)}
                    >
                      <Plus size={12} /> 补录「{w}」
                    </button>
                  ))}
                </div>
              ) : null}

              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ width: '100%', padding: '12px', marginTop: 2 }}
                onClick={handleNext}
              >
                {cursor + 1 >= drills.length ? '查看本轮战报' : '下一题'} <ArrowRight size={15} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
