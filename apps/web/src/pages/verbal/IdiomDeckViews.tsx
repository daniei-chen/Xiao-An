import React from 'react';
import { Swords, Trash2, Volume2, VolumeX, ChevronLeft, X } from 'lucide-react';
import { IdiomEntry, IdiomMemoryState, IdiomReviewOutcome, getSiblingIdioms } from '@xingce/core';
import { ShatterBurst } from '../cognitive/CognitiveFx';
import { triggerHaptic } from '../../utils/nativeBridge';
import { playSlashSound } from '../../utils/sound';

export function renderMasteryStars(level: number, slashed?: boolean): string {
  if (slashed) return '★★★★★';
  const lv = Math.max(0, Math.min(5, level));
  return '★'.repeat(lv) + '☆'.repeat(5 - lv);
}

export function toneColors(tone?: '褒义' | '贬义' | '中性'): { bg: string; fg: string } {
  if (tone === '褒义') return { bg: 'rgba(52, 199, 89, 0.14)', fg: 'var(--good)' };
  if (tone === '贬义') return { bg: 'rgba(255, 59, 48, 0.13)', fg: 'var(--bad)' };
  return { bg: 'var(--accent-soft)', fg: 'var(--accent)' };
}

export interface IdiomCardsDeckViewProps {
  idiom: IdiomEntry;
  curState: IdiomMemoryState | undefined;
  isRequeued: boolean;
  customIdioms: IdiomEntry[];
  cursor: number;
  queueLength: number;
  remainingRequeued: number;
  streak: number;
  slashing: boolean;
  requeueToast: string | null;
  flipped: boolean;
  peekSibling: IdiomEntry | null;
  burstKey: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExit: () => void;
  onToggleFlipped: () => void;
  onSetFlipped: (flipped: boolean) => void;
  onSelectPeekSibling: (sib: IdiomEntry | null) => void;
  onSlashCurrent: () => void;
  onCardDecision: (outcome: 'wrong' | 'fuzzy' | 'correct') => void;
}

export const IdiomCardsDeckView: React.FC<IdiomCardsDeckViewProps> = ({
  idiom,
  curState,
  isRequeued,
  customIdioms,
  cursor,
  queueLength,
  remainingRequeued,
  streak,
  slashing,
  requeueToast,
  flipped,
  peekSibling,
  burstKey,
  soundEnabled,
  onToggleSound,
  onExit,
  onToggleFlipped,
  onSetFlipped,
  onSelectPeekSibling,
  onSlashCurrent,
  onCardDecision,
}) => {
  const siblings = getSiblingIdioms(idiom, 5, customIdioms);

  return (
    <div className="app-shell app-shell--no-tab" style={{ gap: 12 }}>
      <div className="ios-nav-bar">
        <button type="button" className="ios-back-btn" onClick={onExit}>
          <ChevronLeft size={21} /> 退出
        </button>
        <span style={{ fontWeight: 700, fontSize: 16 }}>高频成语 · 记忆卡片</span>
        <button
          type="button"
          className="btn btn-icon"
          style={{ width: 34, height: 34, color: soundEnabled ? 'var(--accent)' : 'var(--text-muted)' }}
          onClick={onToggleSound}
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>
      </div>

      <div className="tabular" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
            {cursor + 1} / {queueLength}
          </span>
          {remainingRequeued > 0 ? (
            <span style={{ fontSize: 11.5, fontWeight: 700, color: '#D97706', background: 'rgba(255,159,10,0.14)', padding: '3px 9px', borderRadius: 999 }}>
              🔁 回炉 {remainingRequeued}
            </span>
          ) : null}
          {streak >= 2 ? (
            <span className="anim-pop" style={{ fontSize: 12, fontWeight: 800, color: '#EA580C', background: 'rgba(251,146,60,0.16)', padding: '3px 9px', borderRadius: 999 }}>
              🔥 连记 ×{streak}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          className="chip"
          style={{ color: 'var(--good)', background: 'rgba(52,199,89,0.12)', fontSize: 12 }}
          onClick={onSlashCurrent}
        >
          ⚔️ 直接斩
        </button>
      </div>

      {requeueToast ? (
        <div className="anim-pop" style={{ padding: '7px 12px', borderRadius: 14, background: 'rgba(255,159,10,0.14)', color: '#B45309', fontSize: 12, fontWeight: 700, textAlign: 'center' }}>
          🔁 {requeueToast}
        </div>
      ) : null}

      <div className="tablet-game-stage" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div
          className="idiom-flip-scene"
          onClick={() => {
            triggerHaptic('light');
            onToggleFlipped();
          }}
        >
          <div className={`idiom-flip-card ${flipped ? 'flipped' : ''} ${slashing ? 'idiom-card-slashing' : ''}`}>
            <div className="idiom-flip-face idiom-flip-face--front">
              {slashing ? <div className="idiom-slash-beam" /> : null}
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 14 }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '3px 10px', borderRadius: 999 }}>
                  {idiom.isCustom ? '个人记忆清单' : `第${idiom.groupIndex}组 · ${idiom.subGroup}`}
                </span>
                {isRequeued ? (
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#D97706', background: 'rgba(255,159,10,0.14)', padding: '2.5px 8px', borderRadius: 999 }}>
                    🔁 回炉巩固
                  </span>
                ) : null}
              </div>

              <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: '0.06em', color: 'var(--text)' }}>
                {idiom.word}
              </div>

              <div className="tabular" style={{ marginTop: 12, fontSize: 13, color: 'var(--accent)', letterSpacing: '0.1em' }}>
                {renderMasteryStars(curState?.level ?? 0, curState?.slashed)}
              </div>

              <div className="tabular" style={{ marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                {curState && curState.seenCount > 0
                  ? `历史对 ${curState.correctCount} 次 · 错 ${curState.wrongCount} 次`
                  : '新词首遇 · 先在脑中回想意思'}
              </div>

              <div
                style={{
                  marginTop: 26,
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  background: 'var(--surface-elevated)',
                  padding: '7px 16px',
                  borderRadius: 999,
                  boxShadow: 'var(--shadow-elevated)',
                }}
              >
                轻点卡片翻转查看释义与易混词
              </div>
            </div>

            <div className="idiom-flip-face idiom-flip-face--back">
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>{idiom.word}</span>
                {idiom.tone ? (
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 700,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: toneColors(idiom.tone).bg,
                      color: toneColors(idiom.tone).fg,
                    }}
                  >
                    {idiom.tone}
                  </span>
                ) : null}
              </div>

              <div
                style={{
                  width: '100%',
                  textAlign: 'left',
                  fontSize: 14.5,
                  lineHeight: 1.7,
                  color: 'var(--text)',
                  background: 'var(--surface-elevated)',
                  padding: '13px 14px',
                  borderRadius: 18,
                  boxShadow: 'var(--shadow-elevated)',
                }}
              >
                {idiom.explanation}
              </div>

              {idiom.examTip ? (
                <div
                  style={{
                    width: '100%',
                    marginTop: 9,
                    textAlign: 'left',
                    fontSize: 12,
                    fontWeight: 700,
                    color: 'var(--accent)',
                    background: 'var(--accent-soft)',
                    padding: '7px 11px',
                    borderRadius: 14,
                  }}
                >
                  🎯 高频考点：{idiom.examTip}
                </div>
              ) : null}

              {idiom.collocation || idiom.distinction || idiom.exampleSentence ? (
                <div
                  style={{
                    width: '100%',
                    marginTop: 8,
                    textAlign: 'left',
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    background: 'var(--surface-elevated)',
                    padding: '9px 11px',
                    borderRadius: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    lineHeight: 1.5,
                  }}
                >
                  {idiom.collocation ? (
                    <div>
                      <strong style={{ color: 'var(--text)' }}>常见搭配：</strong>
                      {idiom.collocation}
                    </div>
                  ) : null}
                  {idiom.distinction ? (
                    <div>
                      <strong style={{ color: 'var(--text)' }}>相近区别：</strong>
                      {idiom.distinction}
                    </div>
                  ) : null}
                  {idiom.exampleSentence ? (
                    <div style={{ color: 'var(--text-muted)' }}>
                      <strong style={{ color: 'var(--text-secondary)' }}>语境：</strong>
                      {idiom.exampleSentence}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {siblings.length > 0 ? (
                <div style={{ width: '100%', marginTop: 11, textAlign: 'left' }} onClick={(e) => e.stopPropagation()}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
                    同组易混兄弟词（点击速比）：
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {siblings.map((sib) => {
                      const active = peekSibling?.id === sib.id;
                      return (
                        <button
                          key={sib.id}
                          type="button"
                          className={`chip ${active ? 'active' : ''}`}
                          style={{ padding: '4px 10px', fontSize: 12 }}
                          onClick={() => onSelectPeekSibling(active ? null : sib)}
                        >
                          {sib.word}
                        </button>
                      );
                    })}
                  </div>
                  {peekSibling ? (
                    <div
                      className="anim-pop"
                      style={{
                        marginTop: 7,
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        background: 'var(--surface-elevated)',
                        padding: '8px 10px',
                        borderRadius: 14,
                        lineHeight: 1.5,
                      }}
                    >
                      <strong style={{ color: 'var(--text)' }}>{peekSibling.word}：</strong>
                      {peekSibling.explanation}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {!flipped ? (
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ width: '100%', padding: '14px', fontSize: 16.5 }}
            onClick={() => {
              triggerHaptic('light');
              onSetFlipped(true);
            }}
          >
            翻转看答案与考点
          </button>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 9 }}>
            <button
              type="button"
              className="btn btn-pill tile-pressable"
              style={{
                background: 'rgba(255, 59, 48, 0.12)',
                color: 'var(--bad)',
                border: 'none',
                boxShadow: 'none',
                padding: '13px 8px',
                fontSize: 13.5,
              }}
              onClick={() => onCardDecision('wrong')}
            >
              忘了 · 回炉
            </button>
            <button
              type="button"
              className="btn btn-pill tile-pressable"
              style={{
                background: 'rgba(255, 159, 10, 0.14)',
                color: '#B45309',
                border: 'none',
                boxShadow: 'none',
                padding: '13px 8px',
                fontSize: 13.5,
              }}
              onClick={() => onCardDecision('fuzzy')}
            >
              有点模糊
            </button>
            <button
              type="button"
              className="btn btn-primary btn-pill tile-pressable"
              style={{
                position: 'relative',
                overflow: 'visible',
                padding: '13px 10px',
                fontSize: 14,
              }}
              onClick={() => onCardDecision('correct')}
            >
              秒懂 · 记住了
              {burstKey > 0 ? <ShatterBurst burstKey={burstKey} /> : null}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export interface IdiomInspectModalProps {
  idiom: IdiomEntry;
  progress: Record<string, IdiomMemoryState>;
  customIdioms: IdiomEntry[];
  hasContextMatch: boolean;
  hasConfusableMatch: boolean;
  soundEnabled: boolean;
  onClose: () => void;
  onSelectIdiom: (idiom: IdiomEntry) => void;
  onPracticeContext: (word: string) => void;
  onViewConfusable: (word: string) => void;
  onReviveIdiom: (id: string) => void;
  onRecordOutcome: (idiomId: string, outcome: IdiomReviewOutcome, sessionStreak: number, sourceMode?: 'quiz' | 'cards') => void;
  onDeleteCustomIdiom: (id: string) => void;
  onQuizGroup: (groupIndex: number) => void;
}

export const IdiomInspectModal: React.FC<IdiomInspectModalProps> = ({
  idiom,
  progress,
  customIdioms,
  hasContextMatch,
  hasConfusableMatch,
  soundEnabled,
  onClose,
  onSelectIdiom,
  onPracticeContext,
  onViewConfusable,
  onReviveIdiom,
  onRecordOutcome,
  onDeleteCustomIdiom,
  onQuizGroup,
}) => {
  const siblings = getSiblingIdioms(idiom, 6, customIdioms);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>{idiom.word}</span>
            {idiom.tone ? (
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: '2.5px 9px',
                  borderRadius: 999,
                  background: toneColors(idiom.tone).bg,
                  color: toneColors(idiom.tone).fg,
                }}
              >
                {idiom.tone}
              </span>
            ) : null}
          </div>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 8 }}>
          {idiom.isCustom ? '个人记忆清单 · 我的摘录' : `第${idiom.groupIndex}组 · ${idiom.groupTitle} / ${idiom.subGroup}`}
        </div>
        <div style={{ fontSize: 14.5, lineHeight: 1.7, color: 'var(--text)', background: 'var(--surface)', padding: '13px 14px', borderRadius: 18 }}>
          {idiom.explanation}
        </div>
        {idiom.examTip ? (
          <div style={{ marginTop: 9, fontSize: 12.5, fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-soft)', padding: '7px 11px', borderRadius: 14 }}>
            🎯 考点侧重：{idiom.examTip}
          </div>
        ) : null}

        {idiom.collocation || idiom.distinction || idiom.exampleSentence ? (
          <div
            style={{
              marginTop: 9,
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              background: 'var(--surface)',
              padding: '10px 12px',
              borderRadius: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 5,
              lineHeight: 1.5,
            }}
          >
            {idiom.collocation ? <div><strong style={{ color: 'var(--text)' }}>常见搭配：</strong>{idiom.collocation}</div> : null}
            {idiom.distinction ? <div><strong style={{ color: 'var(--text)' }}>相近区别：</strong>{idiom.distinction}</div> : null}
            {idiom.exampleSentence ? <div style={{ color: 'var(--text-muted)' }}><strong style={{ color: 'var(--text-secondary)' }}>短语境：</strong>{idiom.exampleSentence}</div> : null}
          </div>
        ) : null}

        {idiom.sourceRefs?.length ? (
          <details style={{ marginTop: 12, fontSize: 12, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
            <summary style={{ cursor: 'pointer', color: 'var(--accent)' }}>来源与复核</summary>
            {idiom.dictionaryExcerpts?.map((text, index) => <p key={index}>词典原文 {index + 1} · {text}</p>)}
            {idiom.sourceRefs.map((source) => <p key={source.label}>{source.label} · {source.location}</p>)}
            {idiom.review ? <p>复核日期 {idiom.review.checkedAt} · {idiom.review.revision}</p> : null}
          </details>
        ) : null}

        <div className="subject-options" style={{ marginTop: 12 }}>
          {hasContextMatch ? <button type="button" className="btn btn-primary btn-pill" onClick={() => onPracticeContext(idiom.word)}>练本词语境</button> : null}
          {hasConfusableMatch ? <button type="button" className="btn btn-tonal btn-pill" onClick={() => onViewConfusable(idiom.word)}>查看相关辨析</button> : null}
        </div>

        {siblings.length > 0 ? (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>
              {idiom.isCustom ? '我的其他词条' : idiom.relatedWords ? '相关词语' : '同组近义易混词'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {siblings.map((sib) => (
                <button key={sib.id} type="button" className="chip" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => onSelectIdiom(sib)}>
                  {sib.word}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 14 }}>
          {progress[idiom.id]?.slashed ? (
            <button type="button" className="btn btn-tonal btn-pill" onClick={() => { onReviveIdiom(idiom.id); onClose(); }}>
              复活加入复习
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ color: 'var(--good)' }}
              onClick={() => {
                playSlashSound(soundEnabled);
                onRecordOutcome(idiom.id, 'slash', 1, 'cards');
                onClose();
              }}
            >
              <Swords size={14} /> 标为已斩
            </button>
          )}
          {idiom.isCustom ? (
            <button
              type="button"
              className="btn btn-pill"
              style={{ color: 'var(--bad)', background: 'rgba(255,59,48,0.1)', border: 'none', boxShadow: 'none' }}
              onClick={() => {
                onDeleteCustomIdiom(idiom.id);
                onClose();
              }}
            >
              <Trash2 size={14} /> 删除此词条
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              onClick={() => {
                const gIdx = idiom.groupIndex;
                onClose();
                onQuizGroup(gIdx);
              }}
            >
              刷第{idiom.groupIndex}组
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
