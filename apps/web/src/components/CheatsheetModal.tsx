import React, { useEffect, useMemo, useState } from 'react';
import { Check, Flame, RotateCcw, Search, Star, X } from 'lucide-react';
import { CORE_FORMULAS, EXAM_TRAPS, PERCENT_FRACTIONS, POWER_TABLE, shuffleArray } from '@xingce/core';
import { registerBackHandler } from '../utils/nativeBridge';
import { SegmentedControl } from './SegmentedControl';

const PINS_KEY = 'xiaoan_cheatsheet_pins_v1';

function loadPinnedFormulaIds(): string[] {
  try {
    const raw = localStorage.getItem(PINS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

interface CheatsheetModalProps {
  open: boolean;
  pinnedFormulaIds?: string[];
  onTogglePinId?: (id: string) => void;
  onClose: () => void;
  onOpenFirstAid?: () => void;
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

export const CheatsheetModal: React.FC<CheatsheetModalProps> = ({
  open,
  pinnedFormulaIds,
  onTogglePinId,
  onClose,
  onOpenFirstAid,
}) => {
  const [tab, setTab] = useState<'flash' | 'pct' | 'pow' | 'formula' | 'traps'>('flash');
  const [deckKind, setDeckKind] = useState<'pct' | 'pow' | 'formula'>('pct');
  const [deck, setDeck] = useState<FlashCardItem[]>(() => buildFlashDeck('pct'));
  const [flipped, setFlipped] = useState(false);
  const [masteredCount, setMasteredCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [formulaGroup, setFormulaGroup] = useState<'全部' | '已置顶' | '基期与现期' | '增长量与增长率' | '比重与平均数' | '和差与综合' | '数量母题'>('全部');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() =>
    pinnedFormulaIds && pinnedFormulaIds.length > 0 ? pinnedFormulaIds : loadPinnedFormulaIds()
  );

  useEffect(() => {
    if (pinnedFormulaIds) {
      setPinnedIds(pinnedFormulaIds);
    }
  }, [pinnedFormulaIds]);

  const togglePin = (id: string) => {
    onTogglePinId?.(id);
    setPinnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem(PINS_KEY, JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });
  };

  const totalInitial = useMemo(() => {
    if (deckKind === 'pct') return PERCENT_FRACTIONS.length;
    if (deckKind === 'formula') return CORE_FORMULAS.length;
    return POWER_TABLE.filter((p) => (p.base >= 11 && p.base <= 25) || (p.base >= 3 && p.base <= 11 && p.cube !== null)).length;
  }, [deckKind]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      onClose();
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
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
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="高频速查与闪卡" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: '-0.02em' }}>高频速查与闪卡</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>3D 抽背 · 百化分 · 数量母题 · 全局秒搜</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {onOpenFirstAid ? (
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ fontSize: 12, padding: '6px 10px' }}
                onClick={onOpenFirstAid}
              >
                <Flame size={13} /> 考前急救包
              </button>
            ) : null}
            <button type="button" className="btn btn-icon" style={{ width: 32, height: 32 }} onClick={onClose} aria-label="关闭速查">
              <X size={15} />
            </button>
          </div>
        </div>

        <SegmentedControl
          value={tab}
          onChange={setTab}
          style={{ marginBottom: tab === 'flash' ? 16 : 10 }}
          options={[
            { id: 'flash', label: '闪卡' },
            { id: 'pct', label: '百化分' },
            { id: 'pow', label: '平方' },
            { id: 'formula', label: '公式' },
            { id: 'traps', label: '避坑' },
          ]}
        />

        {tab !== 'flash' ? (
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <Search
              size={14}
              color="var(--text-muted)"
              style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              className="input-field"
              style={{ paddingLeft: 34, fontSize: 13 }}
              placeholder="秒搜公式 / 数量母题 / 百化分 / 避坑关键词"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        ) : null}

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
                <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--good)' }}>本组全部秒记通关！</div>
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
            {PERCENT_FRACTIONS.filter((item) => {
              const q = searchQuery.trim();
              return !q || item.fraction.includes(q) || item.percent.includes(q) || (item.note ?? '').includes(q);
            }).map((item) => (
              <div
                key={item.fraction}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '9px 11px',
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--accent)' }}>{item.fraction}</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{item.percent}</div>
              </div>
            ))}
          </div>
        )}

        {tab === 'pow' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }} className="tabular">
            {POWER_TABLE.filter((p) => p.base >= 11 || p.cube !== null).filter((item) => {
              const q = searchQuery.trim();
              return !q || String(item.base).includes(q) || String(item.square).includes(q) || (item.cube !== null && String(item.cube).includes(q));
            }).map((item) => (
              <div
                key={item.base}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 14,
                  padding: '9px 11px',
                  border: '0.5px solid var(--border)',
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>
                  {item.base}² = {item.square}
                </div>
                {item.cube !== null ? (
                  <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 2 }}>
                    {item.base}³ = {item.cube}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}

        {tab === 'formula' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="pill-scroll">
              {(['全部', '已置顶', '数量母题', '基期与现期', '增长量与增长率', '比重与平均数', '和差与综合'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip ${formulaGroup === g ? 'active' : ''}`}
                  style={{ padding: '5px 10px', fontSize: 11 }}
                  onClick={() => setFormulaGroup(g)}
                >
                  {g === '已置顶' ? `已置顶(${pinnedIds.length})` : g}
                </button>
              ))}
            </div>
            {CORE_FORMULAS.filter((f) => {
              const q = searchQuery.trim();
              const matchQ = !q || f.name.includes(q) || f.formula.includes(q) || f.trick.includes(q) || f.group.includes(q);
              const matchG =
                formulaGroup === '全部' ||
                (formulaGroup === '已置顶' ? pinnedIds.includes(f.id) : f.group === formulaGroup);
              return matchQ && matchG;
            })
              .slice()
              .sort((a, b) => Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id)))
              .map((f) => {
                const pinned = pinnedIds.includes(f.id);
                return (
                  <div
                    key={f.id}
                    style={{
                      background: 'var(--surface)',
                      borderRadius: 18,
                      padding: 14,
                      border: pinned ? '1px solid rgba(0, 122, 255, 0.35)' : '0.5px solid var(--border)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4, gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{f.name}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span style={{ fontSize: 11, color: 'var(--accent)', fontWeight: 600 }}>{f.group}</span>
                        <button
                          type="button"
                          className="btn btn-icon"
                          style={{ width: 26, height: 26, color: pinned ? '#F59E0B' : 'var(--text-muted)' }}
                          onClick={() => togglePin(f.id)}
                          title={pinned ? '取消置顶' : '置顶该公式'}
                        >
                          <Star size={13} fill={pinned ? '#F59E0B' : 'none'} />
                        </button>
                      </div>
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 5 }}>{f.formula}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{f.trick}</div>
                  </div>
                );
              })}
          </div>
        )}

        {tab === 'traps' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
            {EXAM_TRAPS.filter((t) => {
              const q = searchQuery.trim();
              return !q || t.title.includes(q) || t.detail.includes(q) || t.tag.includes(q);
            }).map((t) => (
              <div
                key={t.id}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 18,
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
