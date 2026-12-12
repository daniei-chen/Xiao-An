import type { ErrataPatchItem } from '@xingce/core';
import { getOfficialPortalOrigin } from './nativeBridge';

const CACHE_KEY = 'xiaoan_errata_patches_v1';

interface CachedPatchesPayload {
  updatedAt: number;
  patches: ErrataPatchItem[];
}

let inMemoryMap: Record<string, ErrataPatchItem> | null = null;

function indexPatches(list: ErrataPatchItem[]): Record<string, ErrataPatchItem> {
  const map: Record<string, ErrataPatchItem> = {};
  for (const item of list) {
    if (item && typeof item.questionId === 'string' && item.questionId.trim() && item.correctionNote) {
      map[item.questionId.trim()] = item;
    }
  }
  return map;
}

function loadCachedPatches(): Record<string, ErrataPatchItem> {
  if (inMemoryMap) return inMemoryMap;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) {
      inMemoryMap = {};
      return inMemoryMap;
    }
    const parsed = JSON.parse(raw) as Partial<CachedPatchesPayload>;
    inMemoryMap = indexPatches(Array.isArray(parsed?.patches) ? parsed.patches : []);
    return inMemoryMap;
  } catch {
    inMemoryMap = {};
    return inMemoryMap;
  }
}

/** 仅同步管理员审核通过的单题勘误备注（零全量题库下发），离线时读取本地缓存。 */
export async function refreshErrataPatches(): Promise<{ count: number; updatedAt: number }> {
  const origin = getOfficialPortalOrigin();
  if (!origin) {
    const map = loadCachedPatches();
    return { count: Object.keys(map).length, updatedAt: 0 };
  }
  try {
    const res = await fetch(`${origin}/api/errata/patches`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { ok?: boolean; updatedAt?: number; patches?: unknown };
    if (!data?.ok) throw new Error('invalid');
    const { sanitizeErrataPatchList } = await import('@xingce/core/v090MaturityOs');
    const clean = sanitizeErrataPatchList(data.patches);
    const updatedAt = Number(data.updatedAt || 0);
    inMemoryMap = indexPatches(clean);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ updatedAt, patches: clean }));
    } catch {
      // ignore storage quota
    }
    return { count: clean.length, updatedAt };
  } catch {
    const map = loadCachedPatches();
    return { count: Object.keys(map).length, updatedAt: 0 };
  }
}

export function getErrataPatchForQuestion(questionId: string | null | undefined): ErrataPatchItem | null {
  const key = String(questionId ?? '').trim();
  if (!key) return null;
  return loadCachedPatches()[key] ?? null;
}

export function getCachedErrataCount(): number {
  return Object.keys(loadCachedPatches()).length;
}
