import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CognitiveScore,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  FocusSession,
  IdiomEntry,
  IdiomReviewOutcome,
  LastActivityHint,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
  UserProfile,
  createEmptyPayload,
  findDuplicateIdiom,
  mergeSyncPayloads,
  normalizeIdiomProgress,
  recordIdiomReview,
  sanitizeImportedPayload,
  uid,
} from '@xingce/core';
import { getOfficialPortalOrigin, isRunningInCapacitor, syncNativeTheme } from '../utils/nativeBridge';

const STORAGE_KEY = 'xingce_minimal_payload_v2';
const AUTH_TOKEN_KEY = 'xiaoan_auth_token_v1';
const AUTH_USER_KEY = 'xiaoan_auth_user_v1';

export interface AccountUser {
  id: string;
  username?: string;
  nickname: string;
  avatarUrl?: string;
  avatarPreset?: string;
  authProvider: 'local' | 'account' | 'wechat';
  wechatBound?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

/**
 * 讲义阅读字号档位。
 *
 * 存在 `preferences.readerFontScale`：core 的 `migratePayload` / `mergeSyncPayloads`
 * 都用对象展开合并 preferences，未知键会原样保留并随备份/云同步带走，因此无需改 core 类型。
 */
export type ReaderFontScale = 'small' | 'medium' | 'large';

export const DEFAULT_READER_FONT_SCALE: ReaderFontScale = 'medium';

type ReaderPreferences = UserPreferences & { readerFontScale?: ReaderFontScale };

export function resolveReaderFontScale(prefs: UserPreferences | null | undefined): ReaderFontScale {
  const raw = (prefs as ReaderPreferences | null | undefined)?.readerFontScale;
  return raw === 'small' || raw === 'large' ? raw : DEFAULT_READER_FONT_SCALE;
}

/** 生成可传给 updatePreferences 的补丁（带额外键，避免调用处做类型断言） */
export function readerFontScalePatch(
  scale: ReaderFontScale
): Partial<UserPreferences> & { readerFontScale: ReaderFontScale } {
  return { readerFontScale: scale };
}

function loadSavedAuth(): { token: string | null; user: AccountUser | null } {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY) || null;
    const rawUser = localStorage.getItem(AUTH_USER_KEY);
    const user = rawUser ? (JSON.parse(rawUser) as AccountUser) : null;
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

function hydratePayload(parsed: Partial<SyncPayload>): SyncPayload {
  const mergedPrefs: UserPreferences = { ...DEFAULT_PREFERENCES, ...(parsed.preferences ?? {}) };
  if (mergedPrefs.targetExamName === '2027安徽省考' && mergedPrefs.targetExamDate === '2027-03-13') {
    mergedPrefs.targetExamDate = '2027-03-14';
  }
  const mergedProfile: UserProfile = { ...DEFAULT_PROFILE, ...(parsed.profile ?? {}) };
  return {
    ...createEmptyPayload(),
    ...parsed,
    preferences: mergedPrefs,
    profile: mergedProfile,
    // 老存档里可能有改名前的旧 id（视如敝履 / 百家齐放）。不归一的话，改名后的成语会变成
    // 两个键并存：复习只写新键、详情读旧键，于是「复习完仍待复习」，同步还会把旧键反复带回。
    // 归一必须在「读进内存」这一层完成，UI 只拿得到一份正确的 map。
    idiomProgress: normalizeIdiomProgress(parsed.idiomProgress ?? {}),
    idiomXp: parsed.idiomXp ?? 0,
    idiomBestStreak: parsed.idiomBestStreak ?? 0,
    customIdioms: parsed.customIdioms ?? [],
    shenlunSavedIds: parsed.shenlunSavedIds ?? [],
    shenlunMasteredIds: parsed.shenlunMasteredIds ?? [],
    theoryProgress: parsed.theoryProgress ?? {},
    lectureProgress: parsed.lectureProgress ?? {},
  };
}

function loadInitialPayload(): SyncPayload {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyPayload();
    return hydratePayload(JSON.parse(raw) as Partial<SyncPayload>);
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
function mergeLocalWithRemote(local: SyncPayload, remote: SyncPayload): SyncPayload {
  return mergeSyncPayloads(local, remote, { localResetAt: 'clamp' });
}

function resolveApiOrigin(preferredServerUrl?: string): string {
  const cleaned = String(preferredServerUrl || '').trim().replace(/\/+$/, '');
  if (cleaned && /^https?:\/\//i.test(cleaned)) return cleaned;
  return getOfficialPortalOrigin();
}

export function useAppStore() {
  const [payload, setPayload] = useState<SyncPayload>(loadInitialPayload);
  const payloadRef = useRef<SyncPayload>(payload);
  payloadRef.current = payload;

  const initialAuth = useRef(loadSavedAuth()).current;
  const [authToken, setAuthToken] = useState<string | null>(initialAuth.token);
  const [authUser, setAuthUser] = useState<AccountUser | null>(initialAuth.user);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');
  // 登录过期全局提示：401 时置位，App 顶部横幅据此展示，不必等用户去「我的」页
  const [sessionExpired, setSessionExpired] = useState(false);
  const lastRemoteAppliedAtRef = useRef<number>(0);
  // 每次「一次练习结束」（刷题记录 / 专注 / 思维 / 模考落库）后立即触发一次云同步
  const [practiceSyncTick, setPracticeSyncTick] = useState(0);

  const persistAuth = useCallback((token: string | null, user: AccountUser | null) => {
    setAuthToken(token);
    setAuthUser(user);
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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setStorageWarning(null);
    } catch {
      setStorageWarning('本机存储空间不足或处于无痕模式，建议尽快在「我的 → 本地备份」导出 JSON 备份以免进度丢失。');
    }
  }, [payload]);

  // Cross-tab storage synchronization: prevent stale tab overwrites when /app/ is open in multiple tabs
  useEffect(() => {
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === STORAGE_KEY && ev.newValue) {
        try {
          const incoming = hydratePayload(JSON.parse(ev.newValue) as Partial<SyncPayload>);
          if (incoming.updatedAt > payloadRef.current.updatedAt) {
            const merged = mergeLocalWithRemote(payloadRef.current, incoming);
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
    const theme = payload.preferences.theme;
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#000000' : '#FFFFFF');
    }
    syncNativeTheme(theme);
  }, [payload.preferences.theme]);

  // 讲义字号档位同步到 <html data-reader-scale>，由 CSS 变量 --reader-font-scale 生效
  useEffect(() => {
    document.documentElement.setAttribute(
      'data-reader-scale',
      resolveReaderFontScale(payload.preferences)
    );
  }, [payload.preferences]);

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
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      records: [record, ...prev.records].slice(0, 600),
    }));
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addMistakes = useCallback((items: MistakeItem[]) => {
    if (items.length === 0) return;
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: [...items, ...prev.mistakes].slice(0, 400),
    }));
  }, []);

  const toggleMistakeMastered = useCallback((id: string) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: prev.mistakes.map((m) => (m.id === id ? { ...m, mastered: !m.mastered } : m)),
    }));
  }, []);

  const deleteMistake = useCallback((id: string) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: prev.mistakes.filter((m) => m.id !== id),
    }));
  }, []);

  const clearMasteredMistakes = useCallback(() => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mistakes: prev.mistakes.filter((m) => !m.mastered),
    }));
  }, []);

  const addFocusSession = useCallback((session: FocusSession) => {
    setPayload((prev) => {
      // Secondary idempotent deduplication guard
      if (prev.focusSessions.some((s) => s.id === session.id)) return prev;
      return {
        ...prev,
        updatedAt: Date.now(),
        focusSessions: [session, ...prev.focusSessions].slice(0, 300),
      };
    });
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addCognitiveScore = useCallback((score: CognitiveScore) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      cognitiveScores: [score, ...prev.cognitiveScores].slice(0, 400),
    }));
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const addMockExam = useCallback((entry: MockExamEntry) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mockExams: [entry, ...(prev.mockExams ?? [])].slice(0, 120),
    }));
    setPracticeSyncTick((n) => n + 1);
  }, []);

  const deleteMockExam = useCallback((id: string) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mockExams: (prev.mockExams ?? []).filter((e) => e.id !== id),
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
      const dup = findDuplicateIdiom(input.word, payloadRef.current.customIdioms ?? []);
      if (dup.exists && dup.entry) {
        return dup.entry;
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
        if (findDuplicateIdiom(entry.word, prev.customIdioms ?? []).exists) return prev;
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
    setPayload((prev) => {
      const nextProgress = { ...(prev.idiomProgress ?? {}) };
      delete nextProgress[id];
      return {
        ...prev,
        updatedAt: Date.now(),
        customIdioms: (prev.customIdioms ?? []).filter((c) => c.id !== id),
        idiomProgress: nextProgress,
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
      const merged = mergeLocalWithRemote(payloadRef.current, sanitized);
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
    (token: string, user: AccountUser, remotePayload?: SyncPayload) => {
      persistAuth(token, user);
      setSessionExpired(false);
      const now = Date.now();
      lastRemoteAppliedAtRef.current = now;
      setLastSyncedAt(now);
      if (remotePayload) {
        setPayload((local) => {
          const merged = mergeLocalWithRemote(local, remotePayload);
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
          headers: { 'Content-Type': 'application/json' },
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
          headers: { 'Content-Type': 'application/json' },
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
      const base = resolveApiOrigin(payloadRef.current.preferences.serverUrl);
      if (!base) return { ok: false, message: '未配置服务器地址' };
      if (!silent) {
        setSyncStatus('syncing');
        setSyncMessage('正在与云端无损合并…');
      }
      try {
        const res = await fetch(`${base}/api/account/sync`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ payload: payloadRef.current }),
        });
        const data = (await res.json()) as {
          ok: boolean;
          user?: AccountUser;
          payload?: SyncPayload;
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
        if (!res.ok || !data.ok || !data.payload) {
          const msg = data.error || `云同步失败 (${res.status})`;
          if (!silent) {
            setSyncStatus('error');
            setSyncMessage(msg);
          }
          return { ok: false, message: msg };
        }
        if (data.user) {
          applyAuthenticatedPayload(authToken, data.user, data.payload);
        } else {
          setLastSyncedAt(Date.now());
        }
        // 服务端因超出上限截断了最旧的条目时如实告知，不再静默丢数据。
        const droppedTotal = Object.values(data.dropped ?? {}).reduce((s, n) => s + (Number(n) || 0), 0);
        const okMsg =
          droppedTotal > 0
            ? `云端已同步 · 超出上限，已丢弃 ${droppedTotal} 条最旧记录 · ${new Date().toLocaleTimeString()}`
            : `云端已同步 · ${new Date().toLocaleTimeString()}`;
        setSyncStatus('ok');
        setSyncMessage(okMsg);
        return { ok: true, message: okMsg };
      } catch {
        if (!silent) {
          setSyncStatus('error');
          setSyncMessage('当前离线，数据已安全保存在本机');
        }
        return { ok: false, message: '当前离线，数据已安全保存在本机' };
      }
    },
    [authToken, persistAuth, applyAuthenticatedPayload]
  );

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

  // Quietly auto-sync 4.5s after local changes whenever signed in
  useEffect(() => {
    if (!authToken) return;
    if (payload.updatedAt <= lastRemoteAppliedAtRef.current + 500) return;
    const timer = window.setTimeout(() => {
      // 定时器到点时再确认一次：若这期间已被「练习完成即时同步」带上云端，就不再重复上传
      if (payload.updatedAt <= lastRemoteAppliedAtRef.current + 500) return;
      void syncAccountNow(true);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [authToken, payload.updatedAt, syncAccountNow]);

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
      // 这三项没有时间戳，水位过滤管不到；若一起清成 0／空数组，
      // 下一次云合并会从云端把旧值取回来（取最大／并集），等于「清空后经验值复活」。
      // 语义定案（陈陈 2026-12-04）：清空学习记录不清经验值与已掌握内容，按钮文案已写明。
      shenlunMasteredIds: prev.shenlunMasteredIds ?? [],
      idiomXp: prev.idiomXp ?? 0,
      idiomBestStreak: prev.idiomBestStreak ?? 0,
      updatedAt: Date.now(),
    }));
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
    setSyncStatus('syncing');
    setSyncMessage('正在同步...');
    try {
      const res = await fetch(`${base}/api/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: syncKey, payload }),
      });
      const json = (await res.json()) as { ok: boolean; payload?: SyncPayload; error?: string };
      if (!res.ok || !json.ok || !json.payload) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      setPayload((local) => ({
        ...mergeLocalWithRemote(local, json.payload!),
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
    authToken,
    authUser,
    lastSyncedAt,
    storageWarning,
    syncStatus,
    syncMessage,
    sessionExpired,
    dismissSessionExpired,
    updatePreferences,
    updateProfile,
    updateLectureProgress,
    registerAccount,
    loginAccount,
    logoutAccount,
    deleteAccount,
    syncAccountNow,
    recordLastActivity,
    addPracticeRecord,
    addMistakes,
    toggleMistakeMastered,
    deleteMistake,
    clearMasteredMistakes,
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
  };
}
