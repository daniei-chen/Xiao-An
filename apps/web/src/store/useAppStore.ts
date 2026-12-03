import { useCallback, useEffect, useState } from 'react';
import {
  CognitiveScore,
  DEFAULT_PREFERENCES,
  FocusSession,
  IdiomReviewOutcome,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
  createEmptyPayload,
  mergeSyncPayloads,
  recordIdiomReview,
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
      shenlunSavedIds: parsed.shenlunSavedIds ?? [],
      shenlunMasteredIds: parsed.shenlunMasteredIds ?? [],
    };
  } catch {
    return createEmptyPayload();
  }
}

export function useAppStore() {
  const [payload, setPayload] = useState<SyncPayload>(loadInitialPayload);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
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
    setPayload((prev) => ({
      ...prev,
      updatedAt: Date.now(),
      focusSessions: [session, ...prev.focusSessions].slice(0, 300),
    }));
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

  const recordIdiomOutcome = useCallback(
    (idiomId: string, outcome: IdiomReviewOutcome, sessionStreak = 0) => {
      let computed = recordIdiomReview(undefined, idiomId, outcome);
      setPayload((prev) => {
        const curMap = prev.idiomProgress ?? {};
        computed = recordIdiomReview(curMap[idiomId], idiomId, outcome);
        return {
          ...prev,
          updatedAt: Date.now(),
          idiomProgress: {
            ...curMap,
            [idiomId]: computed.nextState,
          },
          idiomXp: (prev.idiomXp ?? 0) + computed.xpDelta,
          idiomBestStreak: Math.max(prev.idiomBestStreak ?? 0, sessionStreak),
        };
      });
      return computed;
    },
    []
  );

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

  const importPayloadJson = useCallback((jsonText: string): boolean => {
    try {
      const incoming = JSON.parse(jsonText) as SyncPayload;
      if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
        return false;
      }
      setPayload((prev) => mergeSyncPayloads(prev, incoming));
      return true;
    } catch {
      return false;
    }
  }, []);

  const clearLocalRecords = useCallback(() => {
    setPayload((prev) => ({
      ...createEmptyPayload(),
      preferences: prev.preferences,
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
      setSyncMessage('离线单机可正常使用；如需多端同步，请先填写服务器地址（如 http://192.168.x.x:3870）');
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
    syncStatus,
    syncMessage,
    updatePreferences,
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
    reviveIdiom,
    toggleShenlunSaved,
    toggleShenlunMastered,
    importPayloadJson,
    clearLocalRecords,
    syncWithServer,
  };
}
