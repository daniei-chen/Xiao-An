import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Globe2,
  PenTool,
  RotateCcw,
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
} from '@xingce/core';
import { playCorrectSound, playWrongSound } from '../utils/sound';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { scrollPageToTop } from '../utils/scroll';
import { useChoiceProgress } from '../utils/choiceProgress';
import { PracticeResumeCard } from '../components/PracticeResumeCard';
import { AnswerReview } from '../components/AnswerReview';

interface CommonSensePageProps {
  preferences: UserPreferences;
  records: PracticeRecord[];
  initialTopic?: CommonSenseTopic | 'all';
  initialDetailId?: string;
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
  initialDetailId,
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
  const [view, setView] = useState<'hub' | 'practice' | 'browse'>(
    initialDetailId ? 'browse' : initialTopic === 'all' ? 'hub' : 'practice'
  );
  const [browsePage, setBrowsePage] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(initialDetailId ?? null);

  useEffect(() => {
    if (!initialDetailId) return;
    setTopic(initialTopic ?? 'all');
    setBrowseQuery('');
    setView('browse');
    setDetailId(initialDetailId);
  }, [initialDetailId, initialTopic]);

  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finishedRecord, setFinishedRecord] = useState<PracticeRecord | null>(null);
  const sessionStartRef = useRef<number>(Date.now());
  const progress = useChoiceProgress('common-sense', 'common_sense', onCompleteSession, onMistake);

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

  const browsePageCount = Math.max(1, Math.ceil(browseCards.length / 8));
  const currentBrowsePage = Math.min(browsePage, browsePageCount - 1);
  const detailCard = browseCards.find((card) => card.id === detailId);

  useEffect(() => {
    scrollPageToTop(false);
  }, [view, detailId, currentBrowsePage, questions !== null, finishedRecord !== null]);

  useEffect(() => {
    return registerBackHandler(() => {
      if (finishedRecord || questions) {
        setQuestions(null);
        setFinishedRecord(null);
        return true;
      }
      if (detailId) {
        setDetailId(null);
        return true;
      }
      if (view !== 'hub') {
        setView('hub');
        return true;
      }
      onBack();
      return true;
    });
  }, [finishedRecord, questions, detailId, view, onBack]);

  const startSession = (chosenTopic = topic, count = batchSize) => {
    triggerHaptic('light');
    setTopic(chosenTopic);
    setIndex(0);
    setSelectedId(null);
    setCorrectCount(0);
    setFinishedRecord(null);
    sessionStartRef.current = Date.now();
    const batch = buildCommonSenseBatch(chosenTopic, count);
    setQuestions(batch);
    progress.begin(batch, chosenTopic === 'all' ? '常识判断·综合' : `常识判断·${chosenTopic}`, chosenTopic);
  };

  const finishSession = (total: number, finalCorrect: number) => {
    const savedRecord = progress.record();
    if (!savedRecord) return;
    const durationMs = Math.max(1000, Date.now() - sessionStartRef.current);
    const paceGrade = evaluatePace(durationMs, total);
    const rec: PracticeRecord = {
      id: savedRecord.id,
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
    onCompleteSession(rec, []);
    progress.advance();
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
      if (answered || !progress.answer(index, optId)) return;
      setSelectedId(optId);
      const res = gradeAnswer(q, optId);
      if (res.correct) {
        triggerHaptic('success');
        playCorrectSound(preferences.soundEnabled);
        setCorrectCount((c) => c + 1);
      } else {
        triggerHaptic('error');
        playWrongSound(preferences.soundEnabled);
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
            <AnswerReview key={q.id} category="common_sense" correct={isCorrect} explanation={q.explanation} onKeep={progress.keep} warning={progress.warning} />
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ width: '100%', padding: '11px', fontSize: 14, marginTop: 12 }}
              onClick={() => {
                if (index + 1 >= questions.length) {
                  finishSession(questions.length, correctCount);
                } else {
                  const next = progress.advance();
                  if (typeof next !== 'number') return;
                  setIndex(next);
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

  const openPractice = (chosenTopic: CommonSenseTopic | 'all') => {
    triggerHaptic('light');
    setTopic(chosenTopic);
    setView('practice');
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={() => {
          if (detailId) setDetailId(null);
          else if (view !== 'hub') setView('hub');
          else onBack();
        }}>
          <ChevronLeft size={20} /> {detailId ? '考点' : view === 'hub' ? '学习' : '常识'}
        </button>
        <span className="subject-nav__title">{detailCard ? '考点详解' : view === 'practice' ? (topic === 'all' ? '常识综合练习' : `${topic}专项`) : view === 'browse' ? '常识考点' : '常识判断'}</span>
        <button type="button" className="btn btn-icon" onClick={onOpenCheatsheet} aria-label="速查">
          <BookOpen size={16} />
        </button>
      </div>

      {progress.saved ? <PracticeResumeCard answered={progress.saved.answers.length} total={progress.saved.questions.length} label={progress.saved.label} warning={progress.warning} onDiscard={progress.clear} onResume={() => {
        const saved = progress.resume();
        if (!saved) return;
        sessionStartRef.current = saved.startedAt;
        setQuestions(saved.questions); setIndex(saved.cursor);
        setSelectedId(saved.answers[saved.cursor] ?? null);
        setCorrectCount(saved.answers.filter((answer, idx) => gradeAnswer(saved.questions[idx], answer).correct).length);
        setFinishedRecord(null); setView('practice');
        if (saved.subType === 'all' || COMMON_SENSE_TOPICS.includes(saved.subType as CommonSenseTopic)) setTopic(saved.subType as CommonSenseTopic | 'all');
      }} /> : null}

      {view === 'hub' ? (
        <>
          {stats.rounds > 0 ? <p className="subject-stats tabular">累计 {stats.total} 题 · 正确率 {stats.acc}%</p> : null}
          <div className="home-modules">
            {[{ label: '综合练习', value: 'all' as const }, ...COMMON_SENSE_TOPICS.map((value) => ({ label: value, value }))].map((item) => (
              <button key={item.value} type="button" className="home-module" onClick={() => openPractice(item.value)}>
                <span className="home-module__left">
                  <span className="home-module__icon" style={{ background: '#FF2D55' }} aria-hidden="true"><Globe2 size={16} /></span>
                  <span className="home-module__title">{item.label}</span>
                </span>
                <span className="home-module__right">
                  <span className="home-module__meta tabular">{item.value === 'all' ? COMMON_SENSE_DRILLS.length : COMMON_SENSE_DRILLS.filter((drill) => drill.topic === item.value).length} 题</span>
                  <ChevronRight size={16} aria-hidden="true" />
                </span>
              </button>
            ))}
            <button type="button" className="home-module" onClick={() => { setTopic('all'); setBrowsePage(0); setView('browse'); }}>
              <span className="home-module__left">
                <span className="home-module__icon" style={{ background: '#FF9500' }} aria-hidden="true"><BookOpen size={16} /></span>
                <span className="home-module__title">考点速查</span>
              </span>
              <span className="home-module__right"><span className="home-module__meta">{COMMON_SENSE_DRILLS.length} 条</span><ChevronRight size={16} aria-hidden="true" /></span>
            </button>
          </div>
        </>
      ) : view === 'practice' ? (
        <section className="card subject-settings" aria-label="常识练习设置">
          <h2>{topic === 'all' ? '综合练习' : topic}</h2>
          <p className="subject-stats">{topic === 'all' ? COMMON_SENSE_DRILLS.length : COMMON_SENSE_DRILLS.filter((drill) => drill.topic === topic).length} 道题可练</p>
          <fieldset className="subject-fieldset">
            <legend>每组题量</legend>
            <div className="subject-options">
              {[10, 15, 20].map((n) => <button key={n} type="button" className={`chip ${batchSize === n ? 'active' : ''}`} aria-pressed={batchSize === n} onClick={() => setBatchSize(n)}>{n} 题</button>)}
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-pill" onClick={() => startSession()}>开始常识速刷</button>
        </section>
      ) : detailCard ? (
        <article className="card subject-settings">
          <p className="subject-stats">{detailCard.topic} · {detailCard.rule}</p>
          <h2>{detailCard.question}</h2>
          <p className="subject-answer">{detailCard.options[detailCard.answerIndex]}</p>
          <p className="subject-explanation">{detailCard.analysis}</p>
          <button type="button" className="btn btn-tonal btn-pill" onClick={() => setDetailId(null)}>返回考点目录</button>
        </article>
      ) : (
        <>
          <input type="search" className="input-field" aria-label="搜索常识考点" placeholder="搜索法条、人物、地理名词…" value={browseQuery} onChange={(e) => { setBrowseQuery(e.target.value); setBrowsePage(0); }} />
          <label className="subject-filter">专题
            <select className="input-field" aria-label="常识考点专题" value={topic} onChange={(e) => { setTopic(e.target.value as CommonSenseTopic | 'all'); setBrowsePage(0); }}>
              <option value="all">全部专题</option>
              {COMMON_SENSE_TOPICS.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <div className="subject-directory">
            {browseCards.slice(currentBrowsePage * 8, (currentBrowsePage + 1) * 8).map((card) => (
              <button key={card.id} type="button" className="home-module" onClick={() => setDetailId(card.id)}>
                <span className="subject-directory__copy"><strong>{card.rule}</strong><small>{card.topic}</small></span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            ))}
          </div>
          {browseCards.length === 0 ? <p className="subject-stats">没有匹配的考点，试试其他关键词。</p> : null}
          <nav className="subject-pagination" aria-label="常识考点分页">
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentBrowsePage === 0} onClick={() => setBrowsePage(currentBrowsePage - 1)}>上一页</button>
            <span className="tabular" aria-live="polite">{currentBrowsePage + 1} / {browsePageCount} · {browseCards.length} 条</span>
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentBrowsePage + 1 >= browsePageCount} onClick={() => setBrowsePage(currentBrowsePage + 1)}>下一页</button>
          </nav>
        </>
      )}
    </div>
  );
};
