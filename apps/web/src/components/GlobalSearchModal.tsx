import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookmarkPlus, BookOpen, Check, ChevronRight, Eye, Search, Sparkles, X } from 'lucide-react';
import type { IdiomEntry, MistakeItem } from '@xingce/core';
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
  onOpenReflexSprint?: () => void;
  onOpenRadio?: () => void;
  onOpenPersonalCards?: () => void;
  onOpenReviewCause?: () => void;
  onJumpMistakes: (opts?: { mistakeId?: string; query?: string }) => void;
  onSaveMemoryCard?: (card: { front: string; back: string; tag: string; deck?: string; source?: string }) => void;
}

type SearchScope = 'all' | 'verbal' | 'judgment' | 'common_sense' | 'theory' | 'shenlun' | 'formula' | 'mistake';

type SearchActionSpec =
  | { kind: 'cheatsheet' }
  | { kind: 'route'; route: PracticeRoute }
  | { kind: 'mistake'; mistakeId: string; query: string };

interface CompiledRawEntry {
  k: string;
  s: Exclude<SearchScope, 'all' | 'mistake'>;
  b: string;
  t: string;
  n: string;
  h: string;
  a: { kind: 'cheatsheet' } | { kind: 'route'; route: PracticeRoute };
}

interface SearchIndexEntry {
  key: string;
  scope: Exclude<SearchScope, 'all'>;
  badge: string;
  title: string;
  snippet: string;
  haystack: string;
  actionSpec: SearchActionSpec;
}

const HOT_KEYWORDS = ['新质生产力', '容斥', '不以为然', '综合查一次', '十五五', '红线'];
const SEARCH_HISTORY_KEY = 'xiaoan_search_history_v1';

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveSearchHistoryItem(list: string[], q: string): string[] {
  const clean = q.trim();
  if (!clean || clean.length < 2) return list;
  const next = [clean, ...list.filter((x) => x !== clean)].slice(0, 8);
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function renderHighlighted(text: string, q: string): React.ReactNode {
  const cleanQ = q.trim();
  if (!cleanQ) return text;
  const lowerText = text.toLowerCase();
  const idx = lowerText.indexOf(cleanQ.toLowerCase());
  if (idx === -1) return text;
  const before = text.slice(0, idx);
  const hit = text.slice(idx, idx + cleanQ.length);
  const after = text.slice(idx + cleanQ.length);
  return (
    <>
      {before}
      <mark style={{ background: 'rgba(255, 204, 0, 0.35)', color: 'inherit', borderRadius: 6, padding: '0 2px' }}>
        {hit}
      </mark>
      {after}
    </>
  );
}

function matchesQueryExtended(haystack: string, q: string): boolean {
  const terms = q.split(/\s+/).filter(Boolean);
  if (terms.length > 1) {
    return terms.every((t) => haystack.includes(t));
  }
  if (haystack.includes(q)) return true;
  if (/^[a-z0-9]{2,10}$/.test(q)) {
    const asciiOnly = haystack.replace(/[^a-z0-9\s]/g, ' ');
    const words = asciiOnly.split(/\s+/).filter(Boolean);
    const initials = words.map((w) => w[0]).join('');
    if (initials.includes(q)) return true;
  }
  return false;
}

type SubShardKey =
  | 'formula'
  | 'shenlun'
  | 'theory'
  | 'judgment'
  | 'common_sense'
  | 'verbal_words'
  | 'verbal_context';

const SUB_SHARD_KEYS: readonly SubShardKey[] = [
  'formula',
  'shenlun',
  'theory',
  'judgment',
  'common_sense',
  'verbal_words',
  'verbal_context',
];

const SHARD_LOADERS: Record<SubShardKey, () => Promise<unknown>> = {
  verbal_words: () => import('../data/searchIndex.verbal_words.generated.json'),
  verbal_context: () => import('../data/searchIndex.verbal_context.generated.json'),
  judgment: () => import('../data/searchIndex.judgment.generated.json'),
  common_sense: () => import('../data/searchIndex.common_sense.generated.json'),
  theory: () => import('../data/searchIndex.theory.generated.json'),
  shenlun: () => import('../data/searchIndex.shenlun.generated.json'),
  formula: () => import('../data/searchIndex.formula.generated.json'),
};

const shardCache = new Map<SubShardKey, SearchIndexEntry[]>();
const shardPromises = new Map<SubShardKey, Promise<SearchIndexEntry[]>>();

function hydrateCompiled(rawEntries: CompiledRawEntry[]): SearchIndexEntry[] {
  return rawEntries.map((e) => ({
    key: e.k,
    scope: e.s,
    badge: e.b,
    title: e.t,
    snippet: e.n,
    haystack: `${e.b} ${e.t} ${e.n} ${e.h}`.toLowerCase(),
    actionSpec: e.a,
  }));
}

function getAllCachedCompiledEntries(): SearchIndexEntry[] {
  const out: SearchIndexEntry[] = [];
  for (const sc of SUB_SHARD_KEYS) {
    const list = shardCache.get(sc);
    if (list) out.push(...list);
  }
  return out;
}

function loadSearchShard(sc: SubShardKey): Promise<SearchIndexEntry[]> {
  const hit = shardCache.get(sc);
  if (hit) return Promise.resolve(hit);
  let p = shardPromises.get(sc);
  if (!p) {
    p = SHARD_LOADERS[sc]()
      .then((rawMod) => {
        const mod = rawMod as { default?: { entries: CompiledRawEntry[] }; entries?: CompiledRawEntry[] };
        const payload = (mod.default ?? mod) as { entries: CompiledRawEntry[] };
        const hydrated = hydrateCompiled(payload.entries);
        shardCache.set(sc, hydrated);
        return hydrated;
      })
      .catch((err) => {
        shardPromises.delete(sc);
        throw err;
      });
    shardPromises.set(sc, p);
  }
  return p;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  mistakes,
  customIdioms,
  onClose,
  onNavigatePractice,
  onToggleTheme,
  onOpenCheatsheet,
  onOpenFirstAid,
  onOpenReflexSprint,
  onOpenRadio,
  onOpenPersonalCards,
  onOpenReviewCause,
  onJumpMistakes,
  onSaveMemoryCard,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Set<string>>(() => new Set());
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory());
  const [compiledEntries, setCompiledEntries] = useState<SearchIndexEntry[]>(() => getAllCachedCompiledEntries());
  const [indexLoading, setIndexLoading] = useState<boolean>(() => shardCache.size < SUB_SHARD_KEYS.length);
  const [loadedShardCount, setLoadedShardCount] = useState<number>(() => shardCache.size);
  const [neededShardCount, setNeededShardCount] = useState<number>(SUB_SHARD_KEYS.length);
  const [shardFailedCount, setShardFailedCount] = useState<number>(0);
  const [reloadTick, setReloadTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<SearchIndexEntry[]>([]);
  const queryRef = useRef('');
  queryRef.current = query;
  const commandEntriesRef = useRef<{ id: string; title: string; subtitle: string; run: () => void }[]>([]);
  const activeIdxRef = useRef(0);

  const runAction = (spec: SearchActionSpec) => {
    setHistory((prev) => saveSearchHistoryItem(prev, query));
    onClose();
    if (spec.kind === 'cheatsheet') {
      onOpenCheatsheet();
      return;
    }
    if (spec.kind === 'mistake') {
      onJumpMistakes({ mistakeId: spec.mistakeId, query: spec.query });
      return;
    }
    onNavigatePractice(spec.route);
  };
  const runActionRef = useRef(runAction);
  runActionRef.current = runAction;

  useEffect(() => {
    setActiveIdx(0);
    activeIdxRef.current = 0;
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const needed: SubShardKey[] =
      scope === 'all'
        ? [...SUB_SHARD_KEYS]
        : scope === 'mistake'
          ? []
          : scope === 'verbal'
            ? ['verbal_words', 'verbal_context']
            : [scope];
    const missing = needed.filter((sc) => !shardCache.has(sc));
    const readyCount = needed.length - missing.length;
    setNeededShardCount(needed.length);
    setLoadedShardCount(readyCount);
    setShardFailedCount(0);
    setCompiledEntries(getAllCachedCompiledEntries());

    if (missing.length === 0) {
      setIndexLoading(false);
    } else {
      setIndexLoading(true);
      let done = readyCount;
      let failed = 0;
      let settled = 0;
      missing.forEach((sc) => {
        void loadSearchShard(sc)
          .then(() => {
            if (!active) return;
            done += 1;
            settled += 1;
            setLoadedShardCount(done);
            setCompiledEntries(getAllCachedCompiledEntries());
            if (settled >= missing.length) setIndexLoading(false);
          })
          .catch(() => {
            if (!active) return;
            failed += 1;
            settled += 1;
            setShardFailedCount(failed);
            if (settled >= missing.length) setIndexLoading(false);
          });
      });
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [open, scope, reloadTick]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const isCmdMode = queryRef.current.trim().startsWith('>');
      if (isCmdMode) {
        const cmds = commandEntriesRef.current;
        if (cmds.length === 0) return;
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const next = (activeIdxRef.current + 1) % cmds.length;
          activeIdxRef.current = next;
          setActiveIdx(next);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          const next = (activeIdxRef.current - 1 + cmds.length) % cmds.length;
          activeIdxRef.current = next;
          setActiveIdx(next);
        } else if (e.key === 'Enter') {
          const pickedCmd = cmds[Math.min(activeIdxRef.current, cmds.length - 1)];
          if (pickedCmd) {
            e.preventDefault();
            triggerHaptic('light');
            onClose();
            pickedCmd.run();
          }
        }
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
          runActionRef.current(picked.actionSpec);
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

  const customIdiomEntries = useMemo<SearchIndexEntry[]>(
    () =>
      customIdioms.map((w) => ({
        key: `cid_${w.id}`,
        scope: 'verbal' as const,
        badge: '个人词条',
        title: w.word,
        snippet: `${w.explanation}${w.collocation ? ` · 搭配：${w.collocation}` : ''}`,
        haystack: `${w.word} ${w.explanation} ${w.collocation ?? ''} ${w.distinction ?? ''}`.toLowerCase(),
        actionSpec: {
          kind: 'route',
          route: { view: 'idioms', initialMode: 'library', initialWordId: w.id },
        },
      })),
    [customIdioms]
  );

  const mistakeEntries = useMemo<SearchIndexEntry[]>(
    () =>
      mistakes.map((m) => ({
        key: `mk_${m.id}`,
        scope: 'mistake' as const,
        badge: `错题 · ${m.subTypeLabel}`,
        title: m.prompt,
        snippet: `参考：${m.expectedAnswer}${m.causeTag ? ` · 错因：${m.causeTag}` : ''}`,
        haystack: `${m.subTypeLabel} ${m.prompt} ${m.expectedAnswer} ${m.causeTag ?? ''} ${m.formula}`.toLowerCase(),
        actionSpec: {
          kind: 'mistake',
          mistakeId: m.id,
          query: m.prompt.slice(0, 16),
        },
      })),
    [mistakes]
  );

  const commandEntries = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed.startsWith('>')) return [];
    const filter = trimmed.slice(1).trim().toLowerCase();
    const list: Array<{ id: string; title: string; subtitle: string; run: () => void }> = [
      ...(onOpenReflexSprint
        ? [
            {
              id: 'cmd_sprint',
              title: '⚡ 60 秒条件反射极限冲刺',
              subtitle: '混刷精题极限手速计时挑战 + PB 战绩记录',
              run: () => onOpenReflexSprint(),
            },
          ]
        : []),
      {
        id: 'cmd_radar',
        title: '📡 FSRS 临界抢救雷达',
        subtitle: '打开今日黄金通路、7 日负荷预测与全科曲线',
        run: () => onNavigatePractice({ view: 'cognitive_radar' }),
      },
      ...(onOpenRadio
        ? [
            {
              id: 'cmd_radio',
              title: '🎧 打开离线公考电台（8 频道）',
              subtitle: '含红牌错因台、私人卡组精选台与断点续听',
              run: () => onOpenRadio(),
            },
          ]
        : []),
      ...(onOpenPersonalCards
        ? [
            {
              id: 'cmd_cards',
              title: '🗂️ 私人记忆卡健康度与 4 选 1 自测',
              subtitle: '查看卡组健康度、合并重复卡或直接自测',
              run: () => onOpenPersonalCards(),
            },
          ]
        : []),
      ...(onOpenReviewCause
        ? [
            {
              id: 'cmd_cause',
              title: '🎯 错因靶向歼灭复盘',
              subtitle: '按错因 Top 6 一键重刷同类错题',
              run: () => onOpenReviewCause(),
            },
          ]
        : []),
      {
        id: 'cmd_cheatsheet',
        title: '📐 速算百化分与公式速查表',
        subtitle: '全局浮层秒开核心计算公式与换算表',
        run: () => onOpenCheatsheet(),
      },
      ...(onOpenFirstAid
        ? [
            {
              id: 'cmd_firstaid',
              title: '🧰 考前 5 分钟急救包',
              subtitle: '高速过一遍最核心坑点与提神公式',
              run: () => onOpenFirstAid(),
            },
          ]
        : []),
      ...(onToggleTheme
        ? [
            {
              id: 'cmd_theme',
              title: '🌓 切换深色 / 浅色外观',
              subtitle: '即时切换阅读与夜间护眼模式',
              run: () => onToggleTheme(),
            },
          ]
        : []),
    ];
    if (!filter) return list;
    return list.filter(
      (c) => c.title.toLowerCase().includes(filter) || c.subtitle.toLowerCase().includes(filter)
    );
  }, [
    query,
    onOpenReflexSprint,
    onNavigatePractice,
    onOpenRadio,
    onOpenPersonalCards,
    onOpenReviewCause,
    onOpenCheatsheet,
    onOpenFirstAid,
    onToggleTheme,
  ]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.startsWith('>')) return [];
    const pool = [...mistakeEntries, ...customIdiomEntries, ...compiledEntries];
    const scored: { entry: SearchIndexEntry; rank: number }[] = [];
    for (const entry of pool) {
      if (scope !== 'all' && entry.scope !== scope) continue;
      if (!matchesQueryExtended(entry.haystack, q)) continue;
      const lowerTitle = entry.title.toLowerCase();
      const rank = lowerTitle === q ? 0 : lowerTitle.startsWith(q) ? 1 : lowerTitle.includes(q) ? 2 : 3;
      scored.push({ entry, rank });
    }
    scored.sort((a, b) => a.rank - b.rank);
    return scored.slice(0, 30).map((s) => s.entry);
  }, [query, scope, mistakeEntries, customIdiomEntries, compiledEntries]);

  resultsRef.current = results;
  commandEntriesRef.current = commandEntries;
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

  const totalReadyCount = compiledEntries.length + customIdiomEntries.length + mistakeEntries.length;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="全站检索" onClick={onClose}>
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
            placeholder="搜知识/错题，或输入 > 打开快捷指令面板…"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              color: 'var(--text)',
              fontSize: 14,
            }}
          />
          {!query.startsWith('>') ? (
            <button
              type="button"
              className="chip"
              style={{ fontSize: 11, padding: '3px 8px', flexShrink: 0 }}
              onClick={() => {
                triggerHaptic('light');
                setQuery('>');
                inputRef.current?.focus();
              }}
            >
              ⚡ 指令
            </button>
          ) : null}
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

        {(indexLoading && neededShardCount > 0) || shardFailedCount > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11.5, color: shardFailedCount > 0 ? 'var(--warn)' : 'var(--text-muted)', padding: '2px 2px 0' }}>
            <span>
              {shardFailedCount > 0
                ? `${shardFailedCount} 份索引分片加载受阻（已就绪 ${totalReadyCount} 条可先检索）`
                : `正在载入学科索引 (${loadedShardCount}/${neededShardCount})…`}
            </span>
            {shardFailedCount > 0 ? (
              <button
                type="button"
                className="chip"
                style={{ fontSize: 11, padding: '2px 8px' }}
                onClick={() => setReloadTick((t) => t + 1)}
              >
                重试加载
              </button>
            ) : null}
          </div>
        ) : null}

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, minHeight: 220 }}>
          {query.trim().startsWith('>') ? (
            commandEntries.length === 0 ? (
              <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                未匹配到快捷指令，试试删掉筛选词看全部指令
              </div>
            ) : (
              commandEntries.map((cmd, idx) => {
                const clampedCmdIdx = Math.min(activeIdx, commandEntries.length - 1);
                return (
                <button
                  key={cmd.id}
                  type="button"
                  className="btn"
                  onMouseEnter={() => {
                    activeIdxRef.current = idx;
                    setActiveIdx(idx);
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    onClose();
                    cmd.run();
                  }}
                  style={{
                    justifyContent: 'space-between',
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: 'var(--surface)',
                    border: idx === clampedCmdIdx ? '1px solid var(--accent)' : '1px solid var(--border)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 2,
                  }}
                >
                  <strong style={{ fontSize: 13, color: 'var(--text)' }}>{cmd.title}</strong>
                  <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{cmd.subtitle}</span>
                </button>
                );
              })
            )
          ) : !query.trim() ? (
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
                  ...(onOpenReflexSprint ? [{ label: '60 秒条件反射冲刺', fn: onOpenReflexSprint }] : []),
                  ...(onOpenRadio ? [{ label: '8 频道离线电台', fn: onOpenRadio }] : []),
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
              {history.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>最近搜索历史</span>
                    <button
                      type="button"
                      className="chip"
                      style={{ fontSize: 11, padding: '2px 8px' }}
                      onClick={() => {
                        setHistory([]);
                        try {
                          localStorage.removeItem(SEARCH_HISTORY_KEY);
                        } catch {
                          // ignore
                        }
                      }}
                    >
                      清空历史
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {history.map((h) => (
                      <button
                        key={h}
                        type="button"
                        className="chip"
                        style={{ fontSize: 12, padding: '4px 10px' }}
                        onClick={() => setQuery(h)}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                {indexLoading
                  ? '离线索引加载中…'
                  : `已就绪 ${totalReadyCount} 条可检索知识（预编译离线索引 · 毫秒响应）`}
              </div>
            </div>
          ) : indexLoading && compiledEntries.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              正在载入离线索引…
            </div>
          ) : results.length === 0 ? (
            <div style={{ padding: '28px 12px', textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              未找到匹配「{query}」的条目，试试换个关键词或切换上方分类
            </div>
          ) : (
            results.map((item, idx) => {
              const isPreviewOpen = expandedKey === item.key;
              return (
                <div
                  key={item.key}
                  onMouseEnter={() => {
                    activeIdxRef.current = idx;
                    setActiveIdx(idx);
                  }}
                  style={{
                    background: 'var(--surface)',
                    border: idx === clampedActiveIdx ? '1px solid var(--accent)' : '1px solid var(--border)',
                    borderRadius: 14,
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        runAction(item.actionSpec);
                      }}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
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
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)' }}>{renderHighlighted(item.title, query)}</span>
                      </div>
                      {!isPreviewOpen ? (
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
                          {renderHighlighted(item.snippet, query)}
                        </div>
                      ) : null}
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      {onSaveMemoryCard ? (
                        <button
                          type="button"
                          className={`chip ${savedKeys.has(item.key) ? 'chip--active' : ''}`}
                          style={{ fontSize: 11, padding: '3px 7px', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                          disabled={savedKeys.has(item.key)}
                          title={savedKeys.has(item.key) ? '已收进记忆卡' : '一键收进记忆卡'}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic('success');
                            setSavedKeys((prev) => new Set(prev).add(item.key));
                            onSaveMemoryCard({
                              front: `[${item.badge}] ${item.title}`.slice(0, 220),
                              back: item.snippet.slice(0, 560),
                              tag: item.badge || '全站检索',
                              deck: '检索速收',
                              source: `搜索:${item.key}`,
                            });
                          }}
                        >
                          {savedKeys.has(item.key) ? <Check size={11} /> : <BookmarkPlus size={11} />}
                          {savedKeys.has(item.key) ? '已收' : '收卡'}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className={`chip ${isPreviewOpen ? 'chip--active' : ''}`}
                        style={{ fontSize: 11, padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                        aria-expanded={isPreviewOpen}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('light');
                          setExpandedKey((prev) => (prev === item.key ? null : item.key));
                        }}
                      >
                        <Eye size={11} /> {isPreviewOpen ? '收起' : '预览'}
                      </button>
                      <button
                        type="button"
                        aria-label={`跳转 ${item.title}`}
                        onClick={() => {
                          triggerHaptic('light');
                          runAction(item.actionSpec);
                        }}
                        style={{ border: 'none', background: 'transparent', padding: 2, cursor: 'pointer', display: 'inline-flex', color: 'var(--text-muted)' }}
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                  {isPreviewOpen ? (
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        paddingTop: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        fontSize: 12.5,
                        lineHeight: 1.5,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <div style={{ color: 'var(--text)', fontWeight: 600 }}>{renderHighlighted(item.title, query)}</div>
                      <div>{renderHighlighted(item.snippet, query)}</div>
                      <button
                        type="button"
                        className="btn btn-tonal btn-pill"
                        style={{ alignSelf: 'flex-start', fontSize: 11.5, padding: '5px 12px' }}
                        onClick={() => {
                          triggerHaptic('light');
                          runAction(item.actionSpec);
                        }}
                      >
                        直达该专项 →
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
