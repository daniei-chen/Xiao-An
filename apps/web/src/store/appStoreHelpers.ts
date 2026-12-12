import {
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  SyncPayload,
  SYNC_LIMITS,
  UserPreferences,
  UserProfile,
  createEmptyPayload,
  normalizeIdiomProgress,
} from '@xingce/core';

export const STORAGE_KEY = 'xingce_minimal_payload_v2';
export const SYNC_BODY_LIMIT = 4 * 1024 * 1024;
export const SYNC_CAPACITY_WARNING = '学习数据已超过云端同步容量，请在「我的 → 本地备份」导出 JSON。';
export const AUTH_TOKEN_KEY = 'xiaoan_auth_token_v1';
export const AUTH_USER_KEY = 'xiaoan_auth_user_v1';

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

export interface CloudSnapshotMeta {
  id: string;
  label: string;
  note?: string;
  sizeBytes: number;
  createdAt: number;
  recordCount: number;
  mistakeCount: number;
}

export interface CloudSyncStats {
  profileBytes: number;
  updatedAt: number | null;
  snapshotCount: number;
  snapshotBytes: number;
  maxSnapshots: number;
}

export type ReaderFontScale = 'small' | 'medium' | 'large';
export const DEFAULT_READER_FONT_SCALE: ReaderFontScale = 'medium';
type ReaderPreferences = UserPreferences & { readerFontScale?: ReaderFontScale };

export function exceedsSyncCapacity(payload: SyncPayload, body: string): boolean {
  return payload.mistakes.length > SYNC_LIMITS.mistakes || new Blob([body]).size > SYNC_BODY_LIMIT;
}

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

export function loadSavedAuth(): { token: string | null; user: AccountUser | null } {
  try {
    const token = localStorage.getItem(AUTH_TOKEN_KEY) || null;
    const rawUser = localStorage.getItem(AUTH_USER_KEY);
    const user = rawUser ? (JSON.parse(rawUser) as AccountUser) : null;
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function hydratePayload(parsed: Partial<SyncPayload>): SyncPayload {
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
    idiomProgress: normalizeIdiomProgress(parsed.idiomProgress ?? {}),
    idiomXp: parsed.idiomXp ?? 0,
    idiomBestStreak: parsed.idiomBestStreak ?? 0,
    customIdioms: parsed.customIdioms ?? [],
    shenlunSavedIds: parsed.shenlunSavedIds ?? [],
    shenlunMasteredIds: parsed.shenlunMasteredIds ?? [],
    theoryProgress: parsed.theoryProgress ?? {},
    lectureProgress: parsed.lectureProgress ?? {},
    planTodos: Array.isArray(parsed.planTodos) ? parsed.planTodos : [],
  };
}
