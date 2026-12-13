import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AuxiliaryStudyState,
  CognitiveScore,
  CustomClozeNote,
  CustomMemoryCard,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  SYNC_LIMITS,
  FocusSession,
  FsrsCardState,
  FsrsRating,
  IdiomEntry,
  IdiomReviewOutcome,
  LastActivityHint,
  MistakeCauseTag,
  MistakeItem,
  MockExamEntry,
  PlanSubjectKey,
  PlanTimePeriod,
  PlanTodoItem,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
  UserProfile,
  createEmptyPayload,
  mergeAuxiliaryState,
  mergeSyncPayloads,
  mergeSyncPayloadsWithStats,
  recordIdiomReview,
  sanitizeImportedPayload,
  uid,
} from '@xingce/core';
import {
  AUTH_TOKEN_KEY,
  AUTH_USER_KEY,
  AccountUser,
  CloudSnapshotMeta,
  CloudSyncStats,
  DEFAULT_READER_FONT_SCALE,
  ReaderFontScale,
  STORAGE_KEY,
  SYNC_CAPACITY_WARNING,
  compactPayloadForQuota,
  exceedsSyncCapacity,
  hydratePayload,
  loadSavedAuth,
  maybeGzipJsonBody,
  readerFontScalePatch,
  resolveReaderFontScale,
  shouldAutoCompactStorage,
} from './appStoreHelpers';
import {
  getOfficialPortalOrigin,
  isRunningInCapacitor,
  syncNativeDailyReminder,
  syncNativeReminderStats,
  syncNativeTheme,
  syncNativeWidgetSnapshot,
} from '../utils/nativeBridge';
import { APP_VERSION, APP_VERSION_CODE } from '../utils/version.generated';
import { readLearningStorage, writeLearningStorage } from '../utils/learningStorage';

export {
  DEFAULT_READER_FONT_SCALE,
  readerFontScalePatch,
  resolveReaderFontScale,
};
export type {
  AccountUser,
  CloudSnapshotMeta,
  CloudSyncStats,
  ReaderFontScale,
};

const CLIENT_VERSION_HEADERS = {
  'X-App-Version': APP_VERSION,
  'X-App-Version-Code': String(APP_VERSION_CODE),
};

const LEGACY_PLAN_KEY_V2 = 'xiaoan_plan_todos_v2';
const LEGACY_PLAN_KEY_V1 = 'xiaoan_plan_todos_v1';
const PLAN_MIGRATED_FLAG = 'xiaoan_plan_todos_migrated_v3';
const THEME_AUTO_MIGRATED_FLAG = 'xiaoan_theme_auto_migrated_v1';
const AUX_MIGRATED_FLAG = 'xiaoan_aux_migrated_v1';

function normalizeLegacyPlanPeriod(rawPeriod?: unknown, startTime?: unknown): PlanTimePeriod {
  if (rawPeriod === 'dawn' || rawPeriod === 'morning' || rawPeriod === 'afternoon' || rawPeriod === 'evening' || rawPeriod === 'none') {
    return rawPeriod;
  }
  if (rawPeriod === '上午' || rawPeriod === '早上') return 'morning';
  if (rawPeriod === '下午') return 'afternoon';
  if (rawPeriod === '晚上') return 'evening';
  if (rawPeriod === '凌晨') return 'dawn';
  if (typeof startTime === 'string' && /^\d{2}:\d{2}$/.test(startTime)) {
    const [h, m] = startTime.split(':').map(Number);
    const total = h * 60 + m;
    if (total < 5 * 60) return 'dawn';
    if (total < 12 * 60) return 'morning';
    if (total < 17 * 60 + 30) return 'afternoon';
    return 'evening';
  }
  return 'none';
}

function normalizeLegacyPlanSubject(raw: unknown): PlanSubjectKey {
  if (raw === 'quant' || raw === 'verbal' || raw === 'theory' || raw === 'shenlun' || raw === 'review' || raw === 'custom') {
    return raw;
  }
  return 'custom';
}

function loadLegacyLocalPlanTodos(): PlanTodoItem[] {
  try {
    const rawV2 = localStorage.getItem(LEGACY_PLAN_KEY_V2);
    const rawList = rawV2
      ? (JSON.parse(rawV2) as unknown[])
      : (() => {
          const rawV1 = localStorage.getItem(LEGACY_PLAN_KEY_V1);
          if (!rawV1) return [];
          const arr = JSON.parse(rawV1) as unknown[];
          return Array.isArray(arr)
            ? arr.filter((t) => Boolean(t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' && (t as { id: string }).id.startsWith('p_')))
            : [];
        })();
    if (!Array.isArray(rawList)) return [];
    const now = Date.now();
    return rawList
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object' && typeof (t as { id?: unknown }).id === 'string' && typeof (t as { title?: unknown }).title === 'string' && typeof (t as { date?: unknown }).date === 'string'))
      .map((t) => ({
        id: String(t.id),
        title: String(t.title),
        subject: normalizeLegacyPlanSubject(t.subject),
        mins: typeof t.mins === 'number' && Number.isFinite(t.mins) && t.mins > 0 ? Math.round(t.mins) : 25,
        period: normalizeLegacyPlanPeriod(t.period ?? t.slot, t.startTime),
        startTime: typeof t.startTime === 'string' ? t.startTime : '',
        date: String(t.date),
        done: Boolean(t.done),
        updatedAt: typeof t.updatedAt === 'number' && Number.isFinite(t.updatedAt) ? t.updatedAt : now,
      }));
  } catch {
    return [];
  }
}

function resolveEffectiveTheme(mode: UserPreferences['theme']): 'light' | 'dark' {
  if (mode === 'light' || mode === 'dark') return mode;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
}

function loadLegacyAuxiliaryState(): AuxiliaryStudyState | undefined {
  try {
    const readJsonArray = (k: string): string[] | undefined => {
      const raw = localStorage.getItem(k);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : undefined;
    };
    const readDrafts = (): Record<string, string> | undefined => {
      const raw = localStorage.getItem('xiaoan_shenlun_drafts_v1');
      if (!raw) return undefined;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
    };
    const lectureWeakIds = readJsonArray('xiaoan_lecture_weak_v1');
    const lectureBookmarks = readJsonArray('xiaoan_lecture_bookmarks_v1');
    const shenlunFormatPassedIds = readJsonArray('xiaoan_shenlun_format_bugs_v1');
    const shenlunWorkshopDrafts = readDrafts();
    const cheatsheetPins = readJsonArray('xiaoan_cheatsheet_pins_v1');
    const fastRaw = localStorage.getItem('xiaoan_fast_flow_v1');
    const paceRaw = localStorage.getItem('xiaoan_pace_sec_v1');
    const timedRaw = localStorage.getItem('xiaoan_timed_challenge_v1');
    const drillPrefs =
      fastRaw !== null || paceRaw !== null || timedRaw !== null
        ? {
            ...(fastRaw === '1' ? { fastFlow: true } : fastRaw === '0' ? { fastFlow: false } : {}),
            ...(paceRaw !== null && Number.isFinite(Number(paceRaw)) ? { paceSec: Number(paceRaw) } : {}),
            ...(timedRaw !== null && Number.isFinite(Number(timedRaw)) ? { timedSec: Number(timedRaw) } : {}),
          }
        : undefined;

    return mergeAuxiliaryState(undefined, {
      ...(lectureWeakIds ? { lectureWeakIds } : {}),
      ...(lectureBookmarks ? { lectureBookmarks } : {}),
      ...(shenlunFormatPassedIds ? { shenlunFormatPassedIds } : {}),
      ...(shenlunWorkshopDrafts ? { shenlunWorkshopDrafts } : {}),
      ...(cheatsheetPins ? { cheatsheetPins } : {}),
      ...(drillPrefs && Object.keys(drillPrefs).length > 0 ? { drillPrefs } : {}),
      updatedAt: Date.now(),
    });
  } catch {
    return undefined;
  }
}

function loadInitialPayload(): SyncPayload {
  try {
    const raw = readLearningStorage(STORAGE_KEY);
    let base = raw ? hydratePayload(JSON.parse(raw) as Partial<SyncPayload>) : createEmptyPayload();
    if (!localStorage.getItem(THEME_AUTO_MIGRATED_FLAG)) {
      localStorage.setItem(THEME_AUTO_MIGRATED_FLAG, '1');
      if (base.preferences.theme !== 'system') {
        base = {
          ...base,
          preferences: { ...base.preferences, theme: 'system' },
        };
      }
    }
    if (!localStorage.getItem(AUX_MIGRATED_FLAG)) {
      localStorage.setItem(AUX_MIGRATED_FLAG, '1');
      const legacyAux = loadLegacyAuxiliaryState();
      if (legacyAux) {
        base = {
          ...base,
          auxiliaryState: mergeAuxiliaryState(base.auxiliaryState, legacyAux),
          updatedAt: Math.max(base.updatedAt, Date.now()),
        };
      }
    }
    if (!localStorage.getItem(PLAN_MIGRATED_FLAG)) {
      const legacyTodos = loadLegacyLocalPlanTodos();
      localStorage.setItem(PLAN_MIGRATED_FLAG, '1');
      if (legacyTodos.length > 0 && (base.planTodos ?? []).length === 0) {
        return {
          ...base,
          planTodos: legacyTodos,
          updatedAt: Math.max(base.updatedAt, Date.now()),
        };
      }
    }
    return base;
  } catch {
    return createEmptyPayload();
  }
}

/**
 * 合并「本机存档 + 远端存档」。
 *
 * 本机的 `resetAt` 可能是时钟回拨后的未来值：用户先因设备时钟偏快而清空，之后 NTP 或手动
 * 校正把时钟拨回来，水位就落到了未来。远端 / 导入路径遇到未来水位必须判 0（防止一票清空
 * 别人的数据），但本机存档是用户自己的写入，判 0 会让「清空」被静默撤销、旧记录全部复活，
 * 且合并结果会写回本地，原副本不复存在。所以这里显式传 `localResetAt: 'clamp'`。
 */
function appendDeletedTombstones(
  prev: Record<string, number> | undefined,
  keys: string[],
  nowMs: number
): Record<string, number> | undefined {
  if (keys.length === 0) return prev;
  const next: Record<string, number> = { ...(prev ?? {}) };
  for (const key of keys) {
    if (key) next[key] = nowMs;
  }
  const entries = Object.entries(next);
  if (entries.length <= 1000) return next;
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, 1000));
}

function appendDeletedTombstone(
  prev: Record<string, number> | undefined,
  key: string,
  nowMs: number
): Record<string, number> {
  const next: Record<string, number> = { ...(prev ?? {}), [key]: nowMs };
  const entries = Object.entries(next);
  if (entries.length <= 1000) return next;
  entries.sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(entries.slice(0, 1000));
}

function removeDeletedTombstones(
  prev: Record<string, number> | undefined,
  keys: string[]
): Record<string, number> | undefined {
  if (!prev || keys.length === 0) return prev;
  let changed = false;
  const next = { ...prev };
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(next, key)) {
      delete next[key];
      changed = true;
    }
  }
  if (!changed) return prev;
  return Object.keys(next).length > 0 ? next : undefined;
}

function isSameActiveMistake(a: MistakeItem, b: MistakeItem): boolean {
  if (a.id === b.id) return true;
  if (a.mastered || b.mastered) return false;
  return (
    a.category === b.category &&
    a.subType === b.subType &&
    a.prompt === b.prompt &&
    a.expectedAnswer === b.expectedAnswer
  );
}

function mergeLocalWithRemoteWithStats(local: SyncPayload, remote: SyncPayload) {
  return mergeSyncPayloadsWithStats(local, remote, { localResetAt: 'clamp' });
}

function resolveApiOrigin(preferredServerUrl?: string): string {
  const cleaned = String(preferredServerUrl || '').trim().replace(/\/+$/, '');
  if (cleaned && /^https?:\/\//i.test(cleaned)) return cleaned;
  return getOfficialPortalOrigin();
}

export function useAppStore() {
  const [payload, setPayload] = useState<SyncPayload>(loadInitialPayload);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(() =>
    resolveEffectiveTheme(payload.preferences.theme)
  );
  const payloadRef = useRef<SyncPayload>(payload);
  payloadRef.current = payload;

  const initialAuth = useRef(loadSavedAuth()).current;
  const [authToken, setAuthToken] = useState<string | null>(initialAuth.token);
  const [authUser, setAuthUser] = useState<AccountUser | null>(initialAuth.user);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [lastSyncMergeSummary, setLastSyncMergeSummary] = useState<string>('');
  // 登录过期全局提示：401 时置位，App 顶部横幅据此展示，不必等用户去「我的」页
  const [sessionExpired, setSessionExpired] = useState(false);
  const lastRemoteAppliedAtRef = useRef<number>(0);
  const lastRemotePayloadRef = useRef<SyncPayload | null>(null);
  const lastServerBucketHashesRef = useRef<Record<string, string> | null>(null);
  const syncInFlightRef = useRef<Promise<{ ok: boolean; message: string }> | null>(null);
  const localRevisionRef = useRef<number>(0);
  const syncedRevisionRef = useRef<number>(0);
  const retryBackoffMsRef = useRef<number>(0);
  const retryTimerRef = useRef<number | null>(null);
  // 每次「一次练习结束」（刷题记录 / 专注 / 思维 / 模考落库）后立即触发一次云同步
  const [practiceSyncTick, setPracticeSyncTick] = useState(0);

  const persistAuth = useCallback((token: string | null, user: AccountUser | null) => {
    setAuthToken(token);
    setAuthUser(user);
    if (!token) {
      lastServerBucketHashesRef.current = null;
      retryBackoffMsRef.current = 0;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    }
    try {
      if (token && user) {
        localStorage.setItem(AUTH_TOKEN_KEY, token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        localStorage.removeItem(AUTH_USER_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (payload !== lastRemotePayloadRef.current) {
      localRevisionRef.current += 1;
    }
    const persistTimer = window.setTimeout(() => {
      let current = payloadRef.current;
      try {
        let data = JSON.stringify(current);
        if (shouldAutoCompactStorage(data)) {
          const compacted = compactPayloadForQuota(current);
          if (compacted.freed) {
            current = compacted.payload;
            data = JSON.stringify(current);
            payloadRef.current = current;
            lastRemotePayloadRef.current = current;
            setPayload(current);
          }
        }
        writeLearningStorage(STORAGE_KEY, data);
        setStorageWarning(exceedsSyncCapacity(current, `{"payload":${data}}`) ? SYNC_CAPACITY_WARNING : null);
      } catch {
        const compacted = compactPayloadForQuota(current);
        if (compacted.freed) {
          try {
            const retried = JSON.stringify(compacted.payload);
            writeLearningStorage(STORAGE_KEY, retried);
            payloadRef.current = compacted.payload;
            lastRemotePayloadRef.current = compacted.payload;
            setPayload(compacted.payload);
            setStorageWarning(exceedsSyncCapacity(compacted.payload, `{"payload":${retried}}`) ? SYNC_CAPACITY_WARNING : null);
            return;
          } catch {
            // fall through to storage warning
          }
        }
        setStorageWarning('本机存储空间不足或处于无痕模式，建议尽快在「我的 → 本地备份」导出 JSON 备份以免进度丢失。');
      }
    }, 350);

    if (isRunningInCapacitor()) {
      try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const startMs = todayStart.getTime();
        const todayCount = (payload.records ?? []).reduce(
          (sum, r) => (r.timestamp >= startMs ? sum + Math.max(0, r.totalCount || 0) : sum),
          0
        );
        const examDateMs = payload.preferences.targetExamDate
          ? new Date(`${payload.preferences.targetExamDate}T09:00:00`).getTime()
          : NaN;
        const daysLeft = Number.isFinite(examDateMs)
          ? Math.max(0, Math.ceil((examDateMs - Date.now()) / 86_400_000))
          : -1;
        const pendingMistakes = (payload.mistakes ?? []).filter((m) => !m.mastered);
        const rescueItems = pendingMistakes.slice(0, 3).map((m) => {
          const title = (m.prompt || m.subTypeLabel || '待攻错题').replace(/\s+/g, ' ').trim();
          return title.length > 26 ? `${title.slice(0, 25)}…` : title;
        });
        syncNativeWidgetSnapshot({
          examName: payload.preferences.targetExamName || '省考冲刺',
          daysLeft,
          todayCount,
          rescueCount: pendingMistakes.length,
          rescueItems,
        });
        syncNativeReminderStats(
          pendingMistakes.length,
          todayCount,
          payload.auxiliaryState?.drillPrefs?.dailyGoalQuestions ?? 20
        );
      } catch {
        // ignore widget serialization issues
      }
    }
    return () => window.clearTimeout(persistTimer);
  }, [payload]);

  // Mobile WebView 进入后台时可能来不及等待下一次 React effect。把当前 ref
  // 再写一次，避免答题后立刻锁屏、切应用或系统回收页面造成最后一笔记录丢失。
  useEffect(() => {
    const persistLatest = () => {
      try {
        writeLearningStorage(STORAGE_KEY, JSON.stringify(payloadRef.current));
      } catch {
        const compacted = compactPayloadForQuota(payloadRef.current);
        if (compacted.freed) {
          try {
            writeLearningStorage(STORAGE_KEY, JSON.stringify(compacted.payload));
            payloadRef.current = compacted.payload;
          } catch {
            // 下一次前台更新仍会重试，并由上面的 effect 展示存储提示。
          }
        }
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') persistLatest();
    };
    window.addEventListener('pagehide', persistLatest);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', persistLatest);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Cross-tab storage synchronization: prevent stale tab overwrites when /app/ is open in multiple tabs
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY && ev.newValue) {
        try {
          const incoming = hydratePayload(JSON.parse(ev.newValue) as Partial<SyncPayload>);
          if (incoming.updatedAt > payloadRef.current.updatedAt) {
            const merged = mergeSyncPayloads(payloadRef.current, incoming);
            payloadRef.current = merged;
            setPayload(merged);
          }
        } catch {
          // ignore malformed external change
        }
      } else if (ev.key === AUTH_TOKEN_KEY || ev.key === AUTH_USER_KEY) {
        const refreshed = loadSavedAuth();
        setAuthToken(refreshed.token);
        setAuthUser(refreshed.user);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (isRunningInCapacitor()) {
      document.documentElement.setAttribute('data-native', 'android');
    }
  }, []);

  useEffect(() => {
    const mode = payload.preferences.theme;
    const oled = Boolean(payload.auxiliaryState?.drillPrefs?.oledBlack);
    const apply = () => {
      const effective = resolveEffectiveTheme(mode);
      setResolvedTheme(effective);
      document.documentElement.setAttribute('data-theme', effective);
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute('content', effective === 'dark' ? '#000000' : '#FFFFFF');
      }
      syncNativeTheme(effective, oled);
    };
    apply();
    if (mode !== 'system' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => apply();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [payload.preferences.theme, payload.auxiliaryState?.drillPrefs?.oledBlack]);

  useEffect(() => {
    const rem = payload.auxiliaryState?.dailyReminder;
    if (rem) syncNativeDailyReminder(rem);
  }, [payload.auxiliaryState?.dailyReminder]);

  // 讲义字号档位同步到 <html data-reader-scale>，由 CSS 变量 --reader-font-scale 生效
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reader-scale',
      resolveReaderFontScale(payload.preferences)
    );
  }, [payload.preferences]);

  // 主题强调色与全局舒适字号同步到 <html data-accent / data-font-scale>
  useEffect(() => {
    const accent = payload.preferences.accentColor;
    if (accent && accent !== 'blue') {
      document.documentElement.setAttribute('data-accent', accent);
    } else {
      document.documentElement.removeAttribute('data-accent');
    }
    if (payload.preferences.fontScale === 'large') {
      document.documentElement.setAttribute('data-font-scale', 'large');
    } else {
      document.documentElement.removeAttribute('data-font-scale');
    }
  }, [payload.preferences.accentColor, payload.preferences.fontScale]);

  const dismissSessionExpired = useCallback(() => setSessionExpired(false), []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      preferences: { ...prev.preferences, ...patch },
    }));
  }, []);

  const recordLastActivity = useCallback((hint: Omit<LastActivityHint, 'timestamp'>) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      preferences: {
        ...prev.preferences,
        lastActivity: { ...hint, timestamp: Date.now() },
      },
    }));
  }, []);

  const addPracticeRecord = useCallback((record: PracticeRecord) => {
    setPayload((prev) => {
      const existing = prev.records.find(item => item.id === record.id);
      if (existing && existing.totalCount > record.totalCount) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        records: [record, ...prev.records.filter(item => item.id !== record.id)].slice(0, SYNC_LIMITS.records),
      };
    });
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addMistakes = useCallback((items: MistakeItem[]) => {
    if (items.length === 0) return;
    const now = Date.now();
    const uncertainItems = items.filter((i) => i.uncertain);
    setPayload((prev) => {
      const replacedIds = new Set<string>();
      const clearedTombstones: string[] = [];
      const incomingItems: MistakeItem[] = [];
      for (const item of items) {
        const saved = prev.mistakes.find((m) => isSameActiveMistake(m, item));
        const targetId = saved ? saved.id : item.id;
        if (saved) replacedIds.add(saved.id);
        replacedIds.add(item.id);
        clearedTombstones.push(`mistake:${targetId}`);
        const merged: MistakeItem = saved
          ? {
              ...saved,
              ...(item.causeTag ? { causeTag: item.causeTag } : {}),
              ...(item.uncertain ? { uncertain: true } : {}),
              ...(item.userAnswer ? { userAnswer: item.userAnswer } : {}),
              ...(item.explanation && !saved.explanation ? { explanation: item.explanation } : {}),
              reviewUpdatedAt: now,
            }
          : item;
        const dupIncomingIdx = incomingItems.findIndex((x) => x.id === targetId);
        if (dupIncomingIdx >= 0) {
          incomingItems[dupIncomingIdx] = merged;
        } else {
          incomingItems.push(merged);
        }
      }
      const nextTombstones = removeDeletedTombstones(prev.deletedTombstones, clearedTombstones);
      const nextPayload: SyncPayload = {
        ...prev,
        updatedAt: now,
        mistakes: [...incomingItems, ...prev.mistakes.filter((item) => !replacedIds.has(item.id))].slice(
          0,
          SYNC_LIMITS.mistakes
        ),
      };
      if (nextTombstones) nextPayload.deletedTombstones = nextTombstones;
      else delete nextPayload.deletedTombstones;
      return nextPayload;
    });
    if (uncertainItems.length > 0) {
      void import('@xingce/core/fsrsPro')
        .then(({ scheduleFsrsCardPro }) => {
          setPayload((prev) => {
            const nextFsrs = { ...(prev.fsrsStates ?? {}) };
            const desiredRetention = prev.preferences.fsrsDesiredRetention ?? 0.9;
            for (const u of uncertainItems) {
              const matched = prev.mistakes.find((m) => isSameActiveMistake(m, u));
              const cardId = `mistake:${matched?.id ?? u.id}`;
              nextFsrs[cardId] = scheduleFsrsCardPro(nextFsrs[cardId], 2, now, cardId, desiredRetention);
            }
            return { ...prev, updatedAt: Date.now(), fsrsStates: nextFsrs };
          });
        })
        .catch(() => {});
    }
  }, []);

  const toggleMistakeMastered = useCallback((id: string) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, mastered: !m.mastered, reviewUpdatedAt: Date.now() } : m)),
    }));
  }, []);

  const setMistakeCauseTag = useCallback((id: string, causeTag?: MistakeCauseTag) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, causeTag } : m)),
    }));
  }, []);

  const updateMistakeMnemonic = useCallback((id: string, userMnemonic: string) => {
    const clean = userMnemonic.trim().slice(0, 160);
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.map((m) =>
        m.id === id ? { ...m, userMnemonic: clean || undefined, reviewUpdatedAt: now } : m
      ),
    }));
  }, []);

  const markMistakeUncertain = useCallback((id: string, uncertain: boolean) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.map((m) =>
        m.id === id ? { ...m, uncertain: uncertain ? true : undefined, reviewUpdatedAt: now } : m
      ),
    }));
  }, []);

  const replaceMistakeItem = useCallback((nextItem: MistakeItem) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.map((m) => (m.id === nextItem.id ? nextItem : m)),
    }));
  }, []);

  const dismissAutoMistakeCard = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.map((m) =>
        m.id === id ? { ...m, autoCardDismissed: true, reviewUpdatedAt: now } : m
      ),
    }));
  }, []);

  const recordMistakeRetryOutcome = useCallback((id: string, correct: boolean, retryId?: string, retryAt?: number, transferQuestionId?: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.map((m) => {
        if (m.id !== id) return m;
        if (transferQuestionId && retryAt !== undefined) {
          const attempts = Array.isArray(m.transferAttempts) ? m.transferAttempts : [];
          if (attempts.some(attempt => attempt?.questionId === transferQuestionId)) return m;
          return { ...m, transferAttempts: [...attempts, { questionId: transferQuestionId, correct, answeredAt: retryAt }] };
        }
        if ((retryId && m.lastRetryId === retryId) || (retryAt !== undefined && retryAt < (m.lastRetryAt ?? 0))) return m;
        const reviewMeta = { reviewUpdatedAt: now, ...(retryId && retryAt !== undefined ? { lastRetryId: retryId, lastRetryAt: retryAt } : {}) };
        if (correct) {
          const nextCount = (m.reviewCount ?? 0) + 1;
          if (nextCount >= 2) {
            return { ...m, ...reviewMeta, reviewCount: nextCount, mastered: true, nextReviewAt: undefined };
          }
          return { ...m, ...reviewMeta, reviewCount: nextCount, nextReviewAt: now + 3 * 86400_000 };
        }
        return { ...m, ...reviewMeta, reviewCount: 0, mastered: false, nextReviewAt: now + 86400_000 };
      }),
    }));
  }, []);

  const deleteMistake = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mistakes: prev.mistakes.filter((m) => m.id !== id),
      deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `mistake:${id}`, now),
    }));
  }, []);

  const clearMasteredMistakes = useCallback(() => {
    const now = Date.now();
    setPayload((prev) => {
      const clearedKeys = prev.mistakes.filter((m) => m.mastered).map((m) => `mistake:${m.id}`);
      const nextTombstones = appendDeletedTombstones(prev.deletedTombstones, clearedKeys, now);
      return {
        ...prev,
        updatedAt: now,
        mistakes: prev.mistakes.filter((m) => !m.mastered),
        ...(nextTombstones ? { deletedTombstones: nextTombstones } : {}),
      };
    });
  }, []);

  const compactMasteredMistakes = useCallback(() => {
    setPayload((prev) => {
      let changed = false;
      const now = Date.now();
      const mistakes = prev.mistakes.map((m) => {
        if (!m.mastered || !m.questionSnapshot) return m;
        changed = true;
        const { questionSnapshot: _drop, ...rest } = m;
        return {
          ...rest,
          snapshotCompacted: true,
          reviewUpdatedAt: Math.max(m.reviewUpdatedAt ?? 0, now),
        };
      });
      if (!changed) return prev;
      return { ...prev, updatedAt: now, mistakes };
    });
  }, []);

  const addFocusSession = useCallback((session: FocusSession) => {
    setPayload((prev) => {
      // Secondary idempotent deduplication guard
      if (prev.focusSessions.some((s) => s.id === session.id)) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        focusSessions: [session, ...prev.focusSessions].slice(0, SYNC_LIMITS.focusSessions),
      };
    });
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addCognitiveScore = useCallback((score: CognitiveScore) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      cognitiveScores: [score, ...prev.cognitiveScores].slice(0, SYNC_LIMITS.cognitiveScores),
    }));
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addMockExam = useCallback((entry: MockExamEntry) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mockExams: [entry, ...(prev.mockExams ?? [])].slice(0, SYNC_LIMITS.mockExams),
    }));
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const deleteMockExam = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      mockExams: (prev.mockExams ?? []).filter((e) => e.id !== id),
      deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `mockExam:${id}`, now),
    }));
  }, []);

  // Synchronously computes from payloadRef.current so return value is ALWAYS accurate (never stale undefined!)
  const recordIdiomOutcome = useCallback(
    (
      idiomId: string,
      outcome: IdiomReviewOutcome,
      sessionStreak = 0,
      sourceMode: 'quiz' | 'cards' = 'quiz'
    ) => {
      const nowMs = Date.now();
      const prevState = payloadRef.current.idiomProgress?.[idiomId];
      const computed = recordIdiomReview(prevState, idiomId, outcome, nowMs, sourceMode);
      setPayload((prev) => {
        const curMap = prev.idiomProgress ?? {};
        const nextForPrev = recordIdiomReview(curMap[idiomId], idiomId, outcome, nowMs, sourceMode);
        const nextPayload: SyncPayload = {
          ...prev,
          updatedAt: nowMs,
          idiomProgress: {
            ...curMap,
            [idiomId]: nextForPrev.nextState,
          },
          idiomXp: (prev.idiomXp ?? 0) + nextForPrev.xpDelta,
          idiomBestStreak: Math.max(prev.idiomBestStreak ?? 0, sessionStreak),
        };
        payloadRef.current = nextPayload;
        return nextPayload;
      });
      return computed;
    },
    []
  );

  const addCustomIdiom = useCallback(
    (input: {
      word: string;
      explanation: string;
      collocation?: string;
      distinction?: string;
      exampleSentence?: string;
      tone?: '褒义' | '贬义' | '中性';
    }): IdiomEntry => {
      const norm = (s: string) => s.trim().replace(/\s+/g, '');
      const targetWord = norm(input.word);
      const existingCustom = (payloadRef.current.customIdioms ?? []).find(
        (c) => norm(c.word) === targetWord
      );
      if (existingCustom) {
        return existingCustom;
      }
      const entry: IdiomEntry = {
        id: uid('cid'),
        groupIndex: 0,
        groupTitle: '个人记忆清单',
        subGroup: '我的摘录',
        word: input.word.trim(),
        explanation: input.explanation.trim(),
        collocation: input.collocation?.trim() || undefined,
        distinction: input.distinction?.trim() || undefined,
        exampleSentence: input.exampleSentence?.trim() || undefined,
        examTip: input.distinction?.trim() || input.collocation?.trim() || undefined,
        tone: input.tone,
        isCustom: true,
        createdAt: Date.now(),
      };
      setPayload((prev) => {
        if ((prev.customIdioms ?? []).some((c) => norm(c.word) === targetWord)) return prev;
        return {
          ...prev,
          updatedAt: Date.now(),
          customIdioms: [entry, ...(prev.customIdioms ?? [])].slice(0, 300),
        };
      });
      return entry;
    },
    []
  );

  const deleteCustomIdiom = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => {
      const nextProgress = { ...(prev.idiomProgress ?? {}) };
      delete nextProgress[id];
      return {
        ...prev,
        updatedAt: now,
        customIdioms: (prev.customIdioms ?? []).filter((c) => c.id !== id),
        idiomProgress: nextProgress,
        deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `customIdiom:${id}`, now),
      };
    });
  }, []);

  const reviveIdiom = useCallback((idiomId: string) => {
    setPayload((prev) => {
      const curMap = prev.idiomProgress ?? {};
      const cur = curMap[idiomId];
      if (!cur) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        idiomProgress: {
          ...curMap,
          [idiomId]: {
            ...cur,
            slashed: false,
            level: Math.min(cur.level, 2),
            nextReviewAt: Date.now(),
          },
        },
      };
    });
  }, []);

  const toggleShenlunSaved = useCallback((id: string) => {
    setPayload((prev) => {
      const list = prev.shenlunSavedIds ?? [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
      return { ...prev, updatedAt: Date.now(), shenlunSavedIds: next };
    });
  }, []);

  const toggleShenlunMastered = useCallback((id: string) => {
    setPayload((prev) => {
      const list = prev.shenlunMasteredIds ?? [];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
      return { ...prev, updatedAt: Date.now(), shenlunMasteredIds: next };
    });
  }, []);

  const markTheoryRead = useCallback((cardId: string, quizPassed?: boolean) => {
    const now = Date.now();
    setPayload((prev) => {
      const map = prev.theoryProgress ?? {};
      const cur = map[cardId];
      const nextReadCount = (cur?.readCount ?? 0) + 1;
      const reviewIntervalDays = nextReadCount >= 3 ? 7 : nextReadCount === 2 ? 3 : 1;
      return {
        ...prev,
        updatedAt: now,
        theoryProgress: {
          ...map,
          [cardId]: {
            cardId,
            readCount: nextReadCount,
            lastReadAt: now,
            saved: cur?.saved ?? false,
            quizPassed: Boolean(cur?.quizPassed || quizPassed),
            nextReviewAt: now + reviewIntervalDays * 86400_000,
          },
        },
      };
    });
  }, []);

  const toggleTheorySaved = useCallback((cardId: string) => {
    const now = Date.now();
    setPayload((prev) => {
      const map = prev.theoryProgress ?? {};
      const cur = map[cardId];
      return {
        ...prev,
        updatedAt: now,
        theoryProgress: {
          ...map,
          [cardId]: {
            cardId,
            readCount: cur?.readCount ?? 0,
            lastReadAt: cur?.lastReadAt ?? now,
            saved: !(cur?.saved ?? false),
            quizPassed: cur?.quizPassed ?? false,
            nextReviewAt: cur?.nextReviewAt,
          },
        },
      };
    });
  }, []);

  const importPayloadJson = useCallback((jsonText: string): { ok: boolean; summary?: string } => {
    try {
      const raw = JSON.parse(jsonText);
      const sanitized = sanitizeImportedPayload(raw);
      if (!sanitized) return { ok: false };
      const merged = mergeSyncPayloads(payloadRef.current, sanitized);
      payloadRef.current = merged;
      setPayload(merged);
      const idiomCount = Object.keys(merged.idiomProgress ?? {}).length;
      const customCount = (merged.customIdioms ?? []).length;
      return {
        ok: true,
        summary: `已安全合并：${merged.records.length} 条练习、${idiomCount} 条成语进度、${customCount} 条个人词条`,
      };
    } catch {
      return { ok: false };
    }
  }, []);

  const updateLectureProgress = useCallback(
    (topicId: string, revealedCount: number, totalBlanks: number, mastered?: boolean) => {
      const now = Date.now();
      setPayload((prev) => {
        const curMap = prev.lectureProgress ?? {};
        const cur = curMap[topicId];
        return {
          ...prev,
          updatedAt: now,
          lectureProgress: {
            ...curMap,
            [topicId]: {
              topicId,
              revealedCount: Math.max(cur?.revealedCount ?? 0, revealedCount),
              totalBlanks: Math.max(cur?.totalBlanks ?? 0, totalBlanks),
              lastStudiedAt: now,
              mastered: mastered !== undefined ? mastered : Boolean(cur?.mastered),
            },
          },
        };
      });
    },
    []
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<{ ok: boolean; error?: string }> => {
      const now = Date.now();
      setPayload((prev) => ({
        ...prev,
        updatedAt: now,
        profile: {
          ...DEFAULT_PROFILE,
          ...(prev.profile ?? {}),
          ...patch,
          updatedAt: now,
        },
      }));
      if (authUser) {
        persistAuth(authToken, {
          ...authUser,
          nickname: patch.nickname ?? authUser.nickname,
          avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : authUser.avatarUrl,
          avatarPreset: patch.avatarPreset ?? authUser.avatarPreset,
          updatedAt: now,
        });
      }
      if (!authToken) return { ok: true };
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: true };
      try {
        const res = await fetch(`${base}/api/auth/profile`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
            ...CLIENT_VERSION_HEADERS,
          },
          body: JSON.stringify({
            nickname: patch.nickname,
            avatarUrl: patch.avatarUrl === undefined ? undefined : patch.avatarUrl || '',
            avatarPreset: patch.avatarPreset,
          }),
        });
        const data = (await res.json()) as { ok: boolean; user?: AccountUser; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error || `资料云同步失败 (${res.status})` };
        }
        if (data.user) persistAuth(authToken, data.user);
        return { ok: true };
      } catch {
        return { ok: true }; // saved locally, will sync on next online sync
      }
    },
    [authToken, authUser, persistAuth]
  );

  const applyAuthenticatedPayload = useCallback(
    (token: string, user: AccountUser, remotePayload?: SyncPayload, nextBucketHashes?: Record<string, string>) => {
      persistAuth(token, user);
      setSessionExpired(false);
      const now = Date.now();
      lastRemoteAppliedAtRef.current = now;
      if (nextBucketHashes) {
        lastServerBucketHashesRef.current = nextBucketHashes;
      }
      setLastSyncedAt(now);
      if (remotePayload) {
        setPayload((local) => {
          const stats = mergeLocalWithRemoteWithStats(local, remotePayload);
          const merged = stats.payload;
          if (stats.mergedNotice) {
            setLastSyncMergeSummary(stats.mergedNotice);
          } else {
            const droppedCount = Object.values(stats.dropped).reduce((s, n) => s + (n || 0), 0);
            setLastSyncMergeSummary(
              droppedCount > 0 ? `已与云端无损合并（按上限精简 ${droppedCount} 条最早记录）` : ''
            );
          }
          const next: SyncPayload = {
            ...merged,
            profile: {
              ...DEFAULT_PROFILE,
              ...(merged.profile ?? {}),
              nickname: user.nickname,
              avatarUrl: user.avatarUrl,
              avatarPreset: user.avatarPreset || merged.profile?.avatarPreset || 'bear-default',
              authProvider: user.authProvider,
              accountUsername: user.username,
              wechatBound: user.wechatBound,
              updatedAt: Math.max(user.updatedAt ?? 0, merged.profile?.updatedAt ?? 0),
            },
            preferences: {
              ...merged.preferences,
              serverUrl: local.preferences.serverUrl,
              syncKey: local.preferences.syncKey,
            },
          };
          lastRemotePayloadRef.current = next;
          payloadRef.current = next;
          return next;
        });
      }
    },
    [persistAuth]
  );

  const registerAccount = useCallback(
    async (input: {
      username: string;
      password: string;
      nickname?: string;
      inviteCode: string;
    }): Promise<{ ok: boolean; message: string }> => {
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      setSyncStatus('syncing');
      setSyncMessage('正在注册并备份本机学习数据…');
      try {
        const curProfile = payloadRef.current.profile ?? DEFAULT_PROFILE;
        const res = await fetch(`${base}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...CLIENT_VERSION_HEADERS },
          body: JSON.stringify({
            username: input.username.trim(),
            password: input.password,
            inviteCode: input.inviteCode.trim(),
            nickname: input.nickname?.trim() || curProfile.nickname,
            avatarUrl: curProfile.avatarUrl,
            avatarPreset: curProfile.avatarPreset,
            payload: payloadRef.current,
          }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          token?: string;
          user?: AccountUser;
          payload?: SyncPayload;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.token || !data.user) {
          const msg = data.error || `注册失败 (${res.status})`;
          setSyncStatus('error');
          setSyncMessage(msg);
          return { ok: false, message: msg };
        }
        applyAuthenticatedPayload(data.token, data.user, data.payload);
        setSyncStatus('ok');
        setSyncMessage('注册成功，本机全部数据已云端备份');
        return { ok: true, message: '注册成功，已自动开启跨设备云同步' };
      } catch {
        setSyncStatus('error');
        setSyncMessage('连接服务器失败，请检查网络');
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [applyAuthenticatedPayload]
  );

  const loginAccount = useCallback(
    async (input: { username: string; password: string }): Promise<{ ok: boolean; message: string }> => {
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      setSyncStatus('syncing');
      setSyncMessage('正在登录并无损合并云端数据…');
      try {
        const res = await fetch(`${base}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...CLIENT_VERSION_HEADERS },
          body: JSON.stringify({
            username: input.username.trim(),
            password: input.password,
            payload: payloadRef.current,
          }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          token?: string;
          user?: AccountUser;
          payload?: SyncPayload;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.token || !data.user) {
          const msg = data.error || `登录失败 (${res.status})`;
          setSyncStatus('error');
          setSyncMessage(msg);
          return { ok: false, message: msg };
        }
        applyAuthenticatedPayload(data.token, data.user, data.payload);
        setSyncStatus('ok');
        setSyncMessage(`登录成功 · 云端进度已合并 (${new Date().toLocaleTimeString()})`);
        return { ok: true, message: '登录成功，云端与本地数据已无损合并' };
      } catch {
        setSyncStatus('error');
        setSyncMessage('连接服务器失败，请检查网络');
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [applyAuthenticatedPayload]
  );

  const syncAccountNow = useCallback(
    async (silent = false): Promise<{ ok: boolean; message: string }> => {
      if (!authToken) {
        return { ok: false, message: '尚未登录账号' };
      }
      if (syncInFlightRef.current) {
        return syncInFlightRef.current;
      }
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };

      const runSync = async (): Promise<{ ok: boolean; message: string }> => {
        const snapshot = payloadRef.current;
        const requestRevision = localRevisionRef.current;
        const knownHashes = lastServerBucketHashesRef.current;
        const rawJson = JSON.stringify({
          payload: snapshot,
          ...(knownHashes ? { bucketHashes: knownHashes, deltaOnly: true } : {}),
        });
        if (exceedsSyncCapacity(snapshot, rawJson)) {
          setSyncStatus('error');
          setSyncMessage(SYNC_CAPACITY_WARNING);
          return { ok: false, message: SYNC_CAPACITY_WARNING };
        }
        if (!silent) {
          setSyncStatus('syncing');
          setSyncMessage('正在与云端无损合并…');
        }
        try {
          const gzBlob = await maybeGzipJsonBody(rawJson);
          let res = await fetch(`${base}/api/account/sync/v2`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(gzBlob ? { 'Content-Encoding': 'gzip' } : {}),
              Authorization: `Bearer ${authToken}`,
              ...CLIENT_VERSION_HEADERS,
            },
            body: gzBlob ?? rawJson,
          });
          if (res.status === 404 || res.status === 405) {
            const plainBody = JSON.stringify({ payload: snapshot });
            res = await fetch(`${base}/api/account/sync`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${authToken}`,
                ...CLIENT_VERSION_HEADERS,
              },
              body: plainBody,
            });
          }
          const data = (await res.json()) as {
            ok: boolean;
            user?: AccountUser;
            payload?: SyncPayload;
            deltaPayload?: Partial<SyncPayload>;
            bucketHashes?: Record<string, string>;
            changedBuckets?: string[];
            dropped?: Partial<Record<'records' | 'mistakes' | 'focusSessions' | 'cognitiveScores' | 'mockExams', number>>;
            error?: string;
          };
          if (res.status === 401) {
            persistAuth(null, null);
            setSyncStatus('error');
            setSyncMessage('登录已过期，请重新登录（学习记录已保留在本机）');
            setSessionExpired(true);
            return { ok: false, message: '登录已过期，请重新登录（学习记录已保留在本机）' };
          }
          const resolvedRemotePayload: SyncPayload | undefined =
            data.payload ??
            (data.deltaPayload && typeof data.deltaPayload === 'object'
              ? {
                  ...payloadRef.current,
                  ...data.deltaPayload,
                }
              : undefined);
          if (!res.ok || !data.ok || !resolvedRemotePayload) {
            const msg = data.error || `云同步失败 (${res.status})`;
            if (!silent) {
              setSyncStatus('error');
              setSyncMessage(msg);
            }
            return { ok: false, message: msg };
          }
          retryBackoffMsRef.current = 0;
          if (retryTimerRef.current !== null) {
            window.clearTimeout(retryTimerRef.current);
            retryTimerRef.current = null;
          }
          syncedRevisionRef.current = Math.max(syncedRevisionRef.current, requestRevision);
          const resolvedUser = data.user ?? authUser;
          if (resolvedUser) {
            applyAuthenticatedPayload(authToken, resolvedUser, resolvedRemotePayload, data.bucketHashes);
          } else {
            if (data.bucketHashes) lastServerBucketHashesRef.current = data.bucketHashes;
            setLastSyncedAt(Date.now());
          }
          // 服务端因超出上限截断了最旧的条目时如实告知，不再静默丢数据。
          const droppedTotal = Object.values(data.dropped ?? {}).reduce((s, n) => s + (Number(n) || 0), 0);
          const deltaTag = data.deltaPayload && Array.isArray(data.changedBuckets)
            ? data.changedBuckets.length === 0
              ? '（增量无变更）'
              : `（增量 ${data.changedBuckets.length} 桶）`
            : '';
          const okMsg =
            droppedTotal > 0
              ? `云端已同步${deltaTag} · 超出上限，已丢弃 ${droppedTotal} 条最旧记录 · ${new Date().toLocaleTimeString()}`
              : `云端已同步${deltaTag} · ${new Date().toLocaleTimeString()}`;
          setSyncStatus('ok');
          setSyncMessage(okMsg);
          return { ok: true, message: okMsg };
        } catch {
          if (!silent) {
            setSyncStatus('error');
            setSyncMessage('当前离线，数据已安全保存在本机');
          }
          const nextDelay =
            retryBackoffMsRef.current === 0
              ? 5000
              : retryBackoffMsRef.current === 5000
                ? 15000
                : retryBackoffMsRef.current === 15000
                  ? 45000
                  : 0;
          if (nextDelay > 0 && retryTimerRef.current === null) {
            retryBackoffMsRef.current = nextDelay;
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              if (authToken) void syncAccountNow(true);
            }, nextDelay);
          }
          return { ok: false, message: '当前离线，数据已安全保存在本机' };
        } finally {
          syncInFlightRef.current = null;
        }
      };

      const promise = runSync();
      syncInFlightRef.current = promise;
      return promise;
    },
    [authToken, authUser, persistAuth, applyAuthenticatedPayload]
  );

  const listCloudSnapshots = useCallback(async (): Promise<CloudSnapshotMeta[]> => {
    if (!authToken) return [];
    const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
    if (!base) return [];
    try {
      const res = await fetch(`${base}/api/account/snapshots`, {
        headers: { Authorization: `Bearer ${authToken}`, ...CLIENT_VERSION_HEADERS },
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { ok?: boolean; snapshots?: CloudSnapshotMeta[] };
      return data.ok && Array.isArray(data.snapshots) ? data.snapshots : [];
    } catch {
      return [];
    }
  }, [authToken]);

  const createCloudSnapshot = useCallback(
    async (label: string): Promise<{ ok: boolean; message: string }> => {
      if (!authToken) return { ok: false, message: '请先登录云端账号' };
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      try {
        const res = await fetch(`${base}/api/account/sync/v2`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
            ...CLIENT_VERSION_HEADERS,
          },
          body: JSON.stringify({
            payload: payloadRef.current,
            createSnapshot: true,
            snapshotLabel: label.trim() || `手动快照 (${new Date().toLocaleTimeString()})`,
          }),
        });
        const data = (await res.json()) as { ok: boolean; user?: AccountUser; payload?: SyncPayload; error?: string };
        if (!res.ok || !data.ok || !data.payload) {
          return { ok: false, message: data.error || `保存快照失败 (${res.status})` };
        }
        if (data.user) {
          applyAuthenticatedPayload(authToken, data.user, data.payload);
        }
        return { ok: true, message: '已留存云端快照（最多保留最近 5 份）' };
      } catch {
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [authToken, applyAuthenticatedPayload]
  );

  const restoreCloudSnapshot = useCallback(
    async (snapshotId: string): Promise<{ ok: boolean; message: string }> => {
      if (!authToken) return { ok: false, message: '请先登录云端账号' };
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      try {
        const res = await fetch(`${base}/api/account/snapshots/restore`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
            ...CLIENT_VERSION_HEADERS,
          },
          body: JSON.stringify({ snapshotId }),
        });
        const data = (await res.json()) as { ok: boolean; user?: AccountUser; payload?: SyncPayload; error?: string };
        if (!res.ok || !data.ok || !data.payload) {
          return { ok: false, message: data.error || `恢复快照失败 (${res.status})` };
        }
        applyAuthenticatedPayload(authToken, data.user ?? authUser!, data.payload);
        return { ok: true, message: '已恢复选定云端快照（恢复前状态已自动备份）' };
      } catch {
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [authToken, authUser, applyAuthenticatedPayload]
  );

  const updateCloudSnapshotNote = useCallback(
    async (snapshotId: string, note: string): Promise<{ ok: boolean; message: string }> => {
      if (!authToken) return { ok: false, message: '请先登录云端账号' };
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      try {
        const res = await fetch(`${base}/api/account/snapshots/note`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
            ...CLIENT_VERSION_HEADERS,
          },
          body: JSON.stringify({ snapshotId, note }),
        });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.error || `更新备注失败 (${res.status})` };
        }
        return { ok: true, message: '已保存快照备注' };
      } catch {
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [authToken]
  );

  const fetchCloudSyncStats = useCallback(async (): Promise<CloudSyncStats | null> => {
    if (!authToken) return null;
    const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
    if (!base) return null;
    try {
      const res = await fetch(`${base}/api/account/sync/stats`, {
        headers: { Authorization: `Bearer ${authToken}`, ...CLIENT_VERSION_HEADERS },
      });
      if (!res.ok) return null;
      const data = (await res.json()) as { ok?: boolean; stats?: CloudSyncStats };
      return data.ok && data.stats ? data.stats : null;
    } catch {
      return null;
    }
  }, [authToken]);

  const logoutAccount = useCallback(async () => {
    const tok = authToken;
    const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
    persistAuth(null, null);
    setSessionExpired(false);
    setSyncStatus('idle');
    setSyncMessage('已退出云端账号（本机学习记录已保留）');
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      profile: {
        ...DEFAULT_PROFILE,
        ...(prev.profile ?? {}),
        authProvider: 'local',
        accountUsername: undefined,
        wechatBound: false,
      },
    }));
    if (tok && base) {
      fetch(`${base}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${tok}` },
      }).catch(() => {});
    }
  }, [authToken, persistAuth]);

  // 账号注销：删除云端账号与同步数据，本机学习记录保留
  const deleteAccount = useCallback(
    async (password: string): Promise<{ ok: boolean; message: string }> => {
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      setSyncStatus('syncing');
      setSyncMessage('正在注销账号并删除云端数据…');
      try {
        const res = await fetch(`${base}/api/auth/delete-account`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken || ''}`,
          },
          body: JSON.stringify({ password }),
        });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (!res.ok || !data.ok) {
          const msg = data.error || `注销失败 (${res.status})`;
          setSyncStatus('error');
          setSyncMessage(msg);
          return { ok: false, message: msg };
        }
        persistAuth(null, null);
        setSessionExpired(false);
        setSyncStatus('idle');
        setSyncMessage('账号已注销，云端数据已删除（本机学习记录保留）');
        setPayload((prev) => ({
          ...prev,
          updatedAt: Date.now(),
          profile: {
            ...DEFAULT_PROFILE,
            ...(prev.profile ?? {}),
            authProvider: 'local',
            accountUsername: undefined,
            wechatBound: false,
          },
        }));
        return { ok: true, message: '账号已注销，云端数据已删除（本机学习记录保留）' };
      } catch {
        setSyncStatus('error');
        setSyncMessage('连接服务器失败，请检查网络');
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [authToken, persistAuth]
  );

  const changeAccountPassword = useCallback(
    async (input: { currentPassword: string; newPassword: string }): Promise<{ ok: boolean; message: string }> => {
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base || !authToken) return { ok: false, message: '尚未登录账号' };
      try {
        const res = await fetch(`${base}/api/auth/change-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
            ...CLIENT_VERSION_HEADERS,
          },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as { ok: boolean; token?: string; message?: string; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.error || `修改密码失败 (${res.status})` };
        }
        if (data.token && authUser) {
          persistAuth(data.token, authUser);
        }
        return { ok: true, message: data.message || '密码修改成功' };
      } catch {
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    [authToken, authUser, persistAuth]
  );

  const resetAccountPassword = useCallback(
    async (input: { username: string; inviteCode: string; newPassword: string }): Promise<{ ok: boolean; message: string }> => {
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      try {
        const res = await fetch(`${base}/api/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...CLIENT_VERSION_HEADERS },
          body: JSON.stringify({
            username: input.username.trim(),
            inviteCode: input.inviteCode.trim(),
            newPassword: input.newPassword,
          }),
        });
        const data = (await res.json()) as { ok: boolean; message?: string; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, message: data.error || `重置密码失败 (${res.status})` };
        }
        return { ok: true, message: data.message || '密码已重置，请使用新密码登录' };
      } catch {
        return { ok: false, message: '连接服务器失败，请检查网络' };
      }
    },
    []
  );

  // Quietly auto-sync 4.5s after local changes whenever signed in (using monotonic revision)
  useEffect(() => {
    if (!authToken) return;
    if (localRevisionRef.current <= syncedRevisionRef.current) return;
    if (payload === lastRemotePayloadRef.current) return;
    const revAtSchedule = localRevisionRef.current;
    const timer = window.setTimeout(() => {
      if (localRevisionRef.current <= syncedRevisionRef.current || revAtSchedule <= syncedRevisionRef.current) return;
      void syncAccountNow(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [authToken, payload, syncAccountNow]);

  // 网络恢复自动重连补传
  useEffect(() => {
    if (!authToken) return;
    const onOnline = () => {
      retryBackoffMsRef.current = 0;
      if (localRevisionRef.current > syncedRevisionRef.current || retryTimerRef.current !== null) {
        if (retryTimerRef.current !== null) {
          window.clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
        void syncAccountNow(true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [authToken, syncAccountNow]);

  // 每次练习结束立即云同步：400ms 窗口把同一轮的「记录 + 错题」两次写入合并成一次上传，
  // 换设备立刻能看到刚做完的那一组；未登录时不做任何事（本机离线优先）。
  useEffect(() => {
    if (!authToken) return;
    if (practiceSyncTick === 0) return;
    const timer = window.setTimeout(() => {
      void syncAccountNow(true);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [authToken, practiceSyncTick, syncAccountNow]);

  const clearLocalRecords = useCallback(() => {
    setPayload((prev) => ({
      ...createEmptyPayload(),
      // 删除水位：云端据此丢弃水位之前的学习数据，否则清空后旧数据会被合并回来「复活」。
      // 个人词条与申论收藏不参与过滤（core 的合并逻辑已排除它们）。
      resetAt: Date.now(),
      preferences: prev.preferences,
      profile: prev.profile,
      customIdioms: prev.customIdioms ?? [],
      shenlunSavedIds: prev.shenlunSavedIds ?? [],
      planTodos: prev.planTodos ?? [],
      // 这三项没有时间戳，水位过滤管不到；若一起清成 0／空数组，
      // 下一次云合并会从云端把旧值取回来（取最大／并集），等于「清空后经验值复活」。
      // 语义定案（陈陈 2026-12-04）：清空学习记录不清经验值与已掌握内容，按钮文案已写明。
      shenlunMasteredIds: prev.shenlunMasteredIds ?? [],
      idiomXp: prev.idiomXp ?? 0,
      idiomBestStreak: prev.idiomBestStreak ?? 0,
      updatedAt: Date.now(),
    }));
  }, []);

  const upsertPlanTodo = useCallback(
    (todo: Omit<PlanTodoItem, 'updatedAt'> & { updatedAt?: number }) => {
      const now = Date.now();
      const normalized: PlanTodoItem = {
        ...todo,
        updatedAt: todo.updatedAt ?? now,
        deleted: false,
      };
      setPayload((prev) => {
        const list = prev.planTodos ?? [];
        const exists = list.some((item) => item.id === normalized.id);
        const nextTombstones = removeDeletedTombstones(prev.deletedTombstones, [`todo:${normalized.id}`]);
        const nextPayload: SyncPayload = {
          ...prev,
          updatedAt: now,
          planTodos: exists
            ? list.map((item) => (item.id === normalized.id ? normalized : item))
            : [normalized, ...list],
        };
        if (nextTombstones) nextPayload.deletedTombstones = nextTombstones;
        else delete nextPayload.deletedTombstones;
        return nextPayload;
      });
    },
    []
  );

  const togglePlanTodo = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      planTodos: (prev.planTodos ?? []).map((item) =>
        item.id === id ? { ...item, done: !item.done, updatedAt: now } : item
      ),
    }));
  }, []);

  const completePlanTodoById = useCallback((id: string): boolean => {
    const existing = (payloadRef.current.planTodos ?? []).find((t) => t.id === id && !t.deleted);
    if (!existing || existing.done) return false;
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      planTodos: (prev.planTodos ?? []).map((item) =>
        item.id === id ? { ...item, done: true, updatedAt: now } : item
      ),
    }));
    setPracticeSyncTick((n) => n + 1);
    return true;
  }, []);

  const deletePlanTodo = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      planTodos: (prev.planTodos ?? []).map((item) =>
        item.id === id ? { ...item, deleted: true, updatedAt: now } : item
      ),
      deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `todo:${id}`, now),
    }));
  }, []);

  const saveFsrsState = useCallback((state: FsrsCardState) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      fsrsStates: {
        ...(prev.fsrsStates ?? {}),
        [state.cardId]: state,
      },
    }));
  }, []);

  const updateAuxiliaryState = useCallback(
    (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => {
      const now = Date.now();
      setPayload((prev) => {
        const nextAux = updater(prev.auxiliaryState ?? {});
        return {
          ...prev,
          updatedAt: now,
          auxiliaryState: {
            ...nextAux,
            updatedAt: now,
          },
        };
      });
    },
    []
  );

  const recordMicroSeenIds = useCallback((ids: string[]) => {
    const clean = ids.map((s) => s.trim()).filter(Boolean);
    if (clean.length === 0) return;
    const now = Date.now();
    setPayload((prev) => {
      const aux = prev.auxiliaryState ?? {};
      const merged = Array.from(new Set([...clean, ...(aux.microSeenIds ?? [])])).slice(0, 1200);
      return {
        ...prev,
        updatedAt: now,
        auxiliaryState: {
          ...aux,
          microSeenIds: merged,
          updatedAt: now,
        },
      };
    });
  }, []);

  const recordUnifiedFsrsOutcome = useCallback(
    (cardId: string, outcome: { correct: boolean; elapsedSec: number; elimClicks?: number }) => {
      if (!cardId) return;
      void Promise.all([
        import('@xingce/core/v100UnifiedEngine'),
        import('@xingce/core/fsrsPro'),
      ]).then(([{ deriveAutoFsrsRating }, { scheduleFsrsCardPro }]) => {
        const now = Date.now();
        const { rating } = deriveAutoFsrsRating(outcome);
        setPayload((prev) => {
          const existing = prev.fsrsStates?.[cardId];
          const nextState = scheduleFsrsCardPro(
            existing,
            rating,
            now,
            cardId,
            prev.preferences.fsrsDesiredRetention ?? 0.9
          );
          return {
            ...prev,
            updatedAt: now,
            fsrsStates: {
              ...(prev.fsrsStates ?? {}),
              [cardId]: nextState,
            },
          };
        });
      });
    },
    []
  );

  const rateFsrsExact = useCallback((cardId: string, rating: FsrsRating) => {
    if (!cardId) return;
    void import('@xingce/core/fsrsPro').then(({ scheduleFsrsCardPro }) => {
      const now = Date.now();
      setPayload((prev) => {
        const existing = prev.fsrsStates?.[cardId];
        const nextState = scheduleFsrsCardPro(
          existing,
          rating,
          now,
          cardId,
          prev.preferences.fsrsDesiredRetention ?? 0.9
        );
        return {
          ...prev,
          updatedAt: now,
          fsrsStates: {
            ...(prev.fsrsStates ?? {}),
            [cardId]: nextState,
          },
        };
      });
    });
  }, []);

  const pullTomorrowFsrsCards = useCallback((cardIds: string[]) => {
    if (!cardIds || cardIds.length === 0) return;
    const now = Date.now();
    setPayload((prev) => {
      const prevStates = prev.fsrsStates ?? {};
      const nextStates = { ...prevStates };
      let changed = false;
      for (const id of cardIds) {
        const st = nextStates[id];
        if (!st || st.dueAt <= now) continue;
        nextStates[id] = { ...st, dueAt: now };
        changed = true;
      }
      if (!changed) return prev;
      return {
        ...prev,
        updatedAt: now,
        fsrsStates: nextStates,
      };
    });
  }, []);

  const saveCustomClozeNote = useCallback((note: CustomClozeNote) => {
    const now = Date.now();
    setPayload((prev) => {
      const list = prev.customClozeNotes ?? [];
      const exists = list.some((n) => n.id === note.id);
      const nextTombstones = removeDeletedTombstones(prev.deletedTombstones, [`cloze:${note.id}`]);
      const nextPayload: SyncPayload = {
        ...prev,
        updatedAt: now,
        customClozeNotes: exists
          ? list.map((n) => (n.id === note.id ? note : n))
          : [note, ...list],
      };
      if (nextTombstones) nextPayload.deletedTombstones = nextTombstones;
      else delete nextPayload.deletedTombstones;
      return nextPayload;
    });
  }, []);

  const deleteCustomClozeNote = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      customClozeNotes: (prev.customClozeNotes ?? []).filter((n) => n.id !== id),
      deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `cloze:${id}`, now),
    }));
  }, []);

  const addCustomMemoryCard = useCallback(
    (cardInput: {
      front: string;
      back: string;
      tag?: string;
      deck?: string;
      mnemonic?: string;
      starred?: boolean;
      source?: string;
    }): CustomMemoryCard | null => {
      const front = cardInput.front.trim().slice(0, 240);
      const back = cardInput.back.trim().slice(0, 600);
      if (!front || !back) return null;
      const now = Date.now();
      const tag = (cardInput.tag?.trim() || '自建笔记').slice(0, 32);
      const existing = payloadRef.current.auxiliaryState?.customMemoryCards ?? [];
      const dup = existing.find(
        (c) => c.front.trim().toLowerCase() === front.toLowerCase() && c.back.trim().toLowerCase() === back.toLowerCase()
      );
      if (dup) return dup;
      const createdCard: CustomMemoryCard = {
        id: uid('mc'),
        front,
        back,
        tag,
        ...(cardInput.deck?.trim() ? { deck: cardInput.deck.trim().slice(0, 32) } : {}),
        ...(cardInput.mnemonic?.trim() ? { mnemonic: cardInput.mnemonic.trim().slice(0, 160) } : {}),
        ...(cardInput.starred ? { starred: true } : {}),
        ...(cardInput.source?.trim() ? { source: cardInput.source.trim().slice(0, 80) } : {}),
        createdAt: now,
        updatedAt: now,
      };
      setPayload((prev) => {
        const aux = prev.auxiliaryState ?? {};
        const list = aux.customMemoryCards ?? [];
        if (
          list.some(
            (c) => c.front.trim().toLowerCase() === front.toLowerCase() && c.back.trim().toLowerCase() === back.toLowerCase()
          )
        ) {
          return prev;
        }
        return {
          ...prev,
          updatedAt: now,
          auxiliaryState: {
            ...aux,
            customMemoryCards: [createdCard, ...list].slice(0, 500),
            updatedAt: now,
          },
        };
      });
      return createdCard;
    },
    []
  );

  const updateCustomMemoryCard = useCallback(
    (
      id: string,
      patch: Partial<Pick<CustomMemoryCard, 'front' | 'back' | 'tag' | 'deck' | 'mnemonic' | 'starred'>>
    ) => {
      const now = Date.now();
      setPayload((prev) => {
        const aux = prev.auxiliaryState ?? {};
        const list = aux.customMemoryCards ?? [];
        let changed = false;
        const next = list.map((c) => {
          if (c.id !== id) return c;
          changed = true;
          const nextFront = patch.front !== undefined ? patch.front.trim().slice(0, 240) : c.front;
          const nextBack = patch.back !== undefined ? patch.back.trim().slice(0, 600) : c.back;
          const nextTag = patch.tag !== undefined ? (patch.tag.trim() || '自建笔记').slice(0, 32) : c.tag;
          const nextDeck = patch.deck !== undefined ? patch.deck.trim().slice(0, 32) || undefined : c.deck;
          const nextMnemonic = patch.mnemonic !== undefined ? patch.mnemonic.trim().slice(0, 160) || undefined : c.mnemonic;
          const nextStarred = patch.starred !== undefined ? (patch.starred ? true : undefined) : c.starred;
          return {
            ...c,
            front: nextFront || c.front,
            back: nextBack || c.back,
            tag: nextTag,
            deck: nextDeck,
            mnemonic: nextMnemonic,
            starred: nextStarred,
            updatedAt: now,
          };
        });
        if (!changed) return prev;
        return {
          ...prev,
          updatedAt: now,
          auxiliaryState: {
            ...aux,
            customMemoryCards: next,
            updatedAt: now,
          },
        };
      });
    },
    []
  );

  const addCustomMemoryCardsBulk = useCallback((cards: CustomMemoryCard[]) => {
    if (!cards || cards.length === 0) return;
    const now = Date.now();
    setPayload((prev) => {
      const aux = prev.auxiliaryState ?? {};
      const existing = aux.customMemoryCards ?? [];
      const seen = new Set(existing.map((c) => `${c.front.trim().toLowerCase()}__${c.back.trim().toLowerCase()}`));
      const additions: CustomMemoryCard[] = [];
      for (const c of cards) {
        const f = c.front.trim();
        const b = c.back.trim();
        if (!f || !b) continue;
        const key = `${f.toLowerCase()}__${b.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        additions.push({ ...c, front: f.slice(0, 240), back: b.slice(0, 600) });
      }
      if (additions.length === 0) return prev;
      return {
        ...prev,
        updatedAt: now,
        auxiliaryState: {
          ...aux,
          customMemoryCards: [...additions, ...existing].slice(0, 500),
          updatedAt: now,
        },
      };
    });
  }, []);

  const deleteCustomMemoryCard = useCallback((id: string) => {
    const now = Date.now();
    setPayload((prev) => {
      const aux = prev.auxiliaryState ?? {};
      const next = (aux.customMemoryCards ?? []).filter((c) => c.id !== id);
      return {
        ...prev,
        updatedAt: now,
        deletedTombstones: appendDeletedTombstone(prev.deletedTombstones, `card:${id}`, now),
        auxiliaryState: {
          ...aux,
          customMemoryCards: next,
          updatedAt: now,
        },
      };
    });
  }, []);

  const replaceCustomMemoryCards = useCallback((nextCards: CustomMemoryCard[]) => {
    const now = Date.now();
    setPayload((prev) => {
      const aux = prev.auxiliaryState ?? {};
      const prevIds = new Set((aux.customMemoryCards ?? []).map((c) => c.id));
      const nextIds = new Set(nextCards.map((c) => c.id));
      let tomb = prev.deletedTombstones;
      for (const oldId of prevIds) {
        if (!nextIds.has(oldId)) {
          tomb = appendDeletedTombstone(tomb, `card:${oldId}`, now);
        }
      }
      return {
        ...prev,
        updatedAt: now,
        ...(tomb ? { deletedTombstones: tomb } : {}),
        auxiliaryState: {
          ...aux,
          customMemoryCards: nextCards.slice(0, 500),
          updatedAt: now,
        },
      };
    });
  }, []);

  const markBackupExported = useCallback(() => {
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      lastBackupExportAt: now,
    }));
  }, []);

  const importPlanRoadmap = useCallback((items: PlanTodoItem[]) => {
    if (!items || items.length === 0) return;
    const now = Date.now();
    setPayload((prev) => ({
      ...prev,
      updatedAt: now,
      planTodos: [...items, ...(prev.planTodos ?? [])].slice(0, 500),
    }));
  }, []);

  const addSingleMistake = useCallback((item: MistakeItem) => {
    const now = Date.now();
    setPayload((prev) => {
      const idx = prev.mistakes.findIndex((m) => isSameActiveMistake(m, item));
      const targetId = idx >= 0 ? prev.mistakes[idx].id : item.id;
      const nextMistakes =
        idx >= 0
          ? prev.mistakes.map((m, i) =>
              i === idx
                ? {
                    ...m,
                    ...item,
                    id: m.id,
                    timestamp: m.timestamp,
                    ...(m.questionSnapshot && !item.questionSnapshot
                      ? { questionSnapshot: m.questionSnapshot }
                      : {}),
                    reviewUpdatedAt: now,
                  }
                : m
            )
          : [item, ...prev.mistakes].slice(0, 2500);
      const nextTombstones = removeDeletedTombstones(prev.deletedTombstones, [`mistake:${targetId}`]);
      const nextPayload: SyncPayload = {
        ...prev,
        updatedAt: now,
        mistakes: nextMistakes,
      };
      if (nextTombstones) nextPayload.deletedTombstones = nextTombstones;
      else delete nextPayload.deletedTombstones;
      return nextPayload;
    });
  }, []);

  const syncWithServer = useCallback(async () => {
    const serverUrl = payload.preferences.serverUrl.trim().replace(/\/+$/, '');
    const syncKey = payload.preferences.syncKey.trim();
    if (!syncKey) {
      setSyncStatus('error');
      setSyncMessage('请先填写同步口令（Sync Key，3位以上字母数字）');
      return;
    }
    if (!serverUrl && isRunningInCapacitor()) {
      setSyncStatus('error');
      setSyncMessage('离线单机可正常使用；如需多端同步，请先填写服务器地址');
      return;
    }
    const base = serverUrl || window.location.origin;
    const body = JSON.stringify({ key: syncKey, payload });
    if (exceedsSyncCapacity(payload, body)) {
      setSyncStatus('error');
      setSyncMessage(SYNC_CAPACITY_WARNING);
      return;
    }
    setSyncStatus('syncing');
    setSyncMessage('正在同步...');
    try {
      const res = await fetch(`${base}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      });
      const json = (await res.json()) as { ok: boolean; payload?: SyncPayload; error?: string };
      if (!res.ok || !json.ok || !json.payload) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setPayload((local) => ({
        ...mergeSyncPayloads(local, json.payload!),
        preferences: {
          ...json.payload!.preferences,
          serverUrl: local.preferences.serverUrl,
          syncKey: local.preferences.syncKey,
        },
      }));
      setSyncStatus('ok');
      setSyncMessage(`同步成功 · ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      setSyncStatus('error');
      setSyncMessage(err instanceof Error ? err.message : '连接服务器失败');
    }
  }, [payload]);

  return {
    payload,
    resolvedTheme,
    authToken,
    authUser,
    lastSyncedAt,
    storageWarning,
    syncStatus,
    syncMessage,
    lastSyncMergeSummary,
    sessionExpired,
    dismissSessionExpired,
    updatePreferences,
    updateProfile,
    updateLectureProgress,
    registerAccount,
    loginAccount,
    logoutAccount,
    deleteAccount,
    changeAccountPassword,
    onResetAccountPassword: resetAccountPassword,
    resetAccountPassword,
    syncAccountNow,
    listCloudSnapshots,
    createCloudSnapshot,
    restoreCloudSnapshot,
    updateCloudSnapshotNote,
    fetchCloudSyncStats,
    recordLastActivity,
    addPracticeRecord,
    addMistakes,
    toggleMistakeMastered,
    setMistakeCauseTag,
    updateMistakeMnemonic,
    markMistakeUncertain,
    replaceMistakeItem,
    dismissAutoMistakeCard,
    recordMistakeRetryOutcome,
    deleteMistake,
    clearMasteredMistakes,
    compactMasteredMistakes,
    addFocusSession,
    addCognitiveScore,
    addMockExam,
    deleteMockExam,
    recordIdiomOutcome,
    addCustomIdiom,
    deleteCustomIdiom,
    reviveIdiom,
    toggleShenlunSaved,
    toggleShenlunMastered,
    markTheoryRead,
    toggleTheorySaved,
    importPayloadJson,
    clearLocalRecords,
    syncWithServer,
    upsertPlanTodo,
    togglePlanTodo,
    completePlanTodoById,
    deletePlanTodo,
    saveFsrsState,
    updateAuxiliaryState,
    recordMicroSeenIds,
    recordUnifiedFsrsOutcome,
    rateFsrsExact,
    pullTomorrowFsrsCards,
    saveCustomClozeNote,
    deleteCustomClozeNote,
    addCustomMemoryCard,
    updateCustomMemoryCard,
    addCustomMemoryCardsBulk,
    deleteCustomMemoryCard,
    replaceCustomMemoryCards,
    importPlanRoadmap,
    addSingleMistake,
    markBackupExported,
  };
}
