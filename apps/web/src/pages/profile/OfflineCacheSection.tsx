import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, HardDrive, RefreshCw, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { CONTENT_STATS } from '@xingce/core';
import { APP_VERSION, getNativeStorageStats, isRunningInCapacitor } from '../../utils/nativeBridge';
import { SW_CACHE_NAME } from '../../utils/version.generated';

interface ManifestFile {
  path: string;
  bytes: number;
}

interface ManifestGroup {
  id: string;
  label: string;
  files: ManifestFile[];
  totalBytes: number;
}

interface OfflineManifest {
  version: string;
  versionCode: number;
  cacheName: string;
  totalFiles: number;
  totalBytes: number;
  groups: ManifestGroup[];
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function toAbsUrl(relPath: string): string {
  return new URL(relPath, window.location.href).href;
}

/**
 * 「我的 → 离线题库缓存」子页（Web / iPad PWA 分模块与全量预缓存管理器）。
 */
export const OfflineCacheSection: React.FC = () => {
  const isCapacitor = isRunningInCapacitor();
  const hasCacheApi = typeof window !== 'undefined' && 'caches' in window;

  const [manifest, setManifest] = useState<OfflineManifest | null>(null);
  const [cachedUrls, setCachedUrls] = useState<Set<string>>(() => new Set());
  const [loadError, setLoadError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [downloadingGroup, setDownloadingGroup] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [quotaInfo, setQuotaInfo] = useState<{ usageMb: number; quotaMb: number } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const inspectCache = useCallback(async (targetManifest: OfflineManifest | null) => {
    if (!hasCacheApi || !targetManifest) return;
    try {
      const cache = await window.caches.open(targetManifest.cacheName || SW_CACHE_NAME);
      const keys = await cache.keys();
      setCachedUrls(new Set(keys.map((req) => req.url)));
    } catch {
      setCachedUrls(new Set());
    }
  }, [hasCacheApi]);

  const loadManifest = useCallback(async () => {
    if (isCapacitor || !hasCacheApi) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('./offline-manifest.json', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`无法读取离线清单（HTTP ${res.status}）`);
      }
      const data = (await res.json()) as OfflineManifest;
      setManifest(data);
      await inspectCache(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? `${err.message}（开发模式下无构建清单，生产部署后可用）`
          : '暂未获取离线清单，请确认已联网或已在正式站点运行'
      );
    } finally {
      setLoading(false);
    }
  }, [hasCacheApi, inspectCache, isCapacitor]);

  useEffect(() => {
    void loadManifest();
    const est = typeof navigator !== 'undefined' ? navigator.storage?.estimate : undefined;
    if (typeof est === 'function') {
      est.call(navigator.storage)
        .then((res) => {
          if (typeof res.usage === 'number' && typeof res.quota === 'number' && res.quota > 0) {
            setQuotaInfo({
              usageMb: Number((res.usage / (1024 * 1024)).toFixed(1)),
              quotaMb: Math.round(res.quota / (1024 * 1024)),
            });
          }
        })
        .catch(() => {});
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [loadManifest]);

  const downloadFiles = async (groupId: string, files: ManifestFile[]) => {
    if (!manifest || !hasCacheApi || files.length === 0) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setDownloadingGroup(groupId);
    setProgress({ done: 0, total: files.length });
    setStatusMsg('');

    try {
      const cache = await window.caches.open(manifest.cacheName || SW_CACHE_NAME);
      const pending = files.filter((f) => !cachedUrls.has(toAbsUrl(f.path)));
      let completed = files.length - pending.length;
      let failed = 0;
      setProgress({ done: completed, total: files.length });

      let cursor = 0;
      const concurrency = 4;
      const worker = async () => {
        while (cursor < pending.length && !controller.signal.aborted) {
          const idx = cursor++;
          const file = pending[idx];
          const url = toAbsUrl(file.path);
          try {
            const res = await fetch(url, { signal: controller.signal, cache: 'reload' });
            if (res.ok) {
              await cache.put(url, res.clone());
              completed += 1;
            } else {
              failed += 1;
            }
          } catch (err) {
            if ((err as { name?: string })?.name === 'AbortError') throw err;
            failed += 1;
          }
          setProgress({ done: completed, total: files.length });
        }
      };

      await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, () => worker()));
      await inspectCache(manifest);

      if (controller.signal.aborted) {
        setStatusMsg('已暂停离线缓存，已下载部分已保留');
      } else if (failed > 0) {
        setStatusMsg(`已完成 ${completed}/${files.length} 项（另有 ${failed} 项拉取失败，可重试补齐）`);
      } else {
        setStatusMsg(groupId === 'all' ? '全量离线题库已缓存完成，断网或飞行模式均可刷题' : '该模块已缓存完成');
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setStatusMsg('已取消继续缓存');
      } else {
        setStatusMsg('部分资源缓存失败，请检查网络连接后重试');
      }
      await inspectCache(manifest);
    } finally {
      setDownloadingGroup(null);
      setProgress(null);
    }
  };

  const handleClearCache = async () => {
    if (!hasCacheApi) return;
    abortRef.current?.abort();
    const targetName = manifest?.cacheName || SW_CACHE_NAME;
    await window.caches.delete(targetName);
    setCachedUrls(new Set());
    setStatusMsg('已清理离线静态资源缓存（学习进度、错题与账号数据不受影响）');
  };

  if (isCapacitor) {
    const walStats = getNativeStorageStats();
    return (
      <div className="card card-blue" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="settings-icon" style={{ background: '#34C759' }}>
              <ShieldCheck size={16} />
            </span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>随包全量离线已就绪</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>当前版本 v{APP_VERSION}</div>
            </div>
          </div>
          <span className="chip chip--active" style={{ fontSize: 11, padding: '3px 9px' }}>
            存储健康
          </span>
        </div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Android 客户端已将全部题库与讲义打包在安装包内，无需额外下载即可 100% 离线使用。
        </div>
        {walStats ? (
          <div className="surface-pill tabular" style={{ padding: '8px 10px', borderRadius: 14, fontSize: 11.5, color: 'var(--text-secondary)' }}>
            原生 SQLite ({walStats.journalMode?.toUpperCase() || 'WAL'})：主库 {(walStats.dbBytes / 1024).toFixed(1)} KB · WAL {(walStats.walBytes / 1024).toFixed(1)} KB · {walStats.keyCount} 个存储键
          </div>
        ) : null}
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{CONTENT_STATS.idioms}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>学习词条</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{CONTENT_STATS.logicFillDrills}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>逻辑填空</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{CONTENT_STATS.commonSenseDrills}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>常识题库</div>
          </div>
        </div>
      </div>
    );
  }

  if (!hasCacheApi) {
    return (
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>当前浏览器环境暂不支持离线缓存</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          Cache Storage 接口需在 HTTPS（如 https://kaogong.art）或本地调试环境使用，已自动降级为在线按需加载，不影响正常做题。
        </div>
      </div>
    );
  }

  const allFiles = manifest ? manifest.groups.flatMap((g) => g.files) : [];
  const cachedBytes = allFiles
    .filter((f) => cachedUrls.has(toAbsUrl(f.path)))
    .reduce((sum, f) => sum + f.bytes, 0);
  const cachedFileCount = allFiles.filter((f) => cachedUrls.has(toAbsUrl(f.path))).length;
  const totalBytes = manifest?.totalBytes ?? 0;
  const overallPct = totalBytes > 0 ? Math.min(100, Math.round((cachedBytes / totalBytes) * 100)) : 0;

  return (
    <>
      <div className="card card-blue" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="settings-icon" style={{ background: '#007AFF' }}>
              <HardDrive size={16} />
            </span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>Web / PWA 离线题库包</div>
              <div className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {manifest
                  ? `已缓存 ${cachedFileCount}/${manifest.totalFiles} 项 · ${formatMb(cachedBytes)} / ${formatMb(totalBytes)} (${overallPct}%)`
                  : '正在读取离线资源清单…'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            style={{ width: 32, height: 32 }}
            aria-label="刷新缓存状态"
            onClick={() => void loadManifest()}
            disabled={loading || downloadingGroup !== null}
          >
            <RefreshCw size={14} />
          </button>
        </div>

        <div
          style={{
            height: 8,
            borderRadius: 999,
            background: 'var(--surface-alt)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${overallPct}%`,
              background: overallPct === 100 ? 'var(--good)' : 'var(--accent)',
              transition: 'width 0.2s ease',
            }}
          />
        </div>

        {quotaInfo ? (
          <div className="tabular" style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span>
              存储健康：
              <strong style={{ color: quotaInfo.usageMb / Math.max(1, quotaInfo.quotaMb) >= 0.8 ? 'var(--warn)' : overallPct === 100 ? 'var(--good)' : 'var(--accent)', marginLeft: 4 }}>
                {quotaInfo.usageMb / Math.max(1, quotaInfo.quotaMb) >= 0.8
                  ? '可用配额偏紧'
                  : overallPct === 100
                    ? '健康 · 全量可断网'
                    : `正常 · 已缓存 ${overallPct}%`}
              </strong>
            </span>
            <span>已用 {quotaInfo.usageMb} MB / 总配额 {quotaInfo.quotaMb} MB</span>
          </div>
        ) : null}

        {progress ? (
          <div className="tabular" style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
            正在缓存：{progress.done} / {progress.total} 个分包…
          </div>
        ) : null}

        {loadError ? (
          <div style={{ fontSize: 12, color: 'var(--bad)', lineHeight: 1.5 }}>{loadError}</div>
        ) : null}

        {statusMsg ? (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{statusMsg}</div>
        ) : null}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {downloadingGroup ? (
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ flex: 1, fontSize: 13 }}
              onClick={() => abortRef.current?.abort()}
            >
              <XCircle size={14} /> 取消缓存
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-pill"
              style={{ flex: 1, fontSize: 13 }}
              disabled={!manifest || allFiles.length === 0 || overallPct === 100}
              onClick={() => void downloadFiles('all', allFiles)}
            >
              <Download size={14} /> {overallPct === 100 ? '全量离线题库已就绪' : '一键缓存全量离线题库'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ fontSize: 13, color: 'var(--bad)' }}
            disabled={downloadingGroup !== null || cachedFileCount === 0}
            onClick={() => void handleClearCache()}
          >
            <Trash2 size={14} /> 清理离线缓存
          </button>
        </div>
      </div>

      {manifest ? (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>按科目分包离线缓存</div>
          {manifest.groups.map((g) => {
            const gCached = g.files.filter((f) => cachedUrls.has(toAbsUrl(f.path)));
            const done = g.files.length > 0 && gCached.length === g.files.length;
            const gCachedBytes = gCached.reduce((s, f) => s + f.bytes, 0);
            return (
              <div
                key={g.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '8px 0',
                  borderBottom: '0.5px solid var(--border)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{g.label}</div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {gCached.length}/{g.files.length} 文件 · {formatMb(gCachedBytes)} / {formatMb(g.totalBytes)}
                  </div>
                </div>
                {done ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--good)',
                      }}
                    >
                      <CheckCircle2 size={14} /> 已校验
                    </span>
                    <button
                      type="button"
                      className="chip"
                      style={{ fontSize: 11, padding: '4px 8px' }}
                      disabled={downloadingGroup !== null}
                      onClick={() => void downloadFiles(g.id, g.files)}
                    >
                      复检更新
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="chip"
                    style={{ fontSize: 12, padding: '5px 10px', flexShrink: 0 }}
                    disabled={downloadingGroup !== null || g.files.length === 0}
                    onClick={() => void downloadFiles(g.id, g.files)}
                  >
                    仅缓存本模块
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : null}
    </>
  );
};
