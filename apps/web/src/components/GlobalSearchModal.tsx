import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Search, Sparkles, X } from 'lucide-react';
import {
  ANALOGY_DRILLS,
  COMMON_SENSE_DRILLS,
  CONFUSABLE_WORD_PAIRS,
  CORE_FORMULAS,
  DEFINITION_DRILLS,
  EXAM_TRAPS,
  FORMAL_TERM_PAIRS,
  IDIOM_CONTEXT_DRILLS,
  IdiomEntry,
  MistakeItem,
  POLITICAL_COMBO_DRILLS,
  POLITICAL_THEORY_CARDS,
  READING_FRAGMENT_DRILLS,
  SHENLUN_EXAM_REDLINES,
  getAllIdioms,
} from '@xingce/core';
import type { PracticeRoute } from '../pages/PracticeHome';
import { registerBackHandler, triggerHaptic } from '../utils/nativeBridge';

interface GlobalSearchModalProps {
  open: boolean;
  mistakes: MistakeItem[];
  customIdioms: IdiomEntry[];
  onClose: () => void;
  onNavigatePractice: (route: PracticeRoute) => void;
  onToggleTheme?: () => void;
  onOpenCheatsheet: () => void;
  onOpenFirstAid?: () => void;
  onJumpMistakes: (opts?: { mistakeId?: string; query?: string }) => void;
}

type SearchScope = 'all' | 'verbal' | 'judgment' | 'common_sense' | 'theory' | 'shenlun' | 'formula' | 'mistake';

interface SearchIndexEntry {
  key: string;
  scope: Exclude<SearchScope, 'all'>;
  badge: string;
  title: string;
  snippet: string;
  haystack: string;
  action: () => void;
}

const HOT_KEYWORDS = ['新质生产力', '容斥', '不以为然', '综合查一次', '十五五', '红线'];

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  mistakes,
  customIdioms,
  onClose,
  onNavigatePractice,
  onToggleTheme,
  onOpenCheatsheet,
  onOpenFirstAid,
  onJumpMistakes,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<SearchIndexEntry[]>([]);
  const activeIdxRef = useRef(0);

  useEffect(() => {
    setActiveIdx(0);
    activeIdxRef.current = 0;
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const list = resultsRef.current;
      if (list.length === 0) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = (activeIdxRef.current + 1) % list.length;
        activeIdxRef.current = next;
        setActiveIdx(next);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const next = (activeIdxRef.current - 1 + list.length) % list.length;
        activeIdxRef.current = next;
        setActiveIdx(next);
      } else if (e.key === 'Enter') {
        const picked = list[activeIdxRef.current];
        if (picked) {
          e.preventDefault();
          triggerHaptic('light');
          picked.action();
        }
      }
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

  const staticEntries = useMemo<SearchIndexEntry[]>(() => {
    const out: SearchIndexEntry[] = [];

    for (const c of POLITICAL_THEORY_CARDS) {
      out.push({
        key: `tc_${c.id}`,
        scope: 'theory',
        badge: `政治原文 · ${c.scope}`,
        title: c.title,
        snippet: c.plainExplain,
        haystack: `${c.title} ${c.scope} ${c.originalQuote} ${c.plainExplain}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'theory', initialCardId: c.id });
        },
      });
    }

    for (const q of POLITICAL_COMBO_DRILLS) {
      out.push({
        key: `tq_${q.id}`,
        scope: 'theory',
        badge: `组合判断 · ${q.topicTag}`,
        title: q.title,
        snippet: q.analysis,
        haystack: `${q.title} ${q.topicTag} ${q.stem} ${q.statements.map((s) => s.text).join(' ')} ${q.analysis}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'theory', initialSection: 'combo' });
        },
      });
    }

    for (const p of CONFUSABLE_WORD_PAIRS) {
      out.push({
        key: `cf_${p.id}`,
        scope: 'verbal',
        badge: '易混双胞胎',
        title: `${p.left} vs ${p.right}`,
        snippet: `${p.focus} · ${p.quickTip}`,
        haystack: `${p.left} ${p.right} ${p.focus} ${p.quickTip} ${p.miniExample}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'idioms', initialMode: 'confusable', initialConfusableQuery: p.left });
        },
      });
    }

    for (const w of getAllIdioms(customIdioms)) {
      out.push({
        key: `id_${w.id}`,
        scope: 'verbal',
        badge: w.isCustom ? '个人词条' : `成语 · ${w.groupTitle}`,
        title: w.word,
        snippet: `${w.explanation}${w.collocation ? ` · 搭配：${w.collocation}` : ''}`,
        haystack: `${w.word} ${w.explanation} ${w.collocation ?? ''} ${w.distinction ?? ''}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'idioms', initialMode: 'library', initialWordId: w.id });
        },
      });
    }

    for (const d of IDIOM_CONTEXT_DRILLS) {
      const answerText = d.options[d.answerIndex] ?? '';
      const words = answerText.split(/\s+/).filter(Boolean);
      out.push({
        key: `ctx_${d.id}`,
        scope: 'verbal',
        badge: `逻辑填空 · ${d.tag}`,
        title: answerText || d.tag,
        snippet: d.sentence,
        haystack: `${d.sentence} ${d.options.join(' ')} ${d.tag} ${d.analysis}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'idioms', initialMode: 'context', initialContextWords: words });
        },
      });
    }

    for (const r of READING_FRAGMENT_DRILLS) {
      const title = r.passage.slice(0, 28) + (r.passage.length > 28 ? '…' : '');
      out.push({
        key: `rd_${r.id}`,
        scope: 'verbal',
        badge: `片段阅读 · ${r.questionType}`,
        title,
        snippet: r.analysis,
        haystack: `${r.questionType} ${r.passage} ${r.options.join(' ')} ${r.analysis}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'idioms', initialMode: 'reading' });
        },
      });
    }

    for (const r of SHENLUN_EXAM_REDLINES) {
      out.push({
        key: `rl_${r.id}`,
        scope: 'shenlun',
        badge: `申论红线 · ${r.code}`,
        title: r.title,
        snippet: r.rule,
        haystack: `${r.code} ${r.title} ${r.rule} ${r.badSample} ${r.goodSample}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'shenlun', initialTab: 'redlines' });
        },
      });
    }

    for (const ft of FORMAL_TERM_PAIRS) {
      out.push({
        key: `ft_${ft.id}`,
        scope: 'shenlun',
        badge: `规范词 · ${ft.scene}`,
        title: `${ft.casual} → ${ft.formal}`,
        snippet: ft.formal,
        haystack: `${ft.casual} ${ft.formal} ${ft.scene}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'shenlun', initialTab: 'anhui' });
        },
      });
    }

    for (const f of CORE_FORMULAS) {
      out.push({
        key: `fm_${f.id}`,
        scope: 'formula',
        badge: `公式 · ${f.group}`,
        title: f.name,
        snippet: `${f.formula} · ${f.trick}`,
        haystack: `${f.name} ${f.group} ${f.formula} ${f.trick}`.toLowerCase(),
        action: () => {
          onClose();
          onOpenCheatsheet();
        },
      });
    }

    for (const t of EXAM_TRAPS) {
      out.push({
        key: `tr_${t.id}`,
        scope: 'formula',
        badge: `考场陷阱 · ${t.tag}`,
        title: t.title,
        snippet: t.detail,
        haystack: `${t.title} ${t.tag} ${t.detail}`.toLowerCase(),
        action: () => {
          onClose();
          onOpenCheatsheet();
        },
      });
    }

    for (const a of ANALOGY_DRILLS) {
      out.push({
        key: `ana_${a.id}`,
        scope: 'judgment',
        badge: `类比 · ${a.topic}`,
        title: a.stem,
        snippet: `${a.rule} · ${a.options[a.answerIndex]}`,
        haystack: `${a.stem} ${a.topic} ${a.rule} ${a.analysis} ${a.options[a.answerIndex]}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'judgment', initialMode: 'analogy' });
        },
      });
    }

    for (const d of DEFINITION_DRILLS) {
      out.push({
        key: `def_${d.id}`,
        scope: 'judgment',
        badge: '定义判断',
        title: d.term,
        snippet: d.keyElements,
        haystack: `${d.term} ${d.definition} ${d.keyElements} ${d.analysis}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'judgment', initialMode: 'definition' });
        },
      });
    }

    for (const cs of COMMON_SENSE_DRILLS) {
      out.push({
        key: `cs_${cs.id}`,
        scope: 'common_sense',
        badge: `常识 · ${cs.topic}`,
        title: cs.question,
        snippet: `${cs.rule} · ${cs.options[cs.answerIndex]}`,
        haystack: `${cs.topic} ${cs.question} ${cs.rule} ${cs.analysis} ${cs.options[cs.answerIndex]}`.toLowerCase(),
        action: () => {
          onClose();
          onNavigatePractice({ view: 'common_sense', initialTopic: cs.topic, initialDetailId: cs.id });
        },
      });
    }

    return out;
  }, [customIdioms, onClose, onNavigatePractice, onOpenCheatsheet]);

  const mistakeEntries = useMemo<SearchIndexEntry[]>(
    () =>
      mistakes.map((m) => ({
        key: `mk_${m.id}`,
        scope: 'mistake' as const,
        badge: `错题 · ${m.subTypeLabel}`,
        title: m.prompt,
        snippet: `参考：${m.expectedAnswer}${m.causeTag ? ` · 错因：${m.causeTag}` : ''}`,
        haystack: `${m.subTypeLabel} ${m.prompt} ${m.expectedAnswer} ${m.causeTag ?? ''} ${m.formula}`.toLowerCase(),
        action: () => {
          onClose();
          onJumpMistakes({ mistakeId: m.id, query: m.prompt.slice(0, 16) });
        },
      })),
    [mistakes, onClose, onJumpMistakes]
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const pool = [...mistakeEntries, ...staticEntries];
    const scored: { entry: SearchIndexEntry; rank: number }[] = [];
    for (const entry of pool) {
      if (scope !== 'all' && entry.scope !== scope) continue;
      if (!entry.haystack.includes(q)) continue;
      const lowerTitle = entry.title.toLowerCase();
      const rank = lowerTitle === q ? 0 : lowerTitle.startsWith(q) ? 1 : lowerTitle.includes(q) ? 2 : 3;
      scored.push({ entry, rank });
    }
    scored.sort((a, b) => a.rank - b.rank);
    return scored.slice(0, 30).map((s) => s.entry);
  }, [query, scope, mistakeEntries, staticEntries]);

  resultsRef.current = results;
  const clampedActiveIdx = results.length > 0 ? Math.min(activeIdx, results.length - 1) : 0;
  activeIdxRef.current = clampedActiveIdx;

  if (!open) return null;

  const scopes: { id: SearchScope; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: 'verbal', label: '成语/易混' },
    { id: 'judgment', label: '判断推理' },
    { id: 'common_sense', label: '常识判断' },
    { id: 'theory', label: '政治理论' },
    { id: 'shenlun', label: '申论宝库' },
    { id: 'formula', label: '公式/陷阱' },
    { id: 'mistake', label: '错题本' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-sheet"
        style={{ maxWidth: 680, maxHeight: '88vh', display: 'flex', flexDirection: 'column', gap: 10 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-grabber" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} color="var(--accent)" />
            <strong style={{ fontSize: 16 }}>全站跨科秒搜</strong>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 30, height: 30 }}
            onClick={onClose}
            aria-label="关闭搜索"
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: 14,
            padding: '8px 12px',
          }}
        >
          <Search size={15} color="var(--text-muted)" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜成语、政治原文、申论红线、数学母题、错题…"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              color: 'var(--text)',
              fontSize: 14,
            }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{ border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', padding: 2 }}
              aria-label="清空"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2, scrollbarWidth: 'none' }}>
          {scopes.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip ${scope === s.id ? 'chip--active' : ''}`}
              style={{ padding: '5px 10px', fontSize: 12, flexShrink: 0 }}
              onClick={() => {
                triggerHaptic('light');
                setScope(s.id);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 220 }}>
          {!query.trim() ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 2px' }}>
              <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 700 }}>
                极客快捷命令 · 直达核心能力
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[
                  { label: '逻辑填空刷小题', fn: () => onNavigatePractice({ view: 'idioms', initialMode: 'context' }) },
                  { label: '高频易混成语辨析', fn: () => onNavigatePractice({ view: 'idioms', initialMode: 'confusable' }) },
                  { label: '硬核小题实验室', fn: () => onNavigatePractice({ view: 'genesis_lab' }) },
                  { label: 'FSRS 抢救雷达', fn: () => onNavigatePractice({ view: 'cognitive_radar' }) },
                  ...(onOpenFirstAid ? [{ label: '考前 5 分钟急救包', fn: onOpenFirstAid }] : []),
                  ...(onToggleTheme ? [{ label: '切换深/浅主题', fn: onToggleTheme }] : []),
                ].map((cmd) => (
                  <button
                    key={cmd.label}
                    type="button"
                    className="chip active"
                    style={{ fontSize: 11, padding: '5px 10px' }}
                    onClick={() => {
                      onClose();
                      cmd.fn();
                    }}
                  >
                    {cmd.label}
                  </button>
                ))}
              </div>

              <div style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                热门检索词 · 点击直达对应知识点
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {HOT_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    className="chip"
                    style={{ fontSize: 12, padding: '6px 11px' }}
                    onClick={() => setQuery(kw)}
                  >
                    <BookOpen size={12} /> {kw}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                已就绪 {staticEntries.length + mistakeEntries.length} 条可检索知识（全离线毫秒响应）
              </div>
            </div>
          ) : results.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              未找到匹配「{query}」的条目，试试换个关键词或切换上方分类
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={item.key}
                type="button"
                onMouseEnter={() => {
                  activeIdxRef.current = idx;
                  setActiveIdx(idx);
                }}
                onClick={() => {
                  triggerHaptic('light');
                  item.action();
                }}
                style={{
                  textAlign: 'left',
                  background: 'var(--surface)',
                  border: idx === clampedActiveIdx ? '1px solid var(--accent)' : '1px solid var(--border)',
                  borderRadius: 14,
                  padding: '10px 12px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: 'var(--accent)',
                        background: 'var(--accent-soft)',
                        padding: '2px 7px',
                        borderRadius: 999,
                      }}
                    >
                      {item.badge}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{item.title}</span>
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      lineHeight: 1.4,
                      color: 'var(--text-secondary)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.snippet}
                  </div>
                </div>
                <ChevronRight size={15} color="var(--text-muted)" style={{ flexShrink: 0 }} />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
