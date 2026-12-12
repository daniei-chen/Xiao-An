import { DailyReminderPref, ThemeMode } from '@xingce/core';
import { validateTheoryPack } from './theoryPackValidation';
import { APP_VERSION, APP_VERSION_CODE } from './version.generated';

export interface ApkDownloadProgressEvent {
  status: 'connecting' | 'downloading' | 'verifying' | 'permission_required' | 'ready' | 'cancelled' | 'error';
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  speedBps: number;
  message?: string;
}

interface XingceNativeBridge {
  readLearningStorage?: (key: string) => string | null;
  writeLearningStorage?: (key: string, value: string) => boolean;
  removeLearningStorage?: (key: string) => boolean;
  setTheme?: (theme: string) => void;
  haptic?: (kind: string) => void;
  exitApp?: () => void;
  supportsInAppUpdate?: () => boolean;
  startApkDownload?: (primaryUrl: string, fallbackUrl: string, version: string, expectedSha256: string) => void;
  cancelApkDownload?: () => void;
  installDownloadedApk?: () => void;
  openExternalUrl?: (url: string) => void;
  syncFocusTimerNotification?: (title: string, subtitle: string, remainingSec: number, running: boolean) => void;
  stopFocusTimerNotification?: () => void;
  setAmbientAudioFocus?: (active: boolean) => void;
  updateWidgetSnapshot?: (json: string) => boolean;
  consumeSharedText?: () => string | null;
  consumeLaunchRoute?: () => string | null;
  getNativeStorageStats?: () => string | null;
  speakText?: (text: string, rate: number) => boolean;
  stopSpeech?: () => void;
  setKeepScreenOn?: (on: boolean) => void;
  scheduleDailyReminder?: (hour: number, minute: number, enabled: boolean) => void;
  syncReminderStats?: (dueCount: number, todayAnswered: number, dailyGoal: number) => void;
  syncAudioNotification?: (active: boolean, playing: boolean, title: string, subtitle: string) => void;
  stopAudioNotification?: () => void;
}

declare global {
  interface Window {
    XingceNative?: XingceNativeBridge;
    __xingceHandleBack?: () => boolean;
    __xiaoanDownloadEvent?: (ev: ApkDownloadProgressEvent) => void;
    __xiaoanSharedText?: (text: string) => void;
    __xiaoanLaunchRoute?: (route: string) => void;
    __xiaoanTtsDone?: () => void;
    __xiaoanTtsFallback?: () => void;
  }
}

// 版本号唯一来源是根目录 version.json，由 scripts/gen-version.mjs 生成本文件同目录的
// version.generated.ts。不要在这里手写字面量——否则前端版本会跟 APK/清单漂移。
export { APP_VERSION, APP_VERSION_CODE };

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
  sha256?: string;
  apkReady?: boolean;
  downloadUrl: string;
  mirrorDownloadUrl?: string;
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
      sha256: typeof data.sha256 === 'string' ? data.sha256 : '',
      apkReady: data.apkReady !== false,
      downloadUrl: data.downloadUrl || '/download/apk',
      mirrorDownloadUrl: typeof data.mirrorDownloadUrl === 'string' ? data.mirrorDownloadUrl : '',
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
): Promise<{ ok: boolean; version?: string; cards?: T[]; reason?: string }> {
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
    if (!res.ok || !data?.ok) {
      return { ok: false, reason: 'http' };
    }
    // 结构校验不通过就整包拒收 —— 调用方必须保留本地内置包，绝不覆盖
    const check = validateTheoryPack(data.cards);
    if (!check.ok) {
      return { ok: false, reason: check.reason ?? 'invalid' };
    }
    return { ok: true, version: String(data.version || ''), cards: check.cards as T[] };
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

export function supportsNativeInAppUpdate(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return Boolean(
      window.XingceNative &&
        typeof window.XingceNative.startApkDownload === 'function' &&
        (typeof window.XingceNative.supportsInAppUpdate !== 'function' ||
          window.XingceNative.supportsInAppUpdate())
    );
  } catch {
    return false;
  }
}

const downloadListeners = new Set<(ev: ApkDownloadProgressEvent) => void>();

export function subscribeApkDownloadEvent(
  listener: (ev: ApkDownloadProgressEvent) => void
): () => void {
  downloadListeners.add(listener);
  return () => {
    downloadListeners.delete(listener);
  };
}

export function isValidSha256Hex(sha: string | undefined | null): boolean {
  return typeof sha === 'string' && /^[0-9a-fA-F]{64}$/.test(sha.trim());
}

export function isTrustedDownloadUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const proto = u.protocol.toLowerCase();
    const host = u.hostname.toLowerCase();
    const isLocalDev =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.');
    if (isLocalDev) return proto === 'http:' || proto === 'https:';
    if (proto !== 'https:') return false;
    return (
      host === 'kaogong.art' ||
      host.endsWith('.kaogong.art') ||
      host === 'github.com' ||
      host === 'objects.githubusercontent.com' ||
      host === 'release-assets.githubusercontent.com' ||
      host === 'github-releases.githubusercontent.com'
    );
  } catch {
    return false;
  }
}

export function startNativeApkDownload(
  primaryUrl: string,
  fallbackUrl: string,
  version: string,
  expectedSha256 = ''
): boolean {
  try {
    if (!window.XingceNative?.startApkDownload) return false;
    if (!isTrustedDownloadUrl(primaryUrl)) return false;
    const safeFallback = fallbackUrl && isTrustedDownloadUrl(fallbackUrl) ? fallbackUrl : '';
    if (!isValidSha256Hex(expectedSha256)) return false;
    window.XingceNative.startApkDownload(primaryUrl, safeFallback, version, expectedSha256.trim());
    return true;
  } catch {
    return false;
  }
}

export function cancelNativeApkDownload(): void {
  try {
    window.XingceNative?.cancelApkDownload?.();
  } catch {
    // ignore
  }
}

export function installNativeDownloadedApk(): void {
  try {
    window.XingceNative?.installDownloadedApk?.();
  } catch {
    // ignore
  }
}

if (typeof window !== 'undefined') {
  window.__xiaoanDownloadEvent = (ev: ApkDownloadProgressEvent) => {
    downloadListeners.forEach((fn) => {
      try {
        fn(ev);
      } catch {
        // ignore listener failure
      }
    });
  };
}

export function syncNativeTheme(theme: 'light' | 'dark', oledBlack = false): void {
  try {
    const val = theme === 'dark' && oledBlack ? 'oled' : theme;
    window.XingceNative?.setTheme?.(val);
  } catch {
    // ignore outside native shell
  }
}

export function triggerHaptic(kind: 'key' | 'light' | 'medium' | 'success' | 'error' = 'light'): void {
  try {
    if (window.XingceNative?.haptic) {
      window.XingceNative.haptic(kind);
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      if (kind === 'error') navigator.vibrate([24, 48, 32]);
      else if (kind === 'success') navigator.vibrate(12);
      else if (kind === 'medium') navigator.vibrate(10);
      else if (kind === 'key') navigator.vibrate(5);
      else navigator.vibrate(6);
    }
  } catch {
    // ignore unsupported environments
  }
}

/**
 * 分段计时「本段结束」提示：零依赖震动，不读任何设置开关。
 *
 * 存在的意义：浏览器切后台时提示音可能被挂起，震动是唯一还能落地的一下反馈。
 * - Android 原生壳优先走 XingceNative.haptic，避免和 WebView 的 vibrate 重复触发；
 * - 浏览器退回 navigator.vibrate（AndroidManifest 已声明 VIBRATE 权限）；
 * - 老设备没有震动能力时静默跳过，震动不是功能依赖。
 */
const STAGE_ALERT_PATTERN = [18, 60, 18];

export function vibrateStageAlert(): void {
  try {
    if (window.XingceNative?.haptic) {
      window.XingceNative.haptic('medium');
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(STAGE_ALERT_PATTERN);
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

export function syncNativeFocusNotification(
  title: string,
  subtitle: string,
  remainingSec: number,
  running: boolean
): void {
  try {
    window.XingceNative?.syncFocusTimerNotification?.(title, subtitle, Math.max(0, Math.round(remainingSec)), running);
  } catch {
    // ignore unsupported environments
  }
}

export function stopNativeFocusNotification(): void {
  try {
    window.XingceNative?.stopFocusTimerNotification?.();
  } catch {
    // ignore
  }
}

export function setNativeAmbientAudioFocus(active: boolean): void {
  try {
    window.XingceNative?.setAmbientAudioFocus?.(active);
  } catch {
    // ignore
  }
}

export interface WidgetSnapshotInput {
  examName: string;
  daysLeft: number;
  todayCount: number;
  rescueCount: number;
  rescueItems: string[];
}

export function syncNativeWidgetSnapshot(snapshot: WidgetSnapshotInput): void {
  try {
    window.XingceNative?.updateWidgetSnapshot?.(JSON.stringify(snapshot));
  } catch {
    // ignore
  }
}

export function consumeNativeSharedText(): string | null {
  try {
    return window.XingceNative?.consumeSharedText?.() ?? null;
  } catch {
    return null;
  }
}

export interface NativeStorageStats {
  engine: 'sqlite-wal';
  dbBytes: number;
  walBytes: number;
  keyCount: number;
  journalMode?: string;
}

export function consumeNativeLaunchRoute(): string | null {
  try {
    const raw = window.XingceNative?.consumeLaunchRoute?.();
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

export function getNativeStorageStats(): NativeStorageStats | null {
  try {
    const raw = window.XingceNative?.getNativeStorageStats?.();
    if (!raw || typeof raw !== 'string') return null;
    const parsed = JSON.parse(raw) as Partial<NativeStorageStats>;
    if (typeof parsed.dbBytes !== 'number' || typeof parsed.keyCount !== 'number') return null;
    return {
      engine: 'sqlite-wal',
      dbBytes: Math.max(0, Number(parsed.dbBytes) || 0),
      walBytes: Math.max(0, Number(parsed.walBytes) || 0),
      keyCount: Math.max(0, Number(parsed.keyCount) || 0),
      journalMode: typeof parsed.journalMode === 'string' ? parsed.journalMode : 'wal',
    };
  } catch {
    return null;
  }
}

export function speakNativeText(text: string, rate: number): boolean {
  try {
    return Boolean(window.XingceNative?.speakText?.(text, rate));
  } catch {
    return false;
  }
}

export function stopNativeSpeech(): void {
  try {
    window.XingceNative?.stopSpeech?.();
  } catch {
    // ignore unsupported environments
  }
}

export function setNativeKeepScreenOn(enabled: boolean): void {
  try {
    window.XingceNative?.setKeepScreenOn?.(Boolean(enabled));
  } catch {
    // ignore outside native shell
  }
}

export function syncNativeDailyReminder(pref: DailyReminderPref): void {
  try {
    window.XingceNative?.scheduleDailyReminder?.(
      Math.max(0, Math.min(23, Math.floor(pref.hour))),
      Math.max(0, Math.min(59, Math.floor(pref.minute))),
      Boolean(pref.enabled)
    );
  } catch {
    // ignore outside native shell
  }
}

export function syncNativeReminderStats(dueCount: number, todayAnswered: number, dailyGoal: number): void {
  try {
    window.XingceNative?.syncReminderStats?.(
      Math.max(0, Math.floor(dueCount)),
      Math.max(0, Math.floor(todayAnswered)),
      Math.max(5, Math.floor(dailyGoal))
    );
  } catch {
    // ignore outside native shell
  }
}

export function syncNativeAudioNotification(
  active: boolean,
  playing: boolean,
  title: string,
  subtitle: string
): void {
  try {
    window.XingceNative?.syncAudioNotification?.(active, playing, title, subtitle);
  } catch {
    // ignore outside native shell
  }
}

export function stopNativeAudioNotification(): void {
  try {
    window.XingceNative?.stopAudioNotification?.();
  } catch {
    // ignore outside native shell
  }
}
