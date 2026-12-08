import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  RotateCcw,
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

const TAG_OPTIONS: { id: 'all' | IdiomContextTag; label: string }[] = [
  { id: 'all', label: '全部题目' },
  { id: '首批精编', label: '首批精编' },
  { id: '安徽真题', label: '安徽真题' },
  { id: '双空综合', label: '双空综合' },
  { id: '语境逻辑', label: '语境逻辑' },
  { id: '对象与搭配', label: '对象与搭配' },
  { id: '感情色彩', label: '感情色彩' },
  { id: '高频词辨析', label: '高频词辨析' },
  { id: '十年高频专项', label: '十年高频专项' },
];
const RESULT_PAGE_SIZE = 5;

function renderSentenceWithBlanks(sentence: string, filledText?: string) {
  const parts = sentence.split('______');
  const filledTokens = filledText?.trim().split(/\s+/) ?? [];
  return parts.map((part, index) => (
    <React.Fragment key={index}>
      {part}
      {index < parts.length - 1 ? (
        <span className="context-blank">{filledTokens[index] ?? '　　'}</span>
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
  const [phase, setPhase] = useState<'setup' | 'practice' | 'summary'>('setup');
  const [tag, setTag] = useState<'all' | IdiomContextTag>(initialTag);
  const [count, setCount] = useState(initialCount);
  const [drills, setDrills] = useState<IdiomContextDrill[]>([]);
  const [cursor, setCursor] = useState(0);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [logs, setLogs] = useState<ContextAnswerLog[]>([]);
  const [sourceExpanded, setSourceExpanded] = useState(false);
  const [showAllResults, setShowAllResults] = useState(false);
  const [resultPage, setResultPage] = useState(0);
  const [expandedResult, setExpandedResult] = useState<string | null>(null);
  const startedAtRef = useRef(0);
  const logsRef = useRef<ContextAnswerLog[]>([]);
  const pickedIndexRef = useRef<number | null>(null);
  const roundSavedRef = useRef(false);
  const advancingRef = useRef(false);

  const current = drills[cursor] ?? null;
  const availableCount = tag === 'all'
    ? IDIOM_CONTEXT_DRILLS.length
    : IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === tag).length;
  const similarBundle = useMemo(
    () => current ? getSimilarWordsForDrill(current, customIdioms) : { comparisons: [], addableWords: [] },
    [current, customIdioms]
  );

  const saveRound = () => {
    const answeredLogs = logsRef.current;
    if (roundSavedRef.current || answeredLogs.length === 0) return;
    roundSavedRef.current = true;
    const label = tag === 'all' ? '综合语境' : tag;
    const partial = answeredLogs.length < drills.length;
    onSavePracticeRecord({
      id: uid('rec'),
      timestamp: Date.now(),
      category: 'idioms',
      subType: 'idiom_context',
      subTypeLabel: `逻辑填空 · ${label}${partial ? ' · 部分完成' : ''}`,
      totalCount: answeredLogs.length,
      correctCount: answeredLogs.filter((log) => log.correct).length,
      durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      evaluationKind: 'objective',
    });
  };

  const returnToSetup = () => {
    saveRound();
    setPhase('setup');
    scrollPageToTop(false);
  };

  useEffect(() => {
    return registerBackHandler(() => {
      if (phase === 'setup') onBack();
      else returnToSetup();
      return true;
    });
  });

  useEffect(() => {
    advancingRef.current = false;
  }, [cursor, phase]);

  const startBatch = (nextTag = tag, nextCount = count, customList?: IdiomContextDrill[]) => {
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
    setSourceExpanded(false);
    setShowAllResults(false);
    setResultPage(0);
    setExpandedResult(null);
    startedAtRef.current = Date.now();
    logsRef.current = [];
    pickedIndexRef.current = null;
    roundSavedRef.current = false;
    advancingRef.current = false;
    setPhase('practice');
    scrollPageToTop(false);
  };

  const handlePick = (optionIndex: number) => {
    if (!current || phase !== 'practice' || pickedIndexRef.current !== null) return;
    pickedIndexRef.current = optionIndex;
    setPickedIndex(optionIndex);
    const correct = optionIndex === current.answerIndex;
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    setBestStreak((previous) => Math.max(previous, nextStreak));
    const nextLogs = [...logsRef.current, { drill: current, pickedIndex: optionIndex, correct }];
    logsRef.current = nextLogs;
    setLogs(nextLogs);

    if (correct) {
      playCorrectSound(soundEnabled, nextStreak);
      triggerHaptic('success');
    } else {
      playWrongSound(soundEnabled);
      triggerHaptic('error');
      const snapshot = idiomDrillToPracticeQuestion(current);
      onAddMistakes?.([{
        id: uid('mis'),
        timestamp: Date.now(),
        category: 'idioms',
        subType: 'idiom_context',
        subTypeLabel: `逻辑填空·${current.tag}`,
        prompt: current.sentence,
        userAnswer: current.options[optionIndex],
        expectedAnswer: current.options[current.answerIndex],
        formula: current.keyPoint,
        explanation: snapshot.explanation,
        mastered: false,
        questionSnapshot: snapshot,
      }]);
    }
    // 最后一题答完即保存，返回和结算共用同一防重状态。
    if (nextLogs.length === drills.length) saveRound();
  };

  const handleNext = () => {
    if (pickedIndexRef.current === null || advancingRef.current) return;
    advancingRef.current = true;
    if (cursor + 1 >= drills.length) {
      saveRound();
      const rightCount = logsRef.current.filter((log) => log.correct).length;
      setShowAllResults(rightCount === logsRef.current.length);
      if (rightCount / logsRef.current.length >= 0.85) playRecordBreakSound(soundEnabled);
      else playStageChime(soundEnabled);
      setPhase('summary');
    } else {
      setCursor((previous) => previous + 1);
      setPickedIndex(null);
      pickedIndexRef.current = null;
      setSourceExpanded(false);
    }
    scrollPageToTop(false);
  };

  if (phase === 'setup') {
    return (
      <div className="app-shell app-shell--no-tab subject-page context-runner">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={onBack}><ChevronLeft size={20} /> 言语</button>
          <span className="subject-nav__title">逻辑填空</span>
          <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
        </div>
        <section className="card subject-settings" aria-label="逻辑填空练习设置">
          <label className="subject-filter">
            练习范围
            <select className="input-field" value={tag} onChange={(event) => setTag(event.target.value as 'all' | IdiomContextTag)}>
              {TAG_OPTIONS.map((option) => {
                const total = option.id === 'all' ? IDIOM_CONTEXT_DRILLS.length : IDIOM_CONTEXT_DRILLS.filter((drill) => drill.tag === option.id).length;
                return <option key={option.id} value={option.id}>{option.label} · {total} 题</option>;
              })}
            </select>
          </label>
          <fieldset className="subject-fieldset">
            <legend>每轮题量</legend>
            <div className="subject-options">
              {[5, 10, 15, 20].map((size) => (
                <button key={size} type="button" className={`chip ${count === size ? 'active' : ''}`} aria-pressed={count === size} onClick={() => setCount(size)}>{size} 题</button>
              ))}
            </div>
          </fieldset>
          <button type="button" className="btn btn-primary btn-pill" disabled={availableCount === 0} onClick={() => startBatch()}>开始 {Math.min(count, availableCount)} 题 <ArrowRight size={16} /></button>
          <p className="subject-stats">错题即时保存，返回选题时记录本轮已答题目。</p>
        </section>
      </div>
    );
  }

  if (phase === 'summary') {
    const rightCount = logs.filter((log) => log.correct).length;
    const wrongLogs = logs.filter((log) => !log.correct);
    const accuracy = Math.round(rightCount / Math.max(1, logs.length) * 100);
    const resultLogs = showAllResults ? logs : wrongLogs;
    const pageCount = Math.max(1, Math.ceil(resultLogs.length / RESULT_PAGE_SIZE));
    const currentPage = Math.min(resultPage, pageCount - 1);

    return (
      <div className="app-shell app-shell--no-tab subject-page context-runner">
        <div className="ios-nav-bar subject-nav">
          <button type="button" className="ios-back-btn" onClick={returnToSetup}><ChevronLeft size={20} /> 选题</button>
          <span className="subject-nav__title">本轮结果</span>
          <span />
        </div>
        <section className="card context-summary" aria-label="本轮成绩">
          <strong className="context-score tabular">{accuracy}%</strong>
          <p className="subject-stats">答对 {rightCount} / {logs.length} 题 · 最长连对 {bestStreak} 题</p>
          <div className="subject-options">
            {wrongLogs.length > 0 ? (
              <button type="button" className="btn btn-tonal btn-pill" onClick={() => {
                const ids = new Set(wrongLogs.map((log) => log.drill.id));
                const retry = buildIdiomContextBatch('all', IDIOM_CONTEXT_DRILLS.length).filter((drill) => ids.has(drill.id));
                startBatch(tag, retry.length, retry);
              }}>重练 {wrongLogs.length} 道错题</button>
            ) : null}
            <button type="button" className="btn btn-primary btn-pill" onClick={() => startBatch()}><RotateCcw size={14} /> 再练一组</button>
          </div>
        </section>
        <div className="subject-options" role="group" aria-label="本轮复盘范围">
          <button type="button" className={`chip ${!showAllResults ? 'active' : ''}`} aria-pressed={!showAllResults} onClick={() => { setShowAllResults(false); setResultPage(0); setExpandedResult(null); }}>错题 {wrongLogs.length}</button>
          <button type="button" className={`chip ${showAllResults ? 'active' : ''}`} aria-pressed={showAllResults} onClick={() => { setShowAllResults(true); setResultPage(0); setExpandedResult(null); }}>全部 {logs.length}</button>
        </div>
        {resultLogs.length === 0 ? <p className="subject-stats">本轮没有错题。</p> : null}
        {resultLogs.slice(currentPage * RESULT_PAGE_SIZE, (currentPage + 1) * RESULT_PAGE_SIZE).map((log) => {
          const expanded = expandedResult === log.drill.id;
          return (
            <article key={log.drill.id} className="card context-review-row">
              <button type="button" className="subject-group-toggle" aria-expanded={expanded} onClick={() => setExpandedResult(expanded ? null : log.drill.id)}>
                <span className="context-review-preview">{log.drill.sentence}</span>
                {log.correct ? <CheckCircle2 size={18} color="var(--good)" /> : <XCircle size={18} color="var(--bad)" />}
                <ChevronRight size={16} style={{ transform: expanded ? 'rotate(90deg)' : undefined }} />
              </button>
              {expanded ? (
                <div className="context-detail-body">
                  <p className="subject-answer">正确答案 {log.drill.options[log.drill.answerIndex]}</p>
                  {!log.correct ? <p>你的选择 {log.drill.options[log.pickedIndex]}</p> : null}
                  <p className="subject-explanation">{log.drill.analysis}</p>
                </div>
              ) : null}
            </article>
          );
        })}
        {pageCount > 1 ? (
          <nav className="subject-pagination" aria-label="本轮复盘分页">
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage === 0} onClick={() => { setResultPage(currentPage - 1); setExpandedResult(null); scrollPageToTop(false); }}>上一页</button>
            <span>{currentPage + 1} / {pageCount} · {resultLogs.length} 题</span>
            <button type="button" className="btn btn-tonal btn-pill" disabled={currentPage + 1 >= pageCount} onClick={() => { setResultPage(currentPage + 1); setExpandedResult(null); scrollPageToTop(false); }}>下一页</button>
          </nav>
        ) : null}
      </div>
    );
  }

  if (!current) return null;
  const answered = pickedIndex !== null;
  const correct = pickedIndex === current.answerIndex;

  return (
    <div className="app-shell app-shell--no-tab subject-page context-runner">
      <div className="ios-nav-bar subject-nav">
        <button type="button" className="ios-back-btn" onClick={returnToSetup}><ChevronLeft size={20} /> 选题</button>
        <span className="subject-nav__title">逻辑填空</span>
        <button type="button" className="btn btn-icon" onClick={onToggleSound} aria-label={soundEnabled ? '关闭音效' : '开启音效'}>
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </button>
      </div>
      <div className="context-progress subject-stats tabular">
        <span>{cursor + 1} / {drills.length} · {current.tag}</span>
        {streak >= 2 ? <span className="context-streak"><Flame size={14} /> 连对 {streak}</span> : null}
      </div>
      <section className="card context-question" aria-label="题干">
        <p className="subject-stats">填入横线处最恰当的一项</p>
        <p className="context-sentence">{renderSentenceWithBlanks(current.sentence, answered ? current.options[current.answerIndex] : undefined)}</p>
        {current.sourceTag ? <p className="subject-stats">{current.sourceTag}</p> : null}
      </section>
      <div className="context-options" role="group" aria-label="选项">
        {current.options.map((option, index) => {
          const selected = pickedIndex === index;
          const right = answered && index === current.answerIndex;
          const wrong = answered && selected && !right;
          return (
            <button key={`${current.id}-${index}`} type="button" className={`btn context-option ${right ? 'context-option--right' : ''} ${wrong ? 'context-option--wrong' : ''}`} disabled={answered} onClick={() => handlePick(index)}>
              <span className="context-option__letter">{String.fromCharCode(65 + index)}</span>
              <span>{option}</span>
              {right ? <CheckCircle2 size={18} aria-label="正确答案" /> : null}
              {wrong ? <XCircle size={18} aria-label="你的选择" /> : null}
            </button>
          );
        })}
      </div>
      {answered ? (
        <section key={current.id} className="card context-feedback" aria-label="作答反馈">
          <p className={`context-feedback__result ${correct ? 'context-feedback__result--right' : 'context-feedback__result--wrong'}`} role="status">
            {correct ? '回答正确' : `正确答案 ${String.fromCharCode(65 + current.answerIndex)} · ${current.options[current.answerIndex]}`}
          </p>
          <p className="context-key-point">{current.keyPoint}</p>
          {!correct && current.optionAudit?.[pickedIndex] ? <p className="subject-stats">所选项的问题 · {current.optionAudit[pickedIndex]}</p> : null}
          <details className="context-details">
            <summary>{current.optionAudit ? '逐项解析' : '题目解析'} <span>{current.optionAudit ? '4 项判据' : '完整解析'}</span></summary>
            <div className="context-detail-body">
              {current.contextClues?.length ? <div>
                <strong>语境线索</strong>
                {current.contextClues.map((clue) => <p key={clue}>{clue}</p>)}
              </div> : null}
              {current.optionAudit ? current.options.map((option, index) => (
                <div key={option}>
                  <strong>{String.fromCharCode(65 + index)} · {option}{index === current.answerIndex ? ' · 正确项' : ''}{index === pickedIndex ? ' · 你的选择' : ''}</strong>
                  <p>{current.optionAudit![index]}</p>
                </div>
              )) : <p>{current.analysis}</p>}
              <details className="context-details">
                <summary>词义与搭配</summary>
                <div className="context-detail-body">
                  {Array.from(new Set(current.options.flatMap((option) => option.split(/[\s、/／]+/))))
                    .map((word) => lookupWordClarity(word, customIdioms))
                    .filter((info): info is NonNullable<typeof info> => Boolean(info))
                    .map((info) => <div key={info.word}>
                      <p><strong>{info.word}</strong> · {info.explanation}</p>
                      {info.collocation ? <p>常见搭配 · {info.collocation}</p> : null}
                    </div>)}
                </div>
              </details>
            </div>
          </details>
          {similarBundle.comparisons.length > 0 ? (
            <details className="context-details">
              <summary>易混词辨析 <span>{similarBundle.comparisons.length} 词</span></summary>
              <div className="context-detail-body">
                {similarBundle.comparisons.map((word, index) => (
                  <div key={word.word}>
                    <strong>{word.word}</strong>
                    <p>{word.meaning}</p>
                    {word.diff && similarBundle.comparisons.findIndex((other) => other.diff === word.diff) === index ? <p className="context-key-point">{word.diff}</p> : null}
                  </div>
                ))}
                {onQuickAddWord && similarBundle.addableWords.length > 0 ? (
                  <div className="subject-options">
                    {similarBundle.addableWords.map((word) => <button key={word} type="button" className="btn btn-tonal btn-pill" onClick={() => onQuickAddWord(word, current.sentence)}><Plus size={14} /> 补录「{word}」</button>)}
                  </div>
                ) : null}
              </div>
            </details>
          ) : null}
          <details className="context-details" onToggle={(event) => setSourceExpanded(event.currentTarget.open)}>
            <summary>来源与复核</summary>
            {sourceExpanded ? <div className="context-detail-body">
              <p>{current.sourceRef?.label ?? current.sourceTag ?? '小岸整理练习'}</p>
              {current.sourceRef?.pages ? <p>{current.sourceRef.pages}</p> : null}
              {current.sourceRef?.note ? <p>{current.sourceRef.note}</p> : null}
              {current.review ? <p>复核日期 {current.review.checkedAt} · {current.review.revision}</p> : null}
              {!current.review ? <p>尚未附本轮复核记录。</p> : null}
              {current.review?.note ? <p>{current.review.note}</p> : null}
              {current.evidenceWords ? <Suspense fallback={<p>正在打开选词依据…</p>}><VerbalFrequencyEvidence words={current.evidenceWords} /></Suspense> : null}
            </div> : null}
          </details>
          <button type="button" className="btn btn-primary btn-pill context-next" onClick={handleNext}>{cursor + 1 >= drills.length ? '查看本轮结果' : '下一题'} <ArrowRight size={16} /></button>
        </section>
      ) : null}
    </div>
  );
};
