import {
  CognitiveScore,
  FocusSession,
  IdiomMemoryState,
  MistakeItem,
  MockExamEntry,
  PracticeRecord,
  SyncPayload,
  UserPreferences,
} from './types.js';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'light',
  keypadOrder: 'asc',
  stylusMode: false,
  quickFeedback: false,
  soundEnabled: true,
  serverUrl: '',
  syncKey: '',
  keypadScale: 1,
  keypadOffsetX: 0,
  targetExamName: '',
  targetExamDate: '',
  toleranceScale: 'standard',
};

export function createEmptyPayload(): SyncPayload {
  return {
    version: 1,
    updatedAt: 0,
    preferences: { ...DEFAULT_PREFERENCES },
    records: [],
    mistakes: [],
    focusSessions: [],
    cognitiveScores: [],
    mockExams: [],
    idiomProgress: {},
    idiomXp: 0,
    idiomBestStreak: 0,
    shenlunSavedIds: [],
    shenlunMasteredIds: [],
  };
}

function mergeById<T extends { id: string; timestamp?: number }>(
  a: T[],
  b: T[],
  maxItems = 500
): T[] {
  const map = new Map<string, T>();
  for (const item of a) map.set(item.id, item);
  for (const item of b) {
    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
    } else {
      const existingTs = existing.timestamp ?? 0;
      const incomingTs = item.timestamp ?? 0;
      if (incomingTs >= existingTs) {
        map.set(item.id, { ...existing, ...item });
      }
    }
  }
  return Array.from(map.values())
    .sort((x, y) => (y.timestamp ?? 0) - (x.timestamp ?? 0))
    .slice(0, maxItems);
}

function mergeIdiomProgress(
  a: Record<string, IdiomMemoryState>,
  b: Record<string, IdiomMemoryState>
): Record<string, IdiomMemoryState> {
  const out: Record<string, IdiomMemoryState> = { ...a };
  for (const [id, incoming] of Object.entries(b)) {
    const prev = out[id];
    if (!prev) {
      out[id] = incoming;
    } else {
      const newer = (incoming.lastSeenAt ?? 0) >= (prev.lastSeenAt ?? 0) ? incoming : prev;
      out[id] = {
        ...newer,
        seenCount: Math.max(prev.seenCount, incoming.seenCount),
        correctCount: Math.max(prev.correctCount, incoming.correctCount),
        wrongCount: Math.max(prev.wrongCount, incoming.wrongCount),
      };
    }
  }
  return out;
}

export function mergeSyncPayloads(local: SyncPayload, remote: SyncPayload): SyncPayload {
  const useRemotePrefs = (remote.updatedAt ?? 0) > (local.updatedAt ?? 0);
  const mergedMistakes = mergeMistakes(local.mistakes ?? [], remote.mistakes ?? []);
  return {
    version: Math.max(local.version ?? 1, remote.version ?? 1),
    updatedAt: Math.max(local.updatedAt ?? 0, remote.updatedAt ?? 0, Date.now()),
    preferences: useRemotePrefs
      ? { ...DEFAULT_PREFERENCES, ...local.preferences, ...remote.preferences }
      : { ...DEFAULT_PREFERENCES, ...remote.preferences, ...local.preferences },
    records: mergeById<PracticeRecord>(local.records ?? [], remote.records ?? [], 600),
    mistakes: mergedMistakes,
    focusSessions: mergeById<FocusSession>(local.focusSessions ?? [], remote.focusSessions ?? [], 300),
    cognitiveScores: mergeById<CognitiveScore>(
      local.cognitiveScores ?? [],
      remote.cognitiveScores ?? [],
      400
    ),
    mockExams: mergeById<MockExamEntry>(local.mockExams ?? [], remote.mockExams ?? [], 120),
    idiomProgress: mergeIdiomProgress(local.idiomProgress ?? {}, remote.idiomProgress ?? {}),
    idiomXp: Math.max(local.idiomXp ?? 0, remote.idiomXp ?? 0),
    idiomBestStreak: Math.max(local.idiomBestStreak ?? 0, remote.idiomBestStreak ?? 0),
    shenlunSavedIds: Array.from(
      new Set([...(local.shenlunSavedIds ?? []), ...(remote.shenlunSavedIds ?? [])])
    ),
    shenlunMasteredIds: Array.from(
      new Set([...(local.shenlunMasteredIds ?? []), ...(remote.shenlunMasteredIds ?? [])])
    ),
  };
}

function mergeMistakes(a: MistakeItem[], b: MistakeItem[]): MistakeItem[] {
  const map = new Map<string, MistakeItem>();
  for (const m of a) map.set(m.id, m);
  for (const m of b) {
    const prev = map.get(m.id);
    if (!prev) {
      map.set(m.id, m);
    } else {
      map.set(m.id, {
        ...prev,
        ...m,
        mastered: Boolean(prev.mastered || m.mastered),
      });
    }
  }
  return Array.from(map.values())
    .sort((x, y) => y.timestamp - x.timestamp)
    .slice(0, 400);
}

export interface ReviewStatsSummary {
  totalQuestions: number;
  totalCorrect: number;
  overallAccuracy: number;
  avgSecPerQuestion: number;
  todayQuestions: number;
  todayFocusMinutes: number;
  totalFocusMinutes: number;
  activeMistakesCount: number;
}

export function computeReviewSummary(payload: SyncPayload, nowMs = Date.now()): ReviewStatsSummary {
  const startOfDay = new Date(nowMs);
  startOfDay.setHours(0, 0, 0, 0);
  const todayStart = startOfDay.getTime();

  let totalQuestions = 0;
  let totalCorrect = 0;
  let totalDurationMs = 0;
  let todayQuestions = 0;

  for (const r of payload.records) {
    totalQuestions += r.totalCount;
    totalCorrect += r.correctCount;
    totalDurationMs += r.durationMs;
    if (r.timestamp >= todayStart) {
      todayQuestions += r.totalCount;
    }
  }

  let totalFocusSec = 0;
  let todayFocusSec = 0;
  for (const f of payload.focusSessions) {
    totalFocusSec += f.actualSeconds;
    if (f.timestamp >= todayStart) {
      todayFocusSec += f.actualSeconds;
    }
  }

  return {
    totalQuestions,
    totalCorrect,
    overallAccuracy: totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
    avgSecPerQuestion:
      totalQuestions > 0 ? Math.round((totalDurationMs / 1000 / totalQuestions) * 10) / 10 : 0,
    todayQuestions,
    todayFocusMinutes: Math.round(todayFocusSec / 60),
    totalFocusMinutes: Math.round(totalFocusSec / 60),
    activeMistakesCount: payload.mistakes.filter((m) => !m.mastered).length,
  };
}

export interface DailyTrendPoint {
  dateLabel: string; // MM-DD
  accuracy: number;
  avgSec: number;
  questions: number;
}

export function computeDailyTrends(records: PracticeRecord[], days = 7, nowMs = Date.now()): DailyTrendPoint[] {
  const result: DailyTrendPoint[] = [];
  const baseDate = new Date(nowMs);
  baseDate.setHours(0, 0, 0, 0);

  for (let offset = days - 1; offset >= 0; offset--) {
    const dayStart = baseDate.getTime() - offset * 86400_000;
    const dayEnd = dayStart + 86400_000;
    const d = new Date(dayStart);
    const label = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const dayRecords = records.filter((r) => r.timestamp >= dayStart && r.timestamp < dayEnd);
    const q = dayRecords.reduce((s, r) => s + r.totalCount, 0);
    const c = dayRecords.reduce((s, r) => s + r.correctCount, 0);
    const ms = dayRecords.reduce((s, r) => s + r.durationMs, 0);

    result.push({
      dateLabel: label,
      accuracy: q > 0 ? Math.round((c / q) * 100) : 0,
      avgSec: q > 0 ? Math.round((ms / 1000 / q) * 10) / 10 : 0,
      questions: q,
    });
  }
  return result;
}

export interface WeaknessRankItem {
  subType: string;
  label: string;
  attempts: number;
  accuracy: number;
  avgSec: number;
}

export function computeWeaknessRanking(records: PracticeRecord[]): WeaknessRankItem[] {
  const map = new Map<
    string,
    { label: string; total: number; correct: number; ms: number }
  >();
  for (const r of records) {
    const prev = map.get(r.subType) ?? {
      label: r.subTypeLabel,
      total: 0,
      correct: 0,
      ms: 0,
    };
    prev.total += r.totalCount;
    prev.correct += r.correctCount;
    prev.ms += r.durationMs;
    map.set(r.subType, prev);
  }
  return Array.from(map.entries())
    .map(([subType, s]) => ({
      subType,
      label: s.label,
      attempts: s.total,
      accuracy: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
      avgSec: s.total > 0 ? Math.round((s.ms / 1000 / s.total) * 10) / 10 : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.avgSec - a.avgSec);
}

export interface HeatmapDayCell {
  dateKey: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function computeHeatmap28Days(
  records: PracticeRecord[],
  nowMs = Date.now()
): HeatmapDayCell[] {
  const baseDate = new Date(nowMs);
  baseDate.setHours(0, 0, 0, 0);
  const cells: HeatmapDayCell[] = [];

  for (let offset = 27; offset >= 0; offset--) {
    const start = baseDate.getTime() - offset * 86400_000;
    const end = start + 86400_000;
    const d = new Date(start);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const label = `${d.getMonth() + 1}/${d.getDate()}`;
    const count = records
      .filter((r) => r.timestamp >= start && r.timestamp < end)
      .reduce((s, r) => s + r.totalCount, 0);
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count < 10 ? 1 : count < 25 ? 2 : count < 50 ? 3 : 4;
    cells.push({ dateKey, label, count, level });
  }
  return cells;
}

export interface AbilityAxisPoint {
  id: string;
  label: string;
  score: number; // 0..100
}

export function computeAbilityRadar(payload: SyncPayload): AbilityAxisPoint[] {
  const calcAcc = (cat: string): number => {
    const list = payload.records.filter((r) => r.category === cat);
    const tot = list.reduce((s, r) => s + r.totalCount, 0);
    if (tot === 0) return 0;
    const cor = list.reduce((s, r) => s + r.correctCount, 0);
    return Math.round((cor / tot) * 100);
  };

  const cogList = payload.cognitiveScores ?? [];
  const cogScore =
    cogList.length === 0
      ? 0
      : Math.min(
          100,
          Math.round(cogList.slice(0, 12).reduce((s, c) => s + Math.min(100, c.score), 0) / Math.min(12, cogList.length))
        );

  return [
    { id: 'basic_calc', label: '基础速算', score: calcAcc('basic_calc') },
    { id: 'data_analysis', label: '资料专项', score: calcAcc('data_analysis') },
    { id: 'one_table', label: '一表通算', score: calcAcc('one_table') },
    { id: 'number_series', label: '数字推理', score: calcAcc('number_series') },
    { id: 'cognitive', label: '思维敏捷', score: cogScore },
  ];
}

export function formatMistakesForExport(mistakes: MistakeItem[]): string {
  const active = mistakes.filter((m) => !m.mastered);
  const target = active.length > 0 ? active : mistakes;
  const lines = [
    `# 行测小助手 · 错题复盘清单（共 ${target.length} 题）`,
    `> 导出时间：${new Date().toLocaleString()}`,
    '',
  ];
  target.forEach((m, idx) => {
    lines.push(`## ${idx + 1}. [${m.subTypeLabel}] ${m.prompt}`);
    if (m.materialText) {
      lines.push(`- **题干材料**：${m.materialText.replace(/\n/g, ' ')}`);
    }
    lines.push(`- **错填**：${m.userAnswer} ｜ **正解**：${m.expectedAnswer}`);
    lines.push(`- **核心公式**：${m.formula}`);
    lines.push(`- **解析**：${m.explanation}`);
    lines.push('');
  });
  return lines.join('\n');
}

