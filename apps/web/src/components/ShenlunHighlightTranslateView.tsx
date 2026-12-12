import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Flag,
  Highlighter,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  CustomMemoryCard,
  MistakeCauseTag,
  MistakeItem,
  PracticeRecord,
  SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS,
  ShenlunHighlightTranslateDrill,
  shuffleDrillOptions,
} from '@xingce/core';
import { SubpageNav } from './ui/SubpageNav';
import { SettlementRing } from './SettlementRing';
import { QuestionErrataModal, QuestionErrataTarget } from './QuestionErrataModal';
import { ErrataInlineBanner, OptionAuditCollapse, QuickCauseTagPicker } from './RunnerParityBars';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface ShenlunHighlightTranslateViewProps {
  backLabel?: string;
  soundEnabled?: boolean;
  onBack: () => void;
  onRecord: (record: PracticeRecord) => void;
  onMistake: (mistake: MistakeItem) => void;
  onSaveCard?: (card: Omit<CustomMemoryCard, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const THEMES: ('all' | ShenlunHighlightTranslateDrill['theme'])[] = [
  'all',
  '基层治理',
  '乡村振兴',
  '营商环境',
  '生态保护',
  '数字政府',
];

export const ShenlunHighlightTranslateView: React.FC<ShenlunHighlightTranslateViewProps> = ({
  backLabel = '申论',
  soundEnabled = true,
  onBack,
  onRecord,
  onMistake,
  onSaveCard,
}) => {
  const [themeFilter, setThemeFilter] = useState<'all' | ShenlunHighlightTranslateDrill['theme']>('all');
  const [roundNonce, setRoundNonce] = useState(0);
  const drills = useMemo(() => {
    const filtered =
      themeFilter === 'all'
        ? SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS
        : SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS.filter((d) => d.theme === themeFilter);
    return filtered.map((d) => ({
      ...d,
      ...shuffleDrillOptions(d.options, d.answerIndex),
    }));
  }, [themeFilter, roundNonce]);

  const [cursor, setCursor] = useState(0);
  const [pickedSegId, setPickedSegId] = useState<string | null>(null);
  const [termPick, setTermPick] = useState<number | null>(null);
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
        setPickedSegId(null);
        setTermPick(null);
        setDone(false);
        return true;
      }
      onBack();
      return true;
    });
  }, [cursor, done, onBack]);

  const current = drills[cursor];
  if (!current) return null;

  const targetSeg = current.segments.find((s) => s.isTarget);
  const segMatched = Boolean(pickedSegId && targetSeg && pickedSegId === targetSeg.id);

  const resetRound = (nextTheme = themeFilter) => {
    setThemeFilter(nextTheme);
    setRoundNonce((n) => n + 1);
    setCursor(0);
    setPickedSegId(null);
    setTermPick(null);
    setCorrectCount(0);
    setDone(false);
    setSavedNotice(null);
  };

  const handleSegmentClick = (segId: string, isTarget?: boolean) => {
    if (segMatched) return;
    setPickedSegId(segId);
    if (isTarget) {
      triggerHaptic('light');
    } else {
      triggerHaptic('error');
    }
  };

  const handleChooseTerm = (idx: number) => {
    if (!segMatched || termPick !== null) return;
    setTermPick(idx);
    const ok = idx === current.answerIndex;
    if (ok) {
      setCorrectCount((c) => c + 1);
      triggerHaptic('success');
      playCorrectSound(soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(soundEnabled);
      const misId = `slht_${current.id}_${Date.now()}`;
      lastMistakeIdRef.current[current.id] = misId;
      onMistake({
        id: misId,
        timestamp: Date.now(),
        category: 'shenlun',
        subType: 'shenlun_translate',
        subTypeLabel: `申论划词转译 · ${current.theme}`,
        prompt: `口语现象：${current.colloquialPhrase}`,
        userAnswer: current.options[idx] ?? '',
        expectedAnswer: current.normativeTerm,
        formula: current.scoringSentence,
        explanation: current.detailExplanation,
        mastered: false,
      });
    }
  };

  const handleNext = () => {
    if (cursor + 1 >= drills.length) {
      setDone(true);
      onRecord({
        id: `slht_round_${Date.now()}`,
        timestamp: Date.now(),
        category: 'shenlun',
        subType: 'shenlun_translate',
        subTypeLabel: '申论微段落划词转译',
        correctCount,
        totalCount: drills.length,
        durationMs: drills.length * 14 * 1000,
      });
      return;
    }
    setCursor((c) => c + 1);
    setPickedSegId(null);
    setTermPick(null);
    setSavedNotice(null);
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
    if (mapped !== undefined && segMatched && termPick === null && mapped < current.options.length) {
      e.preventDefault();
      handleChooseTerm(mapped);
    } else if (termPick !== null && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleNext();
    } else if (termPick !== null && up === 'S' && onSaveCard) {
      e.preventDefault();
      onSaveCard({
        front: `【申论规范词】${current.colloquialPhrase}`,
        back: `{{${current.normativeTerm}}}\n${current.scoringSentence}`,
        tag: '申论规范转译',
        deck: '申论采分词库',
        source: `slht:${current.id}`,
      });
      setSavedNotice('已收进记忆卡');
    }
  };

  useEffect(() => {
    const fn = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  const handleSaveCard = () => {
    if (!onSaveCard) return;
    onSaveCard({
      front: `【划词转译 · ${current.theme}】${current.colloquialPhrase}`,
      back: `规范词：{{${current.normativeTerm}}}\n采分句：${current.scoringSentence}`,
      tag: '申论划词转译',
      deck: '申论规范转译卡',
      source: `slht:${current.id}`,
    });
    setSavedNotice('已收进记忆卡');
  };

  return (
    <div className="app-shell app-shell--no-tab subject-page">
      <SubpageNav
        backLabel={backLabel}
        title="微段落划词 → 规范词转译"
        onBack={onBack}
      />

      <div className="pill-scroll" style={{ maxWidth: '100%', paddingBottom: 4 }}>
        {THEMES.map((t) => (
          <button
            key={t}
            type="button"
            className={`chip ${themeFilter === t ? 'chip--active' : ''}`}
            onClick={() => resetRound(t)}
          >
            {t === 'all' ? `全部 (${SHENLUN_HIGHLIGHT_TRANSLATE_DRILLS.length})` : t}
          </button>
        ))}
      </div>

      {!done ? (
        <div className="card" style={{ padding: 16, borderRadius: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="pill-tag">{current.theme}</span>
            <span className="tabular" style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
              {cursor + 1} / {drills.length}
            </span>
          </div>

          <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Highlighter size={14} color="var(--accent)" />
            <span>
              {segMatched
                ? `已划中口语痛点「${current.colloquialPhrase}」，请选择规范词：`
                : current.prompt}
            </span>
          </div>

          <div className="shenlun-paragraph-box">
            {current.segments.map((seg) => {
              const isPicked = pickedSegId === seg.id;
              const isHit = isPicked && seg.isTarget;
              const isMiss = isPicked && !seg.isTarget;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => handleSegmentClick(seg.id, seg.isTarget)}
                  className={`shenlun-seg-btn ${isHit ? 'hit' : ''} ${isMiss ? 'miss' : ''}`}
                >
                  {seg.text}
                </button>
              );
            })}
          </div>

          {!segMatched && pickedSegId && (
            <div style={{ fontSize: 12, color: 'var(--warn)' }}>
              这段偏背景或结语，再点击具体描述群众痛点/操作堵点的口语那一句。
            </div>
          )}

          {segMatched && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>第2步：把划线口语句转译成申论规范表达</div>
              {current.options.map((opt, idx) => {
                const revealed = termPick !== null;
                const isRight = idx === current.answerIndex;
                const isPicked = idx === termPick;
                return (
                  <button
                    key={`${current.id}_opt_${idx}`}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleChooseTerm(idx)}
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
          )}

          {termPick !== null && (
            <div className="explanation-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--good)' }}>
                采分要点示范：{current.scoringSentence}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {current.detailExplanation}
              </div>
              <ErrataInlineBanner questionId={current.id} moduleKey="shenlun_translate" />
              <OptionAuditCollapse
                options={current.options}
                answerIndex={current.answerIndex}
                analysis={current.detailExplanation}
              />
              {termPick !== current.answerIndex ? (
                <QuickCauseTagPicker
                  subject="shenlun"
                  selected={causeTags[current.id] ?? ''}
                  onSelect={(tag) => {
                    setCauseTags((prev) => ({ ...prev, [current.id]: tag }));
                    onMistake({
                      id: lastMistakeIdRef.current[current.id] ?? `slt_cause_${current.id}`,
                      timestamp: Date.now(),
                      category: 'shenlun',
                      subType: 'shenlun_translate',
                      subTypeLabel: `申论划词转译 · ${current.theme}`,
                      prompt: `口语现象：${current.colloquialPhrase}`,
                      userAnswer: current.options[termPick ?? 0] ?? '',
                      expectedAnswer: current.options[current.answerIndex] ?? '',
                      formula: current.scoringSentence,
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
                      moduleTitle: '申论划词转译',
                      prompt: current.colloquialPhrase,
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
                  {cursor + 1 >= drills.length ? '看战报' : '下一段'} <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card" style={{ padding: 20, borderRadius: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <SettlementRing acc={Math.round((correctCount / drills.length) * 100)} />
          <strong style={{ fontSize: 16 }}>申论划词规范转译完成</strong>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            转译命中 {correctCount} / {drills.length} 题
          </span>
          <button type="button" className="btn btn-primary" onClick={() => resetRound(themeFilter)}>
            <RotateCcw size={14} /> 再练一轮
          </button>
        </div>
      )}

      <QuestionErrataModal target={errataTarget} onClose={() => setErrataTarget(null)} />
    </div>
  );
};
