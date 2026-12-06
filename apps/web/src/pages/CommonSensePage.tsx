import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Globe2,
  PenTool,
  RotateCcw,
  Search,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  COMMON_SENSE_DRILLS,
  COMMON_SENSE_TOPICS,
  CommonSenseTopic,
  MistakeItem,
  PracticeQuestion,
  PracticeRecord,
  UserPreferences,
  buildCommonSenseBatch,
  evaluatePace,
  gradeAnswer,
  uid,
} from '@xingce/core';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface CommonSensePageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialTopic?: CommonSenseTopic | 'all';
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onCompleteSession: (record: PracticeRecord, mistakes: MistakeItem[]) => void;
  onMistake?: (mistake: MistakeItem) => void;
  onBack: () => void;
}

export const CommonSensePage: React.FC<CommonSensePageProps> = ({
  preferences,
  records,
  initialTopic = 'all',
  onUpdatePrefs,
  onOpenScratchpad,
  onOpenCheatsheet,
  onCompleteSession,
  onMistake,
  onBack,
}) => {
  const [topic, setTopic] = useState<CommonSenseTopic | 'all'>(initialTopic);
  const [batchSize, setBatchSize] = useState<number>(15);
  const [browseQuery, setBrowseQuery] = useState('');

  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [sessionMistakes, setSessionMistakes] = useState<MistakeItem[]>([]);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const stats = useMemo(() => {
    const mine = records.filter((r) => r.category === 'common_sense');
    const total = mine.reduce((s, r) => s + r.totalCount, 0);
    const correct = mine.reduce((s, r) => s + r.correctCount, 0);
    return {
      rounds: mine.length,
      total,
      acc: total > 0 ? Math.round((correct / total) * 100) : null,
    };
  }, [records]);

  const browseCards = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    return COMMON_SENSE_DRILLS.filter((d) => {
      if (topic !== 'all' && d.topic !== topic) return false;
      if (!q) return true;
      return `${d.topic} ${d.question} ${d.rule} ${d.analysis} ${d.options[d.answerIndex]}`
        .toLowerCase()
        .includes(q);
    });
  }, [topic, browseQuery]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || questions) {
        setQuestions(null);
        setFinishedRecord(null);
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, questions, onBack]);

  const startSession = (chosenTopic = topic, count = batchSize) => {
    triggerHaptic('light');
    setIndex(0);
    setSelectedId(null);
    setCorrectCount(0);
    setSessionMistakes([]);
    setFinishedRecord(null);
    sessionStartRef.current = Date.now();
    setQuestions(buildCommonSenseBatch(chosenTopic, count));
  };

  const finishSession = (total: number, finalCorrect: number, mistakes: MistakeItem[]) => {
    const durationMs = Math.max(1000, Date.now() - sessionStartRef.current);
    const paceGrade = evaluatePace(durationMs, total);
    const rec: PracticeRecord = {
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'common_sense',
      subType: topic,
      subTypeLabel: topic === 'all' ? '常识判断·综合' : `常识判断·${topic}`,
      totalCount: total,
      correctCount: finalCorrect,
      durationMs,
      paceGrade,
      evaluationKind: 'objective',
    };
    setFinishedRecord(rec);
    onCompleteSession(rec, mistakes);
  };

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
              setQuestions(null);
              setFinishedRecord(null);
            }}
          >
            <ChevronLeft size={20} /> 返回常识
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
              onClick={() => startSession()}
            >
              <RotateCcw size={15} /> 再刷一组
            </button>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ padding: '12px', fontSize: 14 }}
              onClick={() => {
                setQuestions(null);
                setFinishedRecord(null);
              }}
            >
              返回专题
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (questions && questions.length > 0) {
    const q = questions[index];
    const answered = selectedId !== null;
    const isCorrect = answered && gradeAnswer(q, selectedId).correct;

    const handlePick = (optId: string) => {
      if (answered) return;
      setSelectedId(optId);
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
          category: 'common_sense',
          subType: q.subType,
          subTypeLabel: q.subTypeLabel,
          prompt: q.prompt,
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
          <button type="button" className="ios-back-btn" onClick={() => setQuestions(null)}>
            <ChevronLeft size={20} /> 退出
          </button>
          <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
            常识判断 · {index + 1}/{questions.length}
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

          <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text)', lineHeight: 1.5 }}>
            {q.prompt}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {(q.options ?? []).map((opt) => {
              const isPicked = selectedId === opt.id;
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
                  onClick={() => handlePick(opt.id)}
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
              考点：{q.formula}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 4 }}>
              {q.explanation}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
              onClick={() => {
                if (index + 1 >= questions.length) {
                  finishSession(questions.length, correctCount, sessionMistakes);
                } else {
                  setIndex((i) => i + 1);
                  setSelectedId(null);
                }
              }}
            >
              {index + 1 >= questions.length ? '查看结算' : '下一题'}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onBack}>
          <ChevronLeft size={20} /> 学习
        </button>
        <span style={{ fontSize: 16, fontWeight: 700 }}>常识判断</span>
        <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onOpenCheatsheet} aria-label="速查">
          <BookOpen size={15} />
        </button>
      </div>

      <div className="card card-blue" style={{ padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
          <Globe2 size={14} /> 行测第五大板块 · 高频常识速刷
        </div>
        <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>法律 · 历史人文 · 科技地理</div>
        <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
          {stats.rounds > 0
            ? `已累计刷题 ${stats.total} 题 · 正确率 ${stats.acc}%`
            : `内置 ${COMMON_SENSE_DRILLS.length} 道高频母题，覆盖行政法/民法典/安徽省情/科技常识`}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
          <button
            type="button"
            className={`chip ${topic === 'all' ? 'chip--active' : ''}`}
            style={{ fontSize: 12, padding: '5px 10px' }}
            onClick={() => setTopic('all')}
          >
            全部 60 题
          </button>
          {COMMON_SENSE_TOPICS.map((tp) => (
            <button
              key={tp}
              type="button"
              className={`chip ${topic === tp ? 'chip--active' : ''}`}
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setTopic(tp)}
            >
              {tp} 20 题
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>每组题量</span>
          <div style={{ display: 'flex', gap: 6 }}>
            {[10, 15, 20].map((n) => (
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

        <button
          type="button"
          className="btn btn-primary btn-pill"
          style={{ width: '100%', padding: '12px', fontSize: 14, marginTop: 14 }}
          onClick={() => startSession(topic, batchSize)}
        >
          开始常识速刷
        </button>
      </div>

      {/* Browseable Quick Card Deck */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <strong style={{ fontSize: 14 }}>高频考点速览（{browseCards.length} 条）</strong>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--surface-alt)',
            borderRadius: 14,
            padding: '8px 12px',
            marginBottom: 10,
          }}
        >
          <Search size={14} color="var(--text-muted)" />
          <input
            type="search"
            value={browseQuery}
            onChange={(e) => setBrowseQuery(e.target.value)}
            placeholder="过滤法条、人物、地理名词…"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              color: 'var(--text)',
              fontSize: 13,
            }}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {browseCards.slice(0, 20).map((d) => (
            <div
              key={d.id}
              style={{
                border: '1px solid var(--border-strong)',
                borderRadius: 14,
                padding: '10px 12px',
                background: 'var(--surface)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)' }}>
                  {d.topic} · {d.rule}
                </span>
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginTop: 4, lineHeight: 1.5 }}>
                {d.question}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--good)', marginTop: 4 }}>
                正解：{d.options[d.answerIndex]}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                {d.analysis}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
