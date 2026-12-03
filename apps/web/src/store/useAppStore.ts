import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CognitiveScore,
  DEFAULT_PREFERENCES,
  FocusSession,
  IdiomEntry,
  IdiomReviewOutcome,
  LastActivityHint,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
  createEmptyPayload,
  mergeSyncPayloads,
  recordIdiomReview,
  sanitizeImportedPayload,
  uid,
} from '@xingce/core';
import { isRunningInCapacitor, syncNativeTheme } from '../utils/nativeBridge';

const STORAGE_KEY = 'xingce_minimal_payload_v2';

function loadInitialPayload(): SyncPayload {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyPayload();
    const parsed = JSON.parse(raw) as SyncPayload;
    const mergedPrefs: UserPreferences = { ...DEFAULT_PREFERENCES, ...(parsed.preferences ?? {}) };
    // Auto-migrate previously saved 2027安徽省考 preset from 03-13 to 03-14
    if (mergedPrefs.targetExamName === '2027安徽省考' && mergedPrefs.targetExamDate === '2027-03-13') {
      mergedPrefs.targetExamDate = '2027-03-14';
    }
    return {
      ...createEmptyPayload(),
      ...parsed,
      preferences: mergedPrefs,
      idiomProgress: parsed.idiomProgress ?? {},
      idiomXp: parsed.idiomXp ?? 0,
      idiomBestStreak: parsed.idiomBestStreak ?? 0,
      customIdioms: parsed.customIdioms ?? [],
      shenlunSavedIds: parsed.shenlunSavedIds ?? [],
      shenlunMasteredIds: parsed.shenlunMasteredIds ?? [],
      theoryProgress: parsed.theoryProgress ?? {},
    };
  } catch {
    return createEmptyPayload();
  }
}

export function useAppStore() {
  const [payload, setPayload] = useState<SyncPayload>(loadInitialPayload);
  const payloadRef = useRef<SyncPayload>(payload);
  payloadRef.current = payload;

  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      setStorageWarning(null);
    } catch {
      setStorageWarning('本机存储空间不足或处于无痕模式，建议尽快在「我的 → 本地备份」导出 JSON 备份以免进度丢失。');
    }
  }, [payload]);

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
  }, []);

  const addCognitiveScore = useCallback((score: CognitiveScore) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      cognitiveScores: [score, ...prev.cognitiveScores].slice(0, 400),
    }));
  }, []);

  const addMockExam = useCallback((entry: MockExamEntry) => {
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      mockExams: [entry, ...(prev.mockExams ?? [])].slice(0, 120),
    }));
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
      setPayload((prev) => ({
        ...prev,
        updatedAt: Date.now(),
        customIdioms: [entry, ...(prev.customIdioms ?? [])].slice(0, 300),
      }));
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

  const clearLocalRecords = useCallback(() => {
    setPayload((prev) => ({
      ...createEmptyPayload(),
      preferences: prev.preferences,
      customIdioms: prev.customIdioms ?? [],
      shenlunSavedIds: prev.shenlunSavedIds ?? [],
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
    storageWarning,
    syncStatus,
    syncMessage,
    updatePreferences,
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
