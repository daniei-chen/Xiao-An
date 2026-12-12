import React, { useEffect, useRef, useState } from 'react';
import { Cloud, Copy, Database, Download, RotateCcw, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import {
  SyncDiffSummary,
  SyncPayload,
  computeBackupReminderState,
  computeSyncDiffSummary,
  exportPersonalAssetsToAnkiTsv,
  sanitizeImportedPayload,
} from '@xingce/core';
import { CloudSnapshotMeta, CloudSyncStats } from '../../store/useAppStore';
import { getNativeStorageStats, registerBackHandler } from '../../utils/nativeBridge';

interface LocalBackupStats {
  totalQuestions: number;
  pendingMistakes: number;
  masteredIdioms: number;
  customIdiomsCount: number;
  theoryReadCount: number;
}

interface BackupSectionProps {
  payload: SyncPayload;
  localStats: LocalBackupStats;
  isSignedIn?: boolean;
  onListCloudSnapshots?: () => Promise<CloudSnapshotMeta[]>;
  onCreateCloudSnapshot?: (label: string) => Promise<{ ok: boolean; message: string }>;
  onRestoreCloudSnapshot?: (snapshotId: string) => Promise<{ ok: boolean; message: string }>;
  onUpdateCloudSnapshotNote?: (snapshotId: string, note: string) => Promise<{ ok: boolean; message: string }>;
  onFetchCloudSyncStats?: () => Promise<CloudSyncStats | null>;
  onImportJson: (text: string) => { ok: boolean; summary?: string };
  onClearRecords: () => void;
  onOpenPrivacyModal?: () => void;
  onMarkBackupExported?: () => void;
}

/**
 * 「我的 → 本机档案与备份」子页。
 */
export const BackupSection: React.FC<BackupSectionProps> = ({
  payload,
  localStats,
  isSignedIn = false,
  onListCloudSnapshots,
  onCreateCloudSnapshot,
  onRestoreCloudSnapshot,
  onUpdateCloudSnapshotNote,
  onFetchCloudSyncStats,
  onImportJson,
  onClearRecords,
  onOpenPrivacyModal,
  onMarkBackupExported,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const [jsonSheetOpen, setJsonSheetOpen] = useState<boolean>(false);
  const [pasteJsonText, setPasteJsonText] = useState<string>('');

  useEffect(() => {
    if (!jsonSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setJsonSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const unreg = registerBackHandler(() => {
      setJsonSheetOpen(false);
      return true;
    });
    return () => {
      window.removeEventListener('keydown', onKey);
      unreg();
    };
  }, [jsonSheetOpen]);
  const [cloudSnapshots, setCloudSnapshots] = useState<CloudSnapshotMeta[]>([]);
  const [cloudStats, setCloudStats] = useState<CloudSyncStats | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [nativeStats] = useState(() => getNativeStorageStats());
  const [cacheDiag, setCacheDiag] = useState<{ lsKb: number; cacheCount: number; msg: string }>({
    lsKb: 0,
    cacheCount: 0,
    msg: '',
  });
  const backupReminder = computeBackupReminderState(payload);
  const [pendingImport, setPendingImport] = useState<{
    rawText: string;
    diff: SyncDiffSummary;
  } | null>(null);

  const refreshCloudSnapshots = async () => {
    if (!isSignedIn || !onListCloudSnapshots) return;
    setCloudLoading(true);
    try {
      const [list, stats] = await Promise.all([
        onListCloudSnapshots(),
        onFetchCloudSyncStats ? onFetchCloudSyncStats() : Promise.resolve(null),
      ]);
      setCloudSnapshots(list);
      setCloudStats(stats);
    } finally {
      setCloudLoading(false);
    }
  };

  useEffect(() => {
    if (isSignedIn && onListCloudSnapshots) {
      void refreshCloudSnapshots();
    }
  }, [isSignedIn]);

  useEffect(() => {
    let cancelled = false;
    const calcDiag = async () => {
      let lsBytes = 0;
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k) lsBytes += (localStorage.getItem(k)?.length ?? 0) * 2;
        }
      } catch {
        // ignore
      }
      let cacheCount = 0;
      try {
        if (typeof caches !== 'undefined') {
          const names = await caches.keys();
          for (const name of names) {
            const c = await caches.open(name);
            const keys = await c.keys();
            cacheCount += keys.length;
          }
        }
      } catch {
        // ignore
      }
      if (!cancelled) {
        setCacheDiag((prev) => ({
          ...prev,
          lsKb: Math.round((lsBytes / 1024) * 10) / 10,
          cacheCount,
        }));
      }
    };
    void calcDiag();
    return () => {
      cancelled = true;
    };
  }, [payload.updatedAt]);

  const handleClearStaticCaches = async () => {
    try {
      if (typeof caches !== 'undefined') {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      setCacheDiag((prev) => ({
        ...prev,
        cacheCount: 0,
        msg: '已清理离线静态资源缓存（所有学习进度、错题与记忆卡丝毫无损），下次联网自动拉取最新资产',
      }));
    } catch {
      setCacheDiag((prev) => ({
        ...prev,
        msg: '当前环境无需清理或暂不支持 CacheStorage 操作',
      }));
    }
  };

  useEffect(() => {
    if (!jsonSheetOpen) return;
    return registerBackHandler(() => {
      setJsonSheetOpen(false);
      return true;
    });
  }, [jsonSheetOpen]);

  const handleExport = () => {
    const serialized = JSON.stringify(payload, null, 2);
    try {
      const blob = new Blob([serialized], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'xiaoan-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
      onMarkBackupExported?.();
      setBackupMsg('已触发 JSON 备份下载（若手机端未弹出下载，可点击下方「复制文本备份」）');
    } catch {
      setJsonSheetOpen(true);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
      onMarkBackupExported?.();
      setBackupMsg('完整数据 JSON 已复制到剪贴板');
    } catch {
      setJsonSheetOpen(true);
    }
  };

  const handleExportAnkiTsv = () => {
    const cards = payload.auxiliaryState?.customMemoryCards ?? [];
    const mistakes = payload.mistakes ?? [];
    const tsv = exportPersonalAssetsToAnkiTsv(cards, mistakes);
    try {
      const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'xiaoan-anki-' + new Date().toISOString().slice(0, 10) + '.tsv';
      a.click();
      URL.revokeObjectURL(url);
      onMarkBackupExported?.();
      setBackupMsg(`已导出 Anki 卡包 (.tsv)：含 ${cards.length} 张记忆卡与活跃错题`);
    } catch {
      void navigator.clipboard?.writeText(tsv).then(() => {
        setBackupMsg('Anki TSV 内容已复制到剪贴板');
      });
    }
  };

  const stageImportPreview = (rawText: string) => {
    try {
      const parsedJson = JSON.parse(rawText);
      const parsed = sanitizeImportedPayload(parsedJson);
      if (!parsed) {
        setBackupMsg('JSON 内容结构不符合小岸存档格式，请检查后重试');
        return;
      }
      const diff = computeSyncDiffSummary(payload, parsed);
      setPendingImport({ rawText, diff });
      setBackupMsg('已生成导入差异对比，请在下方核对后确认合并');
    } catch {
      setBackupMsg('JSON 解析失败，请确认粘贴或选择的是完整备份文件');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    stageImportPreview(text);
    e.target.value = '';
  };

  return (
    <>
      <div className="section-label">本机学习档案</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="settings-icon" style={{ background: '#007AFF' }}>
            <Database size={15.5} />
          </span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600 }}>纯本地安全存储</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              所有刷题、错题与成语记忆进度均实时保存在本机
            </div>
          </div>
        </div>
        <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--text)' }}>{localStats.totalQuestions}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>累计刷题</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent)' }}>
              {localStats.masteredIdioms}
              {localStats.customIdiomsCount > 0 ? ' (+' + localStats.customIdiomsCount + '自建)' : ''}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>成语掌握 / 清单</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--good)' }}>{localStats.theoryReadCount}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>理论精选已读</div>
          </div>
          <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
            <div style={{ fontSize: 20, fontWeight: 800, color: localStats.pendingMistakes > 0 ? 'var(--bad)' : 'var(--good)' }}>
              {localStats.pendingMistakes}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>待攻错题</div>
          </div>
        </div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            background: 'var(--surface-alt)',
            borderRadius: 14,
            padding: '8px 11px',
            lineHeight: 1.5,
          }}
        >
          {nativeStats
            ? `Android 原生 WAL SQLite (${nativeStats.journalMode?.toUpperCase() || 'WAL'})：主库 ${(nativeStats.dbBytes / 1024).toFixed(1)} KB · WAL ${(nativeStats.walBytes / 1024).toFixed(1)} KB · ${nativeStats.keyCount} 个存储键。`
            : 'Web / PWA 本地持久化引擎（IndexedDB + LocalStorage 双保险），切换设备建议登录云端账号或导出 JSON。'}
        </div>
        <div
          style={{
            fontSize: 12,
            color: 'var(--text-muted)',
            background: 'var(--surface-alt)',
            borderRadius: 14,
            padding: '8px 11px',
            lineHeight: 1.5,
          }}
        >
          清空会同步删除云端对应的旧记录（不可恢复），保留你添加的「个人记忆词条」、申论收藏、成语经验值（含最高连击）与已掌握内容。建议先通过下方 JSON 导出完整备份。
        </div>
      </div>

      <div className="section-label">本地备份与清理</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {backupReminder.shouldRemind ? (
          <div className="v090-patch-box" style={{ marginTop: 0 }} role="status">
            <strong>定期备份提醒</strong>：{backupReminder.message}
          </div>
        ) : null}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className="btn" onClick={handleExport}>
            <Download size={15} /> 导出 JSON
          </button>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            <Upload size={15} /> 导入文件
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <button type="button" className="btn btn-tonal" style={{ fontSize: 13 }} onClick={handleCopyJson}>
            <Copy size={14} /> 复制文本备份
          </button>
          <button
            type="button"
            className="btn btn-tonal"
            style={{ fontSize: 13 }}
            onClick={() => {
              setPasteJsonText('');
              setJsonSheetOpen(true);
            }}
          >
            <Upload size={14} /> 粘贴文本恢复
          </button>
        </div>
        <button
          type="button"
          className="btn btn-soft"
          style={{ fontSize: 13 }}
          onClick={handleExportAnkiTsv}
        >
          <Download size={14} /> 导出 Anki 卡片包 (.tsv)
        </button>
        {onOpenPrivacyModal ? (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ fontSize: 12 }}
            onClick={onOpenPrivacyModal}
          >
            <ShieldCheck size={14} /> 查看隐私与数据主权说明
          </button>
        ) : null}
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        {backupMsg ? (
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.5 }}>
            {backupMsg}
          </div>
        ) : null}

        {pendingImport ? (
          <div
            className="surface-pill tabular"
            style={{
              padding: 12,
              borderRadius: 14,
              border: pendingImport.diff.hasMajorDelta ? '1px solid var(--warn)' : '1px solid var(--accent)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 13, color: pendingImport.diff.hasMajorDelta ? 'var(--warn)' : 'var(--accent)' }}>
                导入前差异对比确认
              </strong>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {pendingImport.diff.hasMajorDelta ? '存在较大数量差异，请核对' : '合并增量安全'}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {pendingImport.diff.summaryText}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {pendingImport.diff.items.map((it) => (
                <div key={it.key} style={{ padding: '6px 8px', borderRadius: 10, background: 'var(--surface)', fontSize: 11 }}>
                  <div style={{ color: 'var(--text-muted)' }}>{it.label}</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>
                    {it.localCount} → {it.remoteCount}
                    <span style={{ marginLeft: 4, color: it.delta >= 0 ? 'var(--good)' : 'var(--bad)' }}>
                      ({it.delta >= 0 ? `+${it.delta}` : it.delta})
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-tonal btn-pill"
                style={{ fontSize: 12, padding: '8px 10px' }}
                onClick={() => {
                  setPendingImport(null);
                  setBackupMsg('已取消导入，本机数据保持不变');
                }}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                style={{ fontSize: 12, padding: '8px 10px' }}
                onClick={() => {
                  const res = onImportJson(pendingImport.rawText);
                  setBackupMsg(res.summary ?? (res.ok ? '备份已核对并合并成功' : '合并导入失败'));
                  if (res.ok) setPendingImport(null);
                }}
              >
                确认合并导入
              </button>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          className="btn"
          style={{ color: 'var(--bad)' }}
          onClick={() => {
            if (
              window.confirm(
                '确定清空刷题记录、错题本、成语记忆与专注历史吗？\n\n清空会同步到云端：已登录账号在其他设备上的这些旧记录也会一并删除，不可恢复。\n保留：个人记忆词条、申论收藏、成语经验值与最高连击、已掌握内容、设置。'
              )
            ) {
              onClearRecords();
              setBackupMsg('本地记录已清空');
            }
          }}
        >
          <Trash2 size={15} /> 清空并同步到云端
        </button>
      </div>

      {isSignedIn && onListCloudSnapshots ? (
        <>
          <div className="section-label">云端时光机（最近 5 份快照）</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Cloud size={16} color="var(--accent)" />
                <span style={{ fontSize: 14, fontWeight: 600 }}>历史版本可一键回滚</span>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="chip"
                  style={{ fontSize: 12, padding: '5px 10px' }}
                  disabled={cloudLoading}
                  onClick={() => void refreshCloudSnapshots()}
                >
                  {cloudLoading ? '读取中…' : '刷新'}
                </button>
                {onCreateCloudSnapshot ? (
                  <button
                    type="button"
                    className="chip chip--active"
                    style={{ fontSize: 12, padding: '5px 10px' }}
                    disabled={cloudLoading}
                    onClick={async () => {
                      setCloudLoading(true);
                      try {
                        const res = await onCreateCloudSnapshot('手动留存快照');
                        setBackupMsg(res.message);
                        await refreshCloudSnapshots();
                      } finally {
                        setCloudLoading(false);
                      }
                    }}
                  >
                    立即留存快照
                  </button>
                ) : null}
              </div>
            </div>

            {cloudStats ? (
              <div
                className="tabular"
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  background: 'var(--surface-alt)',
                  borderRadius: 10,
                  padding: '8px 10px',
                  lineHeight: 1.5,
                }}
              >
                云端主档 {(cloudStats.profileBytes / 1024).toFixed(1)} KB · 时光机快照 {cloudStats.snapshotCount}/{cloudStats.maxSnapshots} 份（合计 {(cloudStats.snapshotBytes / 1024).toFixed(1)} KB）
              </div>
            ) : null}

            {cloudSnapshots.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                暂无历史云端快照；每次内容变化同步或点击上方「立即留存快照」会自动保留最近 5 份。
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {cloudSnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: 'var(--surface-alt)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>{snap.label}</div>
                      {snap.note ? (
                        <div style={{ fontSize: 11, color: 'var(--accent)', marginTop: 2 }}>备注：{snap.note}</div>
                      ) : null}
                      <div className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                        {new Date(snap.createdAt).toLocaleString('zh-CN')} · {snap.recordCount} 轮记录 · {snap.mistakeCount} 条错题
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      {onUpdateCloudSnapshotNote ? (
                        <button
                          type="button"
                          className="btn btn-tonal btn-pill"
                          style={{ padding: '6px 10px', fontSize: 12 }}
                          disabled={cloudLoading}
                          onClick={async () => {
                            const next = window.prompt(`为快照「${snap.label}」添加备注（最多 120 字）`, snap.note || '');
                            if (next === null) return;
                            setCloudLoading(true);
                            try {
                              const res = await onUpdateCloudSnapshotNote(snap.id, next);
                              setBackupMsg(res.message);
                              await refreshCloudSnapshots();
                            } finally {
                              setCloudLoading(false);
                            }
                          }}
                        >
                          备注
                        </button>
                      ) : null}
                      {onRestoreCloudSnapshot ? (
                        <button
                          type="button"
                          className="btn btn-tonal btn-pill"
                          style={{ padding: '6px 12px', fontSize: 12, flexShrink: 0 }}
                          disabled={cloudLoading}
                          onClick={async () => {
                            if (!window.confirm(`确定恢复快照「${snap.label}」吗？恢复前当前状态会自动另存为保护快照。`)) {
                              return;
                            }
                            setCloudLoading(true);
                            try {
                              const res = await onRestoreCloudSnapshot(snap.id);
                              setBackupMsg(res.message);
                              await refreshCloudSnapshots();
                            } finally {
                              setCloudLoading(false);
                            }
                          }}
                        >
                          <RotateCcw size={12} /> 恢复
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}

      {jsonSheetOpen ? (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="粘贴文本备份恢复" onClick={() => setJsonSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 16, fontWeight: 700 }}>粘贴文本备份恢复</span>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 32, height: 32 }}
                onClick={() => setJsonSheetOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <textarea
              className="input-field"
              rows={6}
              placeholder="将之前复制的备份 JSON 粘贴到此处..."
              value={pasteJsonText}
              onChange={(e) => setPasteJsonText(e.target.value)}
              style={{ fontFamily: 'monospace', fontSize: 12, resize: 'vertical' }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10, marginTop: 12 }}>
              <button type="button" className="btn btn-tonal btn-pill" onClick={() => setJsonSheetOpen(false)}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-primary btn-pill"
                disabled={!pasteJsonText.trim()}
                onClick={() => {
                  const clean = pasteJsonText.trim();
                  setJsonSheetOpen(false);
                  stageImportPreview(clean);
              }}
            >
              核对差异并导入
            </button>
          </div>
        </div>
      </div>
    ) : null}

    <div className="section-label">存储与离线缓存诊断</div>
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        本机存储占约 <strong>{cacheDiag.lsKb} KB</strong> · 已缓存离线静态资源 <strong>{cacheDiag.cacheCount}</strong> 项 · 删除墓碑 <strong>{Object.keys(payload.deletedTombstones ?? {}).length}</strong> 条
      </div>
      <button
        type="button"
        className="btn btn-tonal"
        style={{ fontSize: 13 }}
        onClick={() => void handleClearStaticCaches()}
      >
        <ShieldCheck size={14} /> 清理静态资源缓存（绝不删除学习记录）
      </button>
      {cacheDiag.msg ? (
        <div style={{ fontSize: 12, color: 'var(--accent)', lineHeight: 1.5 }}>{cacheDiag.msg}</div>
      ) : null}
    </div>
  </>
);
};
