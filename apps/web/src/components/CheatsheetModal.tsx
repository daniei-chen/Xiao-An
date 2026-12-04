import React, { useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import { CORE_FORMULAS, EXAM_TRAPS, PERCENT_FRACTIONS, POWER_TABLE, shuffleArray } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';
import { SegmentedControl } from './SegmentedControl';

interface CheatsheetModalProps {
  open: boolean;
  onClose: () => void;
}

interface FlashCardItem {
  id: string;
  tag: string;
  front: string;
  frontSub: string;
  backMain: string;
  backTip: string;
}

function buildFlashDeck(kind: 'pct' | 'pow' | 'formula'): FlashCardItem[] {
  if (kind === 'pct') {
    return shuffleArray(
      PERCENT_FRACTIONS.map((p) => {
        const askFrac = Math.random() < 0.5;
        const denomNum = Number(p.fraction.split('/')[1] || 0);
        const isUnit = p.fraction.startsWith('1/');
        return {
          id: p.fraction,
          tag: '百化分抽背',
          front: askFrac ? p.percent : p.fraction,
          frontSub: askFrac ? '对应哪个常见分数？' : '等于百分之多少？',
          backMain: `${p.fraction}  ≈  ${p.percent}`,
          backTip:
            isUnit && denomNum > 1
              ? `增长量速算：正增长 ÷ ${denomNum + 1}，负增长 ÷ ${denomNum - 1}${
                  p.note ? ` · ${p.note}` : ''
                }`
              : p.note ?? '资料分析高频特征数字',
        };
      })
    );
  }
  if (kind === 'pow') {
    const items = POWER_TABLE.filter((p) => (p.base >= 11 && p.base <= 25) || (p.base >= 3 && p.base <= 11 && p.cube !== null));
    return shuffleArray(
      items.map((p) => {
        const askCube = p.cube !== null && p.base <= 11;
        return {
          id: `${p.base}-${askCube ? 'c' : 's'}`,
          tag: askCube ? '立方抽背' : '平方抽背',
          front: askCube ? `${p.base}³` : `${p.base}²`,
          frontSub: '点击卡片翻转核对',
          backMain: `${askCube ? p.cube : p.square}`,
          backTip: p.cube !== null ? `${p.base}² = ${p.square} · ${p.base}³ = ${p.cube}` : `记忆锚点：${p.base} × ${p.base} = ${p.square}`,
        };
      })
    );
  }
  return shuffleArray(
    CORE_FORMULAS.map((f) => ({
      id: f.id,
      tag: f.group,
      front: f.name,
      frontSub: '先在脑中默念公式与口诀',
      backMain: f.formula,
      backTip: f.trick,
    }))
  );
}

export const CheatsheetModal: React.FC<CheatsheetModalProps> = ({ open, onClose }) => {
  const [tab, setTab] = useState<'flash' | 'pct' | 'pow' | 'formula' | 'traps'>('flash');
  const [deckKind, setDeckKind] = useState<'pct' | 'pow' | 'formula'>('pct');
  const [deck, setDeck] = useState<FlashCardItem[]>(() => buildFlashDeck('pct'));
  const [flipped, setFlipped] = useState(false);
  const [masteredCount, setMasteredCount] = useState(0);

  const totalInitial = useMemo(() => {
    if (deckKind === 'pct') return PERCENT_FRACTIONS.length;
    if (deckKind === 'formula') return CORE_FORMULAS.length;
    return POWER_TABLE.filter((p) => (p.base >= 11 && p.base <= 25) || (p.base >= 3 && p.base <= 11 && p.cube !== null)).length;
  }, [deckKind]);

  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      onClose();
      return true;
    });
  }, [open, onClose]);

  if (!open) return null;

  const resetDeck = (kind: 'pct' | 'pow' | 'formula') => {
    setDeckKind(kind);
    setDeck(buildFlashDeck(kind));
    setFlipped(false);
    setMasteredCount(0);
  };

  const currentCard = deck[0];

  const handleCardAction = (known: boolean) => {
    if (!currentCard) return;
    setFlipped(false);
    window.setTimeout(() => {
      if (known) {
        setMasteredCount((c) => c + 1);
        setDeck((prev) => prev.slice(1));
      } else {
        setDeck((prev) => [...prev.slice(1), prev[0]]);
      }
    }, 140);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>高频速查与闪卡</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>3D 抽背 · 百化分 · 平方立方 · 核心公式</div>
          </div>
          <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          style={{ marginBottom: 16 }}
          options={[
            { id: 'flash', label: '闪卡' },
            { id: 'pct', label: '百化分' },
            { id: 'pow', label: '平方' },
            { id: 'formula', label: '公式' },
            { id: 'traps', label: '避坑' },
          ]}
        />

        {tab === 'flash' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 6 }}>
                {(
                  [
                    { id: 'pct', label: '百化分' },
                    { id: 'pow', label: '平方立方' },
                    { id: 'formula', label: '核心公式' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={`chip ${deckKind === d.id ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                    onClick={() => resetDeck(d.id)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
              <span className="tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
                已秒记 {masteredCount}/{totalInitial}
              </span>
            </div>

            {currentCard ? (
              <>
                <div className="flip-scene" onClick={() => setFlipped((f) => !f)}>
                  <div className={`flip-card ${flipped ? 'flipped' : ''}`}>
                    <div className="flip-face flip-face--front">
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          color: 'var(--accent)',
                          background: 'var(--accent-soft)',
                          padding: '3px 10px',
                          borderRadius: 999,
                          marginBottom: 14,
                        }}
                      >
                        {currentCard.tag}
                      </span>
                      <div
                        className="tabular"
                        style={{
                          fontSize: currentCard.front.length > 6 ? 26 : 42,
                          fontWeight: 800,
                          letterSpacing: '-0.03em',
                        }}
                      >
                        {currentCard.front}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 12 }}>
                        {currentCard.frontSub} · 轻触翻转
                      </div>
                    </div>

                    <div className="flip-face flip-face--back">
                      <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--accent)', marginBottom: 10 }}>
                        答案与速算口诀
                      </span>
                      <div
                        className="tabular"
                        style={{
                          fontSize: currentCard.backMain.length > 14 ? 19 : 30,
                          fontWeight: 800,
                          color: 'var(--accent)',
                          letterSpacing: '-0.02em',
                        }}
                      >
                        {currentCard.backMain}
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 12, lineHeight: 1.5 }}>
                        {currentCard.backTip}
                      </div>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-tonal btn-pill"
                    onClick={() => handleCardAction(false)}
                  >
                    <RotateCcw size={14} /> 放回再背
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-pill"
                    onClick={() => handleCardAction(true)}
                  >
                    <Check size={15} /> 已秒记
                  </button>
                </div>
              </>
            ) : (
              <div className="card" style={{ textAlign: 'center', padding: '32px 18px' }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--good)' }}>本组全部秒记通关！</div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 6 }}>
                  数资敏感度 +1，可以换一组或重新洗牌巩固
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-pill"
                  style={{ marginTop: 16 }}
                  onClick={() => resetDeck(deckKind)}
                >
                  <RotateCcw size={14} /> 再来一轮
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'pct' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
            {PERCENT_FRACTIONS.map((item) => (
              <div
                key={item.fraction}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '9px 11px',
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--accent)' }}>{item.fraction}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{item.percent}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'pow' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
            {POWER_TABLE.filter((p) => p.base >= 11 || p.cube !== null).map((item) => (
              <div
                key={item.base}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '9px 11px',
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                  {item.base}² = {item.square}
                </div>
                {item.cube !== null ? (
                  <div style={{ fontSize: 11.5, color: 'var(--accent)', marginTop: 2 }}>
                    {item.base}³ = {item.cube}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {tab === 'formula' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {CORE_FORMULAS.map((f) => (
              <div
                key={f.id}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 16,
                  padding: 14,
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, fontSize: 14.5 }}>{f.name}</span>
                  <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>{f.group}</span>
                </div>
                <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 5 }}>{f.formula}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{f.trick}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'traps' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {EXAM_TRAPS.map((t) => (
              <div
                key={t.id}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 16,
                  padding: 13,
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{t.title}</span>
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 700,
                      color: 'var(--accent)',
                      background: 'var(--accent-soft)',
                      padding: '2.5px 8px',
                      borderRadius: 999,
                    }}
                  >
                    {t.tag}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{t.detail}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
