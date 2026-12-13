import {
  SyncPayload,
  SYNC_LIMITS,
  UserPreferences,
  canonicalFsrsCardKey,
  migratePayload,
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
  return migratePayload(parsed);
}

const QUOTA_COMPACT_THRESHOLD_BYTES = Math.round(3.2 * 1024 * 1024);

export function estimateUtf8Bytes(text: string): number {
  try {
    return new Blob([text]).size;
  } catch {
    return text.length * 2;
  }
}

export function shouldAutoCompactStorage(serializedJson: string): boolean {
  return estimateUtf8Bytes(serializedJson) > QUOTA_COMPACT_THRESHOLD_BYTES;
}

/**
 * 存储配额自愈：
 * 1) 剥离已掌握错题的题目快照（保留错题本体与统计）
 * 2) 清理已被删除的错题 / 私人记忆卡遗留的孤儿 FSRS 状态
 */
export function compactPayloadForQuota(payload: SyncPayload): { payload: SyncPayload; freed: boolean } {
  let freed = false;
  const nextMistakes = payload.mistakes.map((m) => {
    if (!m.mastered || !m.questionSnapshot) return m;
    freed = true;
    const { questionSnapshot: _drop, ...rest } = m;
    return { ...rest, snapshotCompacted: true };
  });

  const activeMistakeIds = new Set(nextMistakes.map((m) => m.id));
  const activeCardIds = new Set((payload.auxiliaryState?.customMemoryCards ?? []).map((c) => c.id));
  let nextFsrsStates = payload.fsrsStates;
  if (payload.fsrsStates) {
    const cleanedFsrs: NonNullable<SyncPayload['fsrsStates']> = {};
    let fsrsChanged = false;
    for (const [rawKey, state] of Object.entries(payload.fsrsStates)) {
      const canonical = canonicalFsrsCardKey(rawKey);
      if (canonical.startsWith('mistake:')) {
        const mId = canonical.slice('mistake:'.length);
        if (!activeMistakeIds.has(mId)) {
          fsrsChanged = true;
          continue;
        }
      } else if (canonical.startsWith('custom_card:')) {
        const cId = canonical.slice('custom_card:'.length);
        if (!activeCardIds.has(cId)) {
          fsrsChanged = true;
          continue;
        }
      }
      if (canonical !== rawKey) fsrsChanged = true;
      cleanedFsrs[canonical] = state.cardId === canonical ? state : { ...state, cardId: canonical };
    }
    if (fsrsChanged) {
      freed = true;
      nextFsrsStates = Object.keys(cleanedFsrs).length > 0 ? cleanedFsrs : undefined;
    }
  }

  if (!freed) return { payload, freed: false };
  const nextPayload: SyncPayload = {
    ...payload,
    mistakes: nextMistakes,
  };
  if (nextFsrsStates) {
    nextPayload.fsrsStates = nextFsrsStates;
  } else {
    delete nextPayload.fsrsStates;
  }
  return {
    freed: true,
    payload: nextPayload,
  };
}

export async function maybeGzipJsonBody(jsonText: string): Promise<Blob | null> {
  if (typeof CompressionStream !== 'function' || estimateUtf8Bytes(jsonText) <= 8192) {
    return null;
  }
  try {
    const cs = new CompressionStream('gzip');
    const writer = cs.writable.getWriter();
    await writer.write(new TextEncoder().encode(jsonText));
    await writer.close();
    return await new Response(cs.readable).blob();
  } catch {
    return null;
  }
}
