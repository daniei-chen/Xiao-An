import { APP_VERSION, APP_VERSION_CODE, getOfficialPortalOrigin, isRunningInCapacitor } from './nativeBridge';

interface BufferedClientError {
  scope: string;
  message: string;
  at: number;
}

const MAX_RECENT_ERRORS = 10;
const recentErrors: BufferedClientError[] = [];
let listenerRegistered = false;

function scrubLocalMessage(raw: unknown): string {
  const str = raw instanceof Error ? `${raw.name}: ${raw.message}` : String(raw ?? 'unknown_error');
  return str
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/=]+/gi, 'Bearer [REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[EMAIL]')
    .replace(/\b1[3-9]\d{9}\b/g, '[PHONE]')
    .slice(0, 200);
}

export function recordClientError(scope: string, error: unknown): void {
  const entry: BufferedClientError = {
    scope: String(scope || 'global').slice(0, 48),
    message: scrubLocalMessage(error),
    at: Date.now(),
  };
  recentErrors.push(entry);
  if (recentErrors.length > MAX_RECENT_ERRORS) {
    recentErrors.splice(0, recentErrors.length - MAX_RECENT_ERRORS);
  }
}

/** 仅在本机内存中被动收集最近错误堆栈（不会自动上传任何网络请求）。 */
export function ensureClientErrorBuffer(): void {
  if (listenerRegistered || typeof window === 'undefined') return;
  listenerRegistered = true;
  window.addEventListener('error', (ev) => {
    recordClientError('window.error', ev.error || ev.message || 'script_error');
  });
  window.addEventListener('unhandledrejection', (ev) => {
    recordClientError('unhandledrejection', ev.reason || 'promise_rejection');
  });
}

export function getRecentClientErrors(): BufferedClientError[] {
  return [...recentErrors];
}

export interface DiagnosticSubmitParams {
  scope: string;
  errorMessage: string;
  syncStatus?: string;
  stats?: {
    records?: number;
    mistakes?: number;
    cards?: number;
  };
}

/** 仅在用户显式点击提交/勾选同意时，向服务器发送脱敏运行环境快照。 */
export async function submitDiagnosticSnapshot(
  params: DiagnosticSubmitParams
): Promise<{ ok: boolean; id?: string; message: string }> {
  const origin = getOfficialPortalOrigin();
  if (!origin) {
    return { ok: false, message: '当前离线或未配置服务器地址' };
  }
  const viewport =
    typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown';
  const platform = isRunningInCapacitor() ? 'android-capacitor' : 'web';

  const { buildSanitizedDiagnosticReport } = await import('@xingce/core/v090MaturityOs');
  const report = buildSanitizedDiagnosticReport({
    appVersion: APP_VERSION,
    versionCode: APP_VERSION_CODE,
    platform,
    viewport,
    scope: params.scope,
    errorMessage: params.errorMessage,
    syncStatus: params.syncStatus || 'idle',
    stats: params.stats,
    recentErrors: recentErrors.slice(-5),
    createdAt: Date.now(),
  });

  try {
    const res = await fetch(`${origin}/api/diagnostics`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(report),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; id?: string; error?: string } | null;
    if (!res.ok || !data?.ok) {
      return { ok: false, message: data?.error || `上报失败（HTTP ${res.status}）` };
    }
    return { ok: true, id: data.id, message: '已收到脱敏诊断信息，感谢帮助小岸变得更稳。' };
  } catch {
    return { ok: false, message: '暂未连接服务器，可先复制报错文本留存' };
  }
}
