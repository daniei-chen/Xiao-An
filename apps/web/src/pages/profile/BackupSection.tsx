import React, { useEffect, useRef, useState } from 'react';
import { Copy, Database, Download, Trash2, Upload, X } from 'lucide-react';
import { SyncPayload } from '@xingce/core';
import { registerBackHandler } from '../../utils/nativeBridge';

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
  onImportJson: (text: string) => { ok: boolean; summary?: string };
  onClearRecords: () => void;
}

/**
 * 「我的 → 本机档案与备份」子页。
 */
export const BackupSection: React.FC<BackupSectionProps> = ({
  payload,
  localStats,
  onImportJson,
  onClearRecords,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const [jsonSheetOpen, setJsonSheetOpen] = useState<boolean>(false);
  const [pasteJsonText, setPasteJsonText] = useState<string>('');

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
      setBackupMsg('已触发 JSON 备份下载（若手机端未弹出下载，可点击下方「复制文本备份」）');
    } catch {
      setJsonSheetOpen(true);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload));
      setBackupMsg('完整数据 JSON 已复制到剪贴板');
    } catch {
      setJsonSheetOpen(true);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    setBackupMsg(res.summary ?? (res.ok ? '备份导入并合并成功' : '文件格式无效'));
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
          清空会同步删除云端对应的旧记录（不可恢复），保留你添加的「个人记忆词条」、申论收藏、成语经验值（含最高连击）与已掌握内容。建议先通过下方 JSON 导出完整备份。
        </div>
      </div>

      <div className="section-label">本地备份与清理</div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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

      {jsonSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setJsonSheetOpen(false)}>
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
                  const res = onImportJson(pasteJsonText.trim());
                  setBackupMsg(res.summary ?? (res.ok ? '文本备份合并恢复成功' : 'JSON 格式有误，请检查后重试'));
                  if (res.ok) setJsonSheetOpen(false);
                }}
              >
                合并恢复数据
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
};
