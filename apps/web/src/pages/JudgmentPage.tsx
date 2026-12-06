import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Compass,
  PenTool,
  RotateCcw,
  Shapes,
  Sparkles,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  ANALOGY_DRILLS,
  ANALOGY_TOPICS,
  AnalogyTopic,
  DEFINITION_DRILLS,
  GRAPHIC_RULE_LABELS,
  GraphicReasoningQuestion,
  GraphicRuleKind,
  LOGIC_SUBTOPICS,
  LogicSubTopic,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  UserPreferences,
  buildAnalogyBatch,
  buildDefinitionBatch,
  evaluatePace,
  generateGraphicReasoningBatch,
  generateLogicReasoningBatch,
  gradeAnswer,
  uid,
} from '@xingce/core';
import { GraphicReasoningSvg } from '../components/GraphicReasoningSvg';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

type JudgmentMode = 'hub' | 'graphic' | 'logic' | 'analogy' | 'definition';

interface JudgmentPageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialMode?: JudgmentMode;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onBack: () => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const JudgmentPage: React.FC<JudgmentPageProps> = ({
  preferences,
  records,
  initialMode = 'hub',
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onBack,
}) => {
  const [mode, setMode] = useState<JudgmentMode>(initialMode);
  const [graphicRule, setGraphicRule] = useState<GraphicRuleKind | 'all'>('all');
  const [logicTopic, setLogicTopic] = useState<LogicSubTopic | 'all'>('all');
  const [analogyTopic, setAnalogyTopic] = useState<AnalogyTopic | 'all'>('all');
  const [batchSize, setBatchSize] = useState<number>(10);

  // Active graphic runner state
  const [graphicQuestions, setGraphicQuestions] = useState<GraphicReasoningQuestion[] | null>(null);
  const [choiceQuestions, setChoiceQuestions] = useState<PracticeQuestion[] | null>(null);
  const [activeSubTitle, setActiveSubTitle] = useState('判断推理');
  const [activeSubTypeKey, setActiveSubTypeKey] = useState('graphic_reasoning');

  const [index, setIndex] = useState(0);
  const [selectedGraphicIdx, setSelectedGraphicIdx] = useState<number | null>(null);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionMistakes, setSessionMistakes] = useState<MistakeItem[]>([]);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const judgmentStats = useMemo(() => {
    const mine = records.filter((r) => r.category === 'judgment');
    const total = mine.reduce((s, r) => s + r.totalCount, 0);
    const correct = mine.reduce((s, r) => s + r.correctCount, 0);
    return {
      rounds: mine.length,
      total,
      acc: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  }, [records]);

  const inSession = graphicQuestions !== null || choiceQuestions !== null;

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || inSession) {
        setGraphicQuestions(null);
        setChoiceQuestions(null);
        setFinishedRecord(null);
        setMode('hub');
        return true;
      }
      if (mode !== 'hub') {
        setMode('hub');
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, inSession, mode, onBack]);

  const resetRunnerState = () => {
    setIndex(0);
    setSelectedGraphicIdx(null);
    setSelectedChoiceId(null);
    setCorrectCount(0);
    setSessionMistakes([]);
    setFinishedRecord(null);
    sessionStartRef.current = Date.now();
  };

  const startGraphicSession = (rule = graphicRule, count = batchSize) => {
    triggerHaptic('light');
    resetRunnerState();
    setChoiceQuestions(null);
    setGraphicQuestions(generateGraphicReasoningBatch(count, rule));
    setActiveSubTitle(rule === 'all' ? '图形推理·综合' : `图形推理·${GRAPHIC_RULE_LABELS[rule]}`);
    setActiveSubTypeKey('graphic_reasoning');
  };

  const startChoiceSession = (kind: 'logic' | 'analogy' | 'definition', count = batchSize) => {
    triggerHaptic('light');
    resetRunnerState();
    setGraphicQuestions(null);
    if (kind === 'logic') {
      const qs = generateLogicReasoningBatch(count, logicTopic);
      const topicLabel =
        logicTopic === 'all'
          ? '综合'
          : LOGIC_SUBTOPICS.find((t) => t.id === logicTopic)?.label ?? '专项';
      setChoiceQuestions(qs);
      setActiveSubTitle(`逻辑判断·${topicLabel}`);
      setActiveSubTypeKey(`logic_${logicTopic}`);
    } else if (kind === 'analogy') {
      const qs = buildAnalogyBatch(count, analogyTopic);
      setChoiceQuestions(qs);
      setActiveSubTitle(analogyTopic === 'all' ? '类比推理·综合' : `类比推理·${analogyTopic}`);
      setActiveSubTypeKey(`analogy_${analogyTopic}`);
    } else {
      const qs = buildDefinitionBatch(count);
      setChoiceQuestions(qs);
      setActiveSubTitle('定义判断·要素拆解');
      setActiveSubTypeKey('definition_judgment');
    }
  };

  const finishSession = (totalCount: number, finalCorrect: number, mistakes: MistakeItem[]) => {
    const durationMs = Math.max(1000, Date.now() - sessionStartRef.current);
    const paceGrade = evaluatePace(durationMs, totalCount);
    const rec: PracticeRecord = {
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'judgment',
      subType: activeSubTypeKey,
      subTypeLabel: activeSubTitle,
      totalCount,
      correctCount: finalCorrect,
      durationMs,
      paceGrade,
      evaluationKind: 'objective',
    };
    setFinishedRecord(rec);
    onCompleteSession(rec, mistakes);
  };

  // ==================== Settlement Screen ====================
  if (finishedRecord) {
    const acc = Math.round((finishedRecord.correctCount / Math.max(1, finishedRecord.totalCount)) * 100);
    const sec = Math.round(finishedRecord.durationMs / 1000);
    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              setGraphicQuestions(null);
              setChoiceQuestions(null);
              setFinishedRecord(null);
              setMode('hub');
            }}
          >
            <ChevronLeft size={20} /> 返回判断
          </button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>本轮小结</span>
          <span style={{ width: 64 }} />
        </div>

        <div className="card card-blue" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700 }}>
            {finishedRecord.subTypeLabel}
          </div>
          <div className="tabular" style={{ fontSize: 42, fontWeight: 800, marginTop: 6, color: 'var(--text)' }}>
            {acc}%
          </div>
          <div className="tabular" style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
            答对 {finishedRecord.correctCount} / {finishedRecord.totalCount} 题 · 用时 {sec}s
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                if (graphicQuestions) {
                  startGraphicSession();
                } else if (activeSubTypeKey.startsWith('logic_')) {
                  startChoiceSession('logic');
                } else if (activeSubTypeKey.startsWith('analogy_')) {
                  startChoiceSession('analogy');
                } else {
                  startChoiceSession('definition');
                }
              }}
            >
              <RotateCcw size={15} /> 再刷一组
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                setGraphicQuestions(null);
                setChoiceQuestions(null);
                setFinishedRecord(null);
                setMode('hub');
              }}
            >
              切换专项
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ==================== Graphic Reasoning Runner ====================
  if (graphicQuestions && graphicQuestions.length > 0) {
    const q = graphicQuestions[index];
    const answered = selectedGraphicIdx !== null;
    const isCorrect = answered && selectedGraphicIdx === q.answerIndex;

    const handleSelectGraphic = (optIdx: number) => {
      if (answered) return;
      setSelectedGraphicIdx(optIdx);
      const ok = optIdx === q.answerIndex;
      if (ok) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        const mistake: MistakeItem = {
          id: uid('mis'),
          timestamp: Date.now(),
          category: 'judgment',
          subType: `graphic_${q.ruleKind}`,
          subTypeLabel: `图形推理·${q.ruleLabel}`,
          prompt: `${q.prompt}（规律：${q.formula}）`,
          userAnswer: OPTION_LETTERS[optIdx],
          expectedAnswer: `${OPTION_LETTERS[q.answerIndex]}（${q.formula}）`,
          formula: q.formula,
          explanation: q.explanation,
          mastered: false,
        };
        setSessionMistakes((prev) => [...prev, mistake]);
        onMistake?.(mistake);
      }
    };

    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              setGraphicQuestions(null);
              setMode('hub');
            }}
          >
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            {activeSubTitle} · {index + 1}/{graphicQuestions.length}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
              aria-label="音效开关"
            >
              {preferences.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿纸">
              <PenTool size={14} />
            </button>
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
              {q.ruleLabel}
            </span>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              已对 {correctCount} 题
            </span>
          </div>

          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5, marginBottom: 12 }}>
            {q.prompt}
          </div>

          {q.layout === 'two_groups' && q.groupA && q.groupB ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>第一组（找规律）</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {q.groupA.map((desc, idx) => (
                  <GraphicReasoningSvg key={idx} descriptor={desc} size={74} />
                ))}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>第二组（推问号）</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {q.groupB.map((desc, idx) => (
                  <GraphicReasoningSvg key={idx} descriptor={desc} size={74} />
                ))}
                <div
                  style={{
                    width: 74,
                    height: 74,
                    borderRadius: 14,
                    border: '2px dashed var(--accent)',
                    background: 'var(--accent-soft)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 24,
                    fontWeight: 800,
                    color: 'var(--accent)',
                  }}
                >
                  ?
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
              {q.panels.map((desc, idx) => (
                <GraphicReasoningSvg key={idx} descriptor={desc} size={64} />
              ))}
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 14,
                  border: '2px dashed var(--accent)',
                  background: 'var(--accent-soft)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                  fontWeight: 800,
                  color: 'var(--accent)',
                }}
              >
                ?
              </div>
            </div>
          )}

          {/* 2x2 Option Panels */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
            {q.options.map((optDesc, optIdx) => {
              const isPicked = selectedGraphicIdx === optIdx;
              const isAns = optIdx === q.answerIndex;
              let border = '1px solid var(--border-strong)';
              let bg = 'var(--surface)';
              if (answered) {
                if (isAns) {
                  border = '2px solid var(--good)';
                  bg = 'rgba(52, 199, 89, 0.12)';
                } else if (isPicked) {
                  border = '2px solid var(--bad)';
                  bg = 'rgba(255, 59, 48, 0.10)';
                }
              }
              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={answered}
                  onClick={() => handleSelectGraphic(optIdx)}
                  style={{
                    border,
                    background: bg,
                    borderRadius: 14,
                    padding: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    cursor: answered ? 'default' : 'pointer',
                  }}
                >
                  <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>
                    {OPTION_LETTERS[optIdx]}
                  </span>
                  <GraphicReasoningSvg descriptor={optDesc} size={74} />
                </button>
              );
            })}
          </div>
        </div>

        {answered && (
          <div className="card" style={{ padding: 14, borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{isCorrect ? '判断准确' : `正确答案：${OPTION_LETTERS[q.answerIndex]}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
              {q.formula}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
              {q.explanation}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
              onClick={() => {
                if (index + 1 >= graphicQuestions.length) {
                  finishSession(graphicQuestions.length, correctCount, sessionMistakes);
                } else {
                  setIndex((i) => i + 1);
                  setSelectedGraphicIdx(null);
                }
              }}
            >
              {index + 1 >= graphicQuestions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== Choice Runner (Logic / Analogy / Definition) ====================
  if (choiceQuestions && choiceQuestions.length > 0) {
    const q = choiceQuestions[index];
    const answered = selectedChoiceId !== null;
    const isCorrect = answered && gradeAnswer(q, selectedChoiceId).correct;

    const handlePickChoice = (optId: string) => {
      if (answered) return;
      setSelectedChoiceId(optId);
      const res = gradeAnswer(q, optId);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
        const mistake: MistakeItem = {
          id: uid('mis'),
          timestamp: Date.now(),
          category: 'judgment',
          subType: q.subType,
          subTypeLabel: q.subTypeLabel,
          prompt: q.prompt,
          materialText: q.materialText,
          userAnswer: res.userAnswer,
          expectedAnswer: res.expectedDisplay,
          formula: q.formula,
          explanation: q.explanation,
          mastered: false,
          questionSnapshot: q,
        };
        setSessionMistakes((prev) => [...prev, mistake]);
        onMistake?.(mistake);
      }
    };

    return (
      <div className="app-shell app-shell--no-tab">
        <div className="ios-nav-bar">
          <button
            type="button"
            className="ios-back-btn"
            onClick={() => {
              setChoiceQuestions(null);
              setMode('hub');
            }}
          >
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            {activeSubTitle} · {index + 1}/{choiceQuestions.length}
          </span>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
              aria-label="音效开关"
            >
              {preferences.soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查表">
              <BookOpen size={14} />
            </button>
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenScratchpad} aria-label="草稿纸">
              <PenTool size={14} />
            </button>
          </div>
        </div>

        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="chip chip--active" style={{ fontSize: 11, padding: '4px 10px' }}>
              {q.subTypeLabel}
            </span>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              已对 {correctCount} 题
            </span>
          </div>

          {q.materialText && (
            <div
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 14,
                padding: '12px 14px',
                fontSize: 13,
                color: 'var(--text-secondary)',
                lineHeight: 1.7,
                marginBottom: 12,
                whiteSpace: 'pre-line',
              }}
            >
              {q.materialText}
            </div>
          )}

          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5, whiteSpace: 'pre-line' }}>
            {q.prompt}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt) => {
              const isPicked = selectedChoiceId === opt.id;
              const isAns = opt.id === String(q.expectedValue);
              let border = '1px solid var(--border-strong)';
              let bg = 'var(--surface)';
              if (answered) {
                if (isAns) {
                  border = '2px solid var(--good)';
                  bg = 'rgba(52, 199, 89, 0.12)';
                } else if (isPicked) {
                  border = '2px solid var(--bad)';
                  bg = 'rgba(255, 59, 48, 0.10)';
                }
              }
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={answered}
                  onClick={() => handlePickChoice(opt.id)}
                  style={{
                    border,
                    background: bg,
                    borderRadius: 14,
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 10,
                    textAlign: 'left',
                    cursor: answered ? 'default' : 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 999,
                      background: answered && isAns ? 'var(--good)' : 'var(--accent-soft)',
                      color: answered && isAns ? '#ffffff' : 'var(--accent)',
                      fontSize: 12,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {opt.id}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', lineHeight: 1.5 }}>
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {answered && (
          <div className="card" style={{ padding: 14, borderLeft: `4px solid ${isCorrect ? 'var(--good)' : 'var(--bad)'}` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 14, color: isCorrect ? 'var(--good)' : 'var(--bad)' }}>
              {isCorrect ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              <span>{isCorrect ? '回答正确' : `正确选项：${String(q.expectedValue)}`}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)', marginTop: 6 }}>
              {q.formula}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
              {q.explanation}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
              onClick={() => {
                if (index + 1 >= choiceQuestions.length) {
                  finishSession(choiceQuestions.length, correctCount, sessionMistakes);
                } else {
                  setIndex((i) => i + 1);
                  setSelectedChoiceId(null);
                }
              }}
            >
              {index + 1 >= choiceQuestions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==================== Hub View ====================
  return (
    <div className="app-shell">
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 学习
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>判断推理</span>
        <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查">
          <BookOpen size={15} />
        </button>
      </div>

      <div className="card card-blue" style={{ padding: 16 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>行测第四大板块</div>
        <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>图形 · 逻辑 · 类比 · 定义</div>
        <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
          {judgmentStats.rounds > 0
            ? `已累计练习 ${judgmentStats.total} 题 · 正确率 ${judgmentStats.acc}%`
            : `类比 ${ANALOGY_DRILLS.length} 道 · 定义 ${DEFINITION_DRILLS.length} 道 · 图形/逻辑无限随机生成`}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>每组题量</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {[5, 10, 15].map((n) => (
              <button
                key={n}
                type="button"
                className={`chip ${batchSize === n ? 'chip--active' : ''}`}
                style={{ fontSize: 12, padding: '4px 10px' }}
                onClick={() => setBatchSize(n)}
              >
                {n} 题
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mode 1: Graphic Reasoning */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Shapes size={18} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>图形推理（SVG 矢量规律题）</strong>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>6 大考纲规律</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            className={`chip ${graphicRule === 'all' ? 'chip--active' : ''}`}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setGraphicRule('all')}
          >
            综合混合
          </button>
          {(Object.keys(GRAPHIC_RULE_LABELS) as GraphicRuleKind[]).map((rk) => (
            <button
              key={rk}
              type="button"
              className={`chip ${graphicRule === rk ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '4px 10px' }}
              onClick={() => setGraphicRule(rk)}
            >
              {GRAPHIC_RULE_LABELS[rk]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
          onClick={() => startGraphicSession(graphicRule, batchSize)}
        >
          开始图形推理
        </button>
      </div>

      {/* Mode 2: Logic Reasoning */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Compass size={18} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>逻辑判断（必然 + 论证）</strong>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>参数变式生成</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            className={`chip ${logicTopic === 'all' ? 'chip--active' : ''}`}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setLogicTopic('all')}
          >
            全题型综合
          </button>
          {LOGIC_SUBTOPICS.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`chip ${logicTopic === st.id ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '4px 10px' }}
              onClick={() => setLogicTopic(st.id)}
            >
              {st.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
          onClick={() => startChoiceSession('logic', batchSize)}
        >
          开始逻辑判断
        </button>
      </div>

      {/* Mode 3: Analogy */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={18} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>类比推理（60 道母题）</strong>
          </div>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>6 大高频关系</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          <button
            type="button"
            className={`chip ${analogyTopic === 'all' ? 'chip--active' : ''}`}
            style={{ fontSize: 12, padding: '4px 10px' }}
            onClick={() => setAnalogyTopic('all')}
          >
            全部 60 题
          </button>
          {ANALOGY_TOPICS.map((tp) => (
            <button
              key={tp}
              type="button"
              className={`chip ${analogyTopic === tp ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '4px 10px' }}
              onClick={() => setAnalogyTopic(tp)}
            >
              {tp}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
          onClick={() => startChoiceSession('analogy', batchSize)}
        >
          开始类比推理
        </button>
      </div>

      {/* Mode 4: Definition */}
      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <strong style={{ fontSize: 16 }}>定义判断（{DEFINITION_DRILLS.length} 道经典拆解）</strong>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>主体/客体/条件</span>
        </div>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
          破窗效应 · 沉没成本 · 逆向选择 · 道德风险 · 行政不作为 · 表见代理等高频定义精练
        </div>
        <button
          type="button"
          className="btn btn-tonal btn-pill"
          style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
          onClick={() => startChoiceSession('definition', batchSize)}
        >
          开始定义判断
        </button>
      </div>
    </div>
  );
};
