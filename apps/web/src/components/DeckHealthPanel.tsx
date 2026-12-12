import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Layers,
  Merge,
  RotateCcw,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  buildCardSelfQuizBatch,
  CardSelfQuizItem,
  computeDeckHealthSummary,
  customMemoryCardFsrsKey,
  CustomMemoryCard,
  findDuplicateMemoryCardGroups,
  FsrsCardState,
  mergeDuplicateMemoryCards,
} from '@xingce/core';
import { UnifiedFsrsRecorder } from '../hooks/useUnifiedDrillFeedback';
import { triggerHaptic } from '../utils/nativeBridge';
import { playCorrectSound, playWrongSound } from '../utils/sound';

interface DeckHealthPanelProps {
  cards: CustomMemoryCard[];
  fsrsStates?: Record<string, FsrsCardState>;
  soundEnabled?: boolean;
  onStartDeckFlashcards: (deckCards: CustomMemoryCard[], deckLabel: string) => void;
  onStartDeckAudio: (deckCards: CustomMemoryCard[], deckLabel: string) => void;
  onReplaceMemoryCards?: (nextCards: CustomMemoryCard[]) => void;
  onRecordFsrs?: UnifiedFsrsRecorder;
}

const LETTERS = ['A', 'B', 'C', 'D'];

export const DeckHealthPanel: React.FC<DeckHealthPanelProps> = ({
  cards,
  fsrsStates = {},
  soundEnabled = true,
  onStartDeckFlashcards,
  onStartDeckAudio,
  onReplaceMemoryCards,
  onRecordFsrs,
}) => {
  const [mergeNotice, setMergeNotice] = useState<string | null>(null);
  const [quizDeck, setQuizDeck] = useState<string | null>(null);
  const [quizItems, setQuizItems] = useState<CardSelfQuizItem[]>([]);
  const [quizCursor, setQuizCursor] = useState(0);
  const [quizPick, setQuizPick] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const deckStats = useMemo(() => computeDeckHealthSummary(cards, fsrsStates), [cards, fsrsStates]);
  const dupGroups = useMemo(() => findDuplicateMemoryCardGroups(cards), [cards]);

  const handleMergeDuplicates = () => {
    if (!onReplaceMemoryCards || dupGroups.length === 0) return;
    const merged = mergeDuplicateMemoryCards(cards);
    if (merged.mergedCount > 0) {
      onReplaceMemoryCards(merged.cards);
      triggerHaptic('success');
      setMergeNotice(`已合并 ${merged.mergedCount} 张重复卡片，保留星标与口诀`);
    }
  };

  const startSelfQuiz = (deckName?: string) => {
    const batch = buildCardSelfQuizBatch(cards, {
      deck: deckName,
      limit: 10,
      seed: Date.now() % 100000,
    });
    if (batch.length === 0) return;
    setQuizDeck(deckName || '全部卡组');
    setQuizItems(batch);
    setQuizCursor(0);
    setQuizPick(null);
    setQuizCorrect(0);
    setQuizDone(false);
  };

  const handleQuizChoose = (idx: number) => {
    const item = quizItems[quizCursor];
    if (!item || quizPick !== null) return;
    setQuizPick(idx);
    const ok = idx === item.answerIndex;
    if (ok) {
      setQuizCorrect((c) => c + 1);
      triggerHaptic('light');
      playCorrectSound(soundEnabled);
    } else {
      triggerHaptic('error');
      playWrongSound(soundEnabled);
    }
    onRecordFsrs?.(customMemoryCardFsrsKey(item.cardId), { correct: ok, elapsedSec: 6 });
  };

  const handleQuizNext = () => {
    if (quizCursor + 1 >= quizItems.length) {
      setQuizDone(true);
      return;
    }
    setQuizCursor((c) => c + 1);
    setQuizPick(null);
  };

  if (cards.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {dupGroups.length > 0 && onReplaceMemoryCards ? (
        <div
          className="card"
          style={{
            borderRadius: 18,
            padding: '10px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            background: 'var(--surface-blue)',
          }}
        >
          <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>
            检测到 <strong>{dupGroups.length}</strong> 组正面相似重复卡（多出 {dupGroups.reduce((s, g) => s + g.duplicates.length, 0)} 张），建议合并清洗以防重复刷卡。
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            style={{ borderRadius: 999 }}
            onClick={handleMergeDuplicates}
          >
            <Merge size={13} /> 一键智能合并
          </button>
        </div>
      ) : null}

      {mergeNotice ? (
        <div style={{ fontSize: 12, color: 'var(--good)', fontWeight: 700, padding: '0 4px' }}>
          ✓ {mergeNotice}
        </div>
      ) : null}

      {quizItems.length > 0 ? (
        <div className="card" style={{ borderRadius: 24, padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 14 }}>
              ⚡ 私人卡 4 选 1 自测 · {quizDeck}
            </strong>
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              style={{ borderRadius: 999 }}
              onClick={() => setQuizItems([])}
            >
              收起自测
            </button>
          </div>
          {quizDone ? (
            <div style={{ textAlign: 'center', padding: '12px 0', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--accent)' }} className="tabular">
                {quizCorrect}/{quizItems.length} 命中
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                所有作答已同步写回 FSRS 记忆曲线
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ borderRadius: 999 }}
                onClick={() => startSelfQuiz(quizDeck === '全部卡组' ? undefined : quizDeck ?? undefined)}
              >
                <RotateCcw size={13} /> 再抽一组
              </button>
            </div>
          ) : (() => {
            const q = quizItems[quizCursor];
            if (!q) return null;
            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)' }}>
                  <span>{q.tag}</span>
                  <span className="tabular">{quizCursor + 1}/{quizItems.length}</span>
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>{q.prompt}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {q.options.map((opt, idx) => {
                    const revealed = quizPick !== null;
                    const isRight = idx === q.answerIndex;
                    const isPicked = idx === quizPick;
                    return (
                      <button
                        key={`${q.id}_${idx}`}
                        type="button"
                        className="btn"
                        onClick={() => handleQuizChoose(idx)}
                        style={{
                          justifyContent: 'space-between',
                          textAlign: 'left',
                          padding: '9px 12px',
                          borderRadius: 14,
                          fontSize: 13,
                          lineHeight: 1.4,
                          background: revealed
                            ? isRight
                              ? 'var(--good-soft)'
                              : isPicked
                                ? 'var(--bad-soft)'
                                : 'var(--surface)'
                            : 'var(--surface-alt)',
                          border: `1.5px solid ${
                            revealed
                              ? isRight
                                ? 'var(--good)'
                                : isPicked
                                  ? 'var(--bad)'
                                  : 'var(--border)'
                              : 'transparent'
                          }`,
                        }}
                      >
                        <span>
                          <strong style={{ marginRight: 6 }}>{LETTERS[idx]}.</strong>
                          {opt}
                        </span>
                        {revealed && isRight ? <CheckCircle2 size={14} color="var(--good)" /> : null}
                        {revealed && isPicked && !isRight ? <XCircle size={14} color="var(--bad)" /> : null}
                      </button>
                    );
                  })}
                </div>
                {quizPick !== null ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, flex: 1 }}>
                      {q.explanation.slice(0, 120)}
                    </span>
                    <button type="button" className="btn btn-primary btn-sm" style={{ borderRadius: 999 }} onClick={handleQuizNext}>
                      {quizCursor + 1 >= quizItems.length ? '看成绩' : '下一题'}
                    </button>
                  </div>
                ) : null}
              </>
            );
          })()}
        </div>
      ) : null}

      <div className="card" style={{ borderRadius: 24, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Layers size={15} color="var(--accent)" />
            <strong style={{ fontSize: 14 }}>卡组健康度总览</strong>
          </div>
          {cards.length >= 4 ? (
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              style={{ borderRadius: 999 }}
              onClick={() => startSelfQuiz()}
            >
              <Zap size={13} /> 私人卡 4 选 1 自测
            </button>
          ) : (
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>录入满 4 张卡即可开启 4 选 1 自测</span>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {deckStats.map((deck) => {
            const deckCards = cards.filter((c) => ((c.deck || '').trim() || '默认卡组') === deck.deckName);
            const dueOnlyCards = deckCards.filter((c) => deck.dueCardIds.includes(c.id));
            const dueW = deck.totalCount > 0 ? Math.round((deck.dueCount / deck.totalCount) * 100) : 0;
            const learnW = deck.totalCount > 0 ? Math.round((deck.learningCount / deck.totalCount) * 100) : 0;
            const solidW = Math.max(0, 100 - dueW - learnW);
            return (
              <div
                key={deck.deckName}
                style={{
                  background: 'var(--surface-alt)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>
                    {deck.deckName}
                    {deck.starredCount > 0 ? ` · ★${deck.starredCount}` : ''}
                  </div>
                  <div className="tabular" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                    健康 {deck.healthPct}% · 待抢救 {deck.dueCount} / 共 {deck.totalCount}
                  </div>
                </div>
                <div
                  style={{
                    height: 6,
                    borderRadius: 999,
                    background: 'var(--surface)',
                    overflow: 'hidden',
                    display: 'flex',
                  }}
                >
                  {solidW > 0 ? <div style={{ width: `${solidW}%`, background: 'var(--good)' }} /> : null}
                  {learnW > 0 ? <div style={{ width: `${learnW}%`, background: 'var(--accent)' }} /> : null}
                  {dueW > 0 ? <div style={{ width: `${dueW}%`, background: 'var(--warn)' }} /> : null}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ borderRadius: 999 }}
                    onClick={() => onStartDeckFlashcards(deckCards, `${deck.deckName} · 3D 闪卡`)}
                  >
                    <Sparkles size={12} /> 全部 ({deckCards.length})
                  </button>
                  {dueOnlyCards.length > 0 ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ borderRadius: 999 }}
                      onClick={() => onStartDeckFlashcards(dueOnlyCards, `${deck.deckName} · 临界抢救`)}
                    >
                      仅刷到期 ({dueOnlyCards.length})
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ borderRadius: 999 }}
                    onClick={() => onStartDeckAudio(deckCards, `${deck.deckName} · 听背台`)}
                  >
                    <Headphones size={12} /> 听背
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
