import { ThemeMode } from '@xingce/core';

interface XingceNativeBridge {
  setTheme?: (theme: string) => void;
  haptic?: (kind: string) => void;
  exitApp?: () => void;
}

declare global {
  interface Window {
    XingceNative?: XingceNativeBridge;
    __xingceHandleBack?: () => boolean;
  }
}

export const APP_VERSION = '0.0.2';
export const APP_VERSION_CODE = 12;

// Official production portal URL baked into native Android APK builds
const DEFAULT_OFFICIAL_PORTAL_URL = 'https://kaogong.art';
const CONFIGURED_PORTAL_URL = (
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_OFFICIAL_PORTAL_URL ||
  DEFAULT_OFFICIAL_PORTAL_URL
).replace(/\/+$/, '');

export interface RemoteReleaseInfo {
  appName?: string;
  version: string;
  versionCode: number;
  channel?: string;
  forceUpdate?: boolean;
  releaseDate?: string;
  sizeText?: string;
  sizeBytes?: number;
  apkReady?: boolean;
  downloadUrl: string;
  portalUrl: string;
  highlights: string[];
}

export interface UpdateCheckResult {
  status: 'update' | 'latest' | 'offline' | 'unconfigured';
  portalOrigin: string;
  release?: RemoteReleaseInfo;
  checkedAt: number;
}

const IGNORED_UPDATE_KEY = 'xiaoan_ignored_update_version';

export function getIgnoredUpdateVersion(): string {
  try {
    return localStorage.getItem(IGNORED_UPDATE_KEY) || '';
  } catch {
    return '';
  }
}

export function setIgnoredUpdateVersion(version: string): void {
  try {
    if (version) localStorage.setItem(IGNORED_UPDATE_KEY, version);
    else localStorage.removeItem(IGNORED_UPDATE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getOfficialPortalOrigin(): string {
  if (typeof window !== 'undefined' && !isRunningInCapacitor()) {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return window.location.origin;
    }
  }
  return CONFIGURED_PORTAL_URL;
}

export function isNewerVersion(current: string, remote: string): boolean {
  const parse = (v: string) => {
    const clean = String(v || '').replace(/^v/i, '').trim();
    const [core, pre] = clean.split('-');
    const nums = core.split('.').map((n) => Number.parseInt(n, 10) || 0);
    const preNum = pre ? Number.parseInt(pre.replace(/[^0-9]/g, ''), 10) || 0 : Number.MAX_SAFE_INTEGER;
    return { nums, preNum };
  };
  const a = parse(current);
  const b = parse(remote);
  for (let i = 0; i < 3; i++) {
    const av = a.nums[i] ?? 0;
    const bv = b.nums[i] ?? 0;
    if (bv !== av) return bv > av;
  }
  return b.preNum > a.preNum;
}

export function hasRemoteUpdate(release: RemoteReleaseInfo): boolean {
  if (Number.isFinite(release.versionCode) && release.versionCode > APP_VERSION_CODE) {
    return true;
  }
  return isNewerVersion(APP_VERSION, release.version);
}

export async function checkRemoteRelease(timeoutMs = 5500): Promise<UpdateCheckResult> {
  const portalOrigin = getOfficialPortalOrigin();
  const checkedAt = Date.now();
  if (!portalOrigin) {
    return { status: 'unconfigured', portalOrigin: '', checkedAt };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${portalOrigin}/api/release`, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    const data = await res.json();
    if (!res.ok || !data || !data.version) {
      return { status: 'offline', portalOrigin, checkedAt };
    }
    const release: RemoteReleaseInfo = {
      appName: data.appName || '小岸',
      version: String(data.version).replace(/^v/i, ''),
      versionCode: Number(data.versionCode ?? 0),
      channel: data.channel || 'release',
      forceUpdate: Boolean(data.forceUpdate),
      releaseDate: data.releaseDate || '',
      sizeText: data.sizeText || '',
      sizeBytes: Number(data.sizeBytes ?? 0),
      apkReady: data.apkReady !== false,
      downloadUrl: data.downloadUrl || '/download/apk',
      portalUrl: data.portalUrl || '/',
      highlights: Array.isArray(data.highlights) ? data.highlights : [],
    };
    const status = hasRemoteUpdate(release) ? 'update' : 'latest';
    return { status, portalOrigin, release, checkedAt };
  } catch {
    return { status: 'offline', portalOrigin, checkedAt };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function fetchRemoteTheoryPack<T>(
  timeoutMs = 4500
): Promise<{ ok: boolean; version?: string; cards?: T[] }> {
  const portalOrigin = getOfficialPortalOrigin();
  if (!portalOrigin) return { ok: false };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(`${portalOrigin}/api/content/theory`, {
      cache: 'no-store',
      signal: controller?.signal,
    });
    const data = await res.json();
    if (!res.ok || !data?.ok || !Array.isArray(data.cards) || data.cards.length === 0) {
      return { ok: false };
    }
    return { ok: true, version: String(data.version || ''), cards: data.cards as T[] };
  } catch {
    return { ok: false };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export async function submitFeedbackToPortal(payload: {
  kind: 'errata' | 'suggestion' | 'bug';
  targetId?: string;
  targetTitle?: string;
  message: string;
  contact?: string;
}): Promise<{ ok: boolean; message: string }> {
  const portalOrigin = getOfficialPortalOrigin();
  if (!portalOrigin) {
    return { ok: false, message: '未配置服务器地址，暂无法在线提交' };
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? window.setTimeout(() => controller.abort(), 5500) : null;
  try {
    const res = await fetch(`${portalOrigin}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        appVersion: APP_VERSION,
        versionCode: APP_VERSION_CODE,
      }),
      signal: controller?.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) {
      return { ok: false, message: data?.error || `提交失败 (${res.status})` };
    }
    return { ok: true, message: '已收到反馈，感谢你帮小岸核对内容！' };
  } catch {
    return { ok: false, message: '当前离线或服务器未连接，联网后可再试' };
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

export function isRunningInCapacitor(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.XingceNative ||
      window.location.protocol === 'capacitor:' ||
      (window.location.hostname === 'localhost' && !window.location.port)
  );
}

export function syncNativeTheme(theme: ThemeMode): void {
  try {
    window.XingceNative?.setTheme?.(theme);
  } catch {
    // ignore outside native shell
  }
}

export function triggerHaptic(kind: 'light' | 'medium' | 'success' | 'error' = 'light'): void {
  try {
    if (window.XingceNative?.haptic) {
      window.XingceNative.haptic(kind);
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      if (kind === 'error') navigator.vibrate([16, 36, 16]);
      else if (kind === 'success') navigator.vibrate(12);
      else if (kind === 'medium') navigator.vibrate(10);
      else navigator.vibrate(6);
    }
  } catch {
    // ignore unsupported environments
  }
}

// LIFO stack of back-button handlers for Android hardware back gesture
type BackHandler = () => boolean;
const backHandlers: BackHandler[] = [];

export function registerBackHandler(handler: BackHandler): () => void {
  backHandlers.push(handler);
  return () => {
    const idx = backHandlers.lastIndexOf(handler);
    if (idx >= 0) backHandlers.splice(idx, 1);
  };
}

export function dispatchNativeBack(): boolean {
  for (let i = backHandlers.length - 1; i >= 0; i--) {
    try {
      if (backHandlers[i]()) return true;
    } catch {
      // ignore handler error
    }
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.__xingceHandleBack = dispatchNativeBack;
}
