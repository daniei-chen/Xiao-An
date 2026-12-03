import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Copy,
  Database,
  Download,
  ExternalLink,
  Gauge,
  Globe,
  Keyboard,
  MessageSquarePlus,
  Moon,
  PenTool,
  RefreshCw,
  Send,
  Sun,
  Trash2,
  Upload,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { SyncPayload, UserPreferences } from '@xingce/core';
import { CupertinoDatePicker } from '../components/CupertinoDatePicker';
import { SegmentedControl } from '../components/SegmentedControl';
import { getUpcomingExamPresets } from '../utils/examPresets';
import {
  APP_VERSION,
  UpdateCheckResult,
  getOfficialPortalOrigin,
  submitFeedbackToPortal,
} from '../utils/nativeBridge';

interface ProfilePageProps {
  payload: SyncPayload;
  storageWarning?: string | null;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onOpenCheatsheet: () => void;
  onImportJson: (text: string) => { ok: boolean; summary?: string };
  onClearRecords: () => void;
  updateResult: UpdateCheckResult | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onOpenUpdateModal: () => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({
  payload,
  storageWarning,
  onUpdatePrefs,
  onOpenCheatsheet,
  onImportJson,
  onClearRecords,
  updateResult,
  checkingUpdate,
  onCheckUpdate,
  onOpenUpdateModal,
}) => {
  const { preferences } = payload;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMsg, setBackupMsg] = useState<string>('');
  const [jsonSheetOpen, setJsonSheetOpen] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [pasteJsonText, setPasteJsonText] = useState<string>('');
  const [feedbackOpen, setFeedbackOpen] = useState<boolean>(false);
  const [feedbackKind, setFeedbackKind] = useState<'suggestion' | 'errata' | 'bug'>('suggestion');
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [feedbackState, setFeedbackState] = useState<{ status: 'idle' | 'sending' | 'ok' | 'err'; text?: string }>({
    status: 'idle',
  });
  const portalOrigin = useMemo(() => getOfficialPortalOrigin(), []);
  const examPresets = useMemo(() => getUpcomingExamPresets(), []);

  const localStats = useMemo(() => {
    const totalQuestions = payload.records.reduce((s, r) => s + r.totalCount, 0);
    const pendingMistakes = payload.mistakes.filter((m) => !m.mastered).length;
    const idiomMap = payload.idiomProgress ?? {};
    const masteredIdioms = Object.values(idiomMap).filter((v) => v.level >= 4 || v.slashed).length;
    const customIdiomsCount = (payload.customIdioms ?? []).length;
    const theoryReadCount = Object.values(payload.theoryProgress ?? {}).filter((t) => t.readCount > 0).length;
    return { totalQuestions, pendingMistakes, masteredIdioms, customIdiomsCount, theoryReadCount };
  }, [payload]);

  const handleExport = async () => {
    const serialized = JSON.stringify(payload, null, 2);
    try {
      const blob = new Blob([serialized], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xiaoan-backup-${new Date().toISOString().slice(0, 10)}.json`;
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

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMsg.trim()) return;
    setFeedbackState({ status: 'sending' });
    const res = await submitFeedbackToPortal({
      kind: feedbackKind,
      message: feedbackMsg.trim(),
    });
    if (res.ok) {
      setFeedbackState({ status: 'ok', text: res.message });
      setFeedbackMsg('');
    } else {
      setFeedbackState({ status: 'err', text: res.message });
    }
  };

  return (
    <div className="app-shell">
      <div className="top-bar">
        <div>
          <div className="top-bar-eyebrow">PREFERENCES</div>
          <h1 className="top-bar-title">我的</h1>
        </div>
        <button
          type="button"
          className="btn btn-soft btn-pill"
          style={{ padding: '8px 14px', fontSize: 13 }}
          onClick={onOpenCheatsheet}
        >
          <BookOpen size={14.5} /> 速查与闪卡
        </button>
      </div>

      {storageWarning ? (
        <div
          className="card"
          style={{
            padding: '11px 14px',
            borderRadius: 18,
            background: 'rgba(255, 159, 10, 0.14)',
            color: '#B45309',
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            fontSize: 12.5,
            fontWeight: 600,
            lineHeight: 1.5,
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{storageWarning}</span>
        </div>
      ) : null}

      {/* 2-Column Apple iPad Settings Grid on Tablet, 1-Column on Phone */}
      <div className="tablet-2col" style={{ gap: 16 }}>
        <div className="tablet-home-col">
          {/* Section 1: Target Exam Countdown */}
          <div className="section-label">目标考试倒计时（可选）</div>
          <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="settings-icon" style={{ background: '#007AFF' }}>
                <Calendar size={15} />
              </span>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>设置目标考期</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  默认预设为按往年惯例的预计日期（以官方公告为准），可点下方微调
                </div>
              </div>
            </div>
            <div className="pill-scroll">
              {examPresets.map((p) => {
                const active =
                  preferences.targetExamName === p.name && preferences.targetExamDate === p.date;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`chip ${active ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 11.5 }}
                    onClick={() =>
                      onUpdatePrefs({ targetExamName: p.name, targetExamDate: p.date })
                    }
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                className="input-field"
                placeholder="如：2027安徽省考"
                value={preferences.targetExamName ?? ''}
                onChange={(e) => onUpdatePrefs({ targetExamName: e.target.value })}
              />
              <button
                type="button"
                className="input-field tabular"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  textAlign: 'left',
                  color: preferences.targetExamDate ? 'var(--text)' : 'var(--text-muted)',
                  fontWeight: preferences.targetExamDate ? 600 : 400,
                }}
                onClick={() => setCalendarOpen((v) => !v)}
              >
                <span>{preferences.targetExamDate || '点击选日期'}</span>
                <Calendar size={14.5} color="var(--accent)" />
              </button>
            </div>
            {calendarOpen ? (
              <CupertinoDatePicker
                value={preferences.targetExamDate ?? ''}
                onChange={(targetExamDate) => {
                  onUpdatePrefs({ targetExamDate });
                  setCalendarOpen(false);
                }}
              />
            ) : null}
          </div>

          {/* Section 2: Appearance & Study Preferences */}
          <div className="section-label">外观与学习偏好</div>
          <div className="card" style={{ padding: '4px 16px' }}>
            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#1D1D1F' }}>
                  {preferences.theme === 'dark' ? <Sun size={15.5} /> : <Moon size={15.5} />}
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>OLED 纯黑模式</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>亮白 / 纯黑高对比护眼</div>
                </div>
              </div>
              <button
                type="button"
                className={`toggle-switch ${preferences.theme === 'dark' ? 'on' : ''}`}
                onClick={() =>
                  onUpdatePrefs({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })
                }
                aria-label="OLED 纯黑模式"
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            <div className="inset-divider" />

            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#007AFF' }}>
                  <Keyboard size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>键盘排序</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>正序 / 倒序 / 乱序</div>
                </div>
              </div>
              <SegmentedControl
                value={preferences.keypadOrder}
                onChange={(keypadOrder) => onUpdatePrefs({ keypadOrder })}
                style={{ width: 162 }}
                options={[
                  { id: 'asc', label: '正序' },
                  { id: 'desc', label: '倒序' },
                  { id: 'shuffle', label: '乱序' },
                ]}
              />
            </div>

            <div className="inset-divider" />

            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#0066D6' }}>
                  <Gauge size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>估算容差</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>控制资料速算判分严格度</div>
                </div>
              </div>
              <SegmentedControl
                value={preferences.toleranceScale ?? 'standard'}
                onChange={(toleranceScale) => onUpdatePrefs({ toleranceScale })}
                style={{ width: 162 }}
                options={[
                  { id: 'strict', label: '精算' },
                  { id: 'standard', label: '标准' },
                  { id: 'relaxed', label: '速估' },
                ]}
              />
            </div>

            <div className="inset-divider" />

            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#32ADE6' }}>
                  <PenTool size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>触控笔防误触</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>草稿板忽略手掌触控</div>
                </div>
              </div>
              <button
                type="button"
                className={`toggle-switch ${preferences.stylusMode ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
                aria-label="触控笔模式"
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            <div className="inset-divider" />

            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#007AFF' }}>
                  <Volume2 size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>答题音效与差异震动</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>对错区分清脆提示音与震感</div>
                </div>
              </div>
              <button
                type="button"
                className={`toggle-switch ${preferences.soundEnabled ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ soundEnabled: !preferences.soundEnabled })}
                aria-label="答题音效与震动"
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            <div className="inset-divider" />

            <div className="inset-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="settings-icon" style={{ background: '#007AFF' }}>
                  <Zap size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>浮窗附带公式提示</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>中央自动浮窗同时显示公式</div>
                </div>
              </div>
              <button
                type="button"
                className={`toggle-switch ${preferences.quickFeedback ? 'on' : ''}`}
                onClick={() => onUpdatePrefs({ quickFeedback: !preferences.quickFeedback })}
                aria-label="公式提示"
              >
                <span className="toggle-thumb" />
              </button>
            </div>
          </div>
        </div>

        <div className="tablet-home-col">
          {/* Section 3: Local Study Data Summary (Clean offline-first overview; cloud sync reserved for future accounts) */}
          <div className="section-label">本机学习档案</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="settings-icon" style={{ background: '#007AFF' }}>
                <Database size={15.5} />
              </span>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600 }}>纯本地安全存储</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  所有刷题、错题与成语记忆进度均实时保存在本机
                </div>
              </div>
            </div>
            <div className="tabular" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--text)' }}>{localStats.totalQuestions}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>累计刷题</div>
              </div>
              <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--accent)' }}>
                  {localStats.masteredIdioms}
                  {localStats.customIdiomsCount > 0 ? ` (+${localStats.customIdiomsCount}自建)` : ''}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>成语掌握 / 清单</div>
              </div>
              <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: 'var(--good)' }}>{localStats.theoryReadCount}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>理论精选已读</div>
              </div>
              <div style={{ background: 'var(--surface-elevated)', borderRadius: 14, padding: '10px 8px', textAlign: 'center', boxShadow: 'var(--shadow-elevated)' }}>
                <div style={{ fontSize: 19, fontWeight: 800, color: localStats.pendingMistakes > 0 ? 'var(--bad)' : 'var(--good)' }}>
                  {localStats.pendingMistakes}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>待攻错题</div>
              </div>
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: 'var(--text-muted)',
                background: 'var(--surface-alt)',
                borderRadius: 12,
                padding: '8px 11px',
                lineHeight: 1.5,
              }}
            >
              清空本地刷题记录时会保留你添加的「个人记忆词条」与申论收藏，也可随时通过下方 JSON 导出完整备份。
            </div>
          </div>

          {/* Section 4: Local Backup */}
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
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center', lineHeight: 1.45 }}>
                {backupMsg}
              </div>
            ) : null}

            <button
              type="button"
              className="btn"
              style={{ color: 'var(--bad)' }}
              onClick={() => {
                if (window.confirm('确定清空本地刷题记录、错题本、成语记忆与专注历史吗？（设置将保留）')) {
                  onClearRecords();
                  setBackupMsg('本地记录已清空');
                }
              }}
            >
              <Trash2 size={15} /> 清空本地学习记录
            </button>
          </div>

          {/* Section 5: Official Website & Auto Update Check */}
          <div className="section-label">官网与自动更新检测</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="settings-icon" style={{ background: '#2563EB' }}>
                  <Globe size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600 }}>小岸官网与版本更新</div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    当前 v{APP_VERSION} · 每次启动自动比对官网发布接口
                  </div>
                </div>
              </div>
              {updateResult?.status === 'update' && updateResult.release ? (
                <span
                  className="tabular"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '3px 9px',
                    borderRadius: 999,
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    flexShrink: 0,
                  }}
                >
                  有新版 v{updateResult.release.version}
                </span>
              ) : null}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: portalOrigin ? '1fr 1fr' : '1fr', gap: 10 }}>
              <button
                type="button"
                className="btn btn-tonal"
                style={{ fontSize: 13 }}
                disabled={checkingUpdate}
                onClick={onCheckUpdate}
              >
                <RefreshCw size={14} /> {checkingUpdate ? '检测中…' : '立即检测更新'}
              </button>
              {portalOrigin ? (
                <a
                  href={`${portalOrigin}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ fontSize: 13, textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> 打开官网下载页
                </a>
              ) : null}
            </div>

            {updateResult ? (
              <div
                style={{
                  fontSize: 12,
                  color:
                    updateResult.status === 'update'
                      ? 'var(--accent)'
                      : updateResult.status === 'latest'
                        ? 'var(--good)'
                        : 'var(--text-secondary)',
                  background: 'var(--surface-alt)',
                  borderRadius: 12,
                  padding: '8px 11px',
                  lineHeight: 1.5,
                }}
              >
                {updateResult.status === 'latest' && (
                  <div>✓ 已自动检测：当前已是最新版本 v{APP_VERSION}</div>
                )}
                {updateResult.status === 'update' && updateResult.release && (
                  <>
                    <div>
                      发现新版本 v{updateResult.release.version}
                      {updateResult.release.sizeText ? `（${updateResult.release.sizeText}）` : ''}，支持无损覆盖升级！
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ width: '100%', marginTop: 8, padding: '8px 12px', fontSize: 12.5 }}
                      onClick={onOpenUpdateModal}
                    >
                      <Download size={13.5} /> 查看更新详情并下载
                    </button>
                  </>
                )}
                {updateResult.status === 'offline' && (
                  <div>暂未连上更新服务器，可联网后点击上方「立即检测更新」</div>
                )}
                {updateResult.status === 'unconfigured' && (
                  <div>等待部署至官网服务器后自动启用在线检测更新</div>
                )}
              </div>
            ) : null}
          </div>

          {/* Section 6: Lightweight Errata & Feedback */}
          <div className="section-label">内容勘误与体验建议</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="settings-icon" style={{ background: '#0EA5E9' }}>
                  <MessageSquarePlus size={15.5} />
                </span>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 600 }}>向小岸提交反馈</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    发现成语/理论出处勘误、判分异常或想要的小改进，随时告诉我
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-tonal btn-pill"
              style={{ fontSize: 13 }}
              onClick={() => {
                setFeedbackState({ status: 'idle' });
                setFeedbackOpen(true);
              }}
            >
              <Send size={13.5} /> 写一条勘误或建议
            </button>
          </div>
        </div>
      </div>

      <div
        className="tabular"
        style={{
          textAlign: 'center',
          fontSize: 11.5,
          color: 'var(--text-muted)',
          padding: '4px 0 8px',
        }}
      >
        小岸 v{APP_VERSION} · 你的日常备考助手 · 离线优先纯净版
      </div>

      {/* Text Backup / Restore Sheet */}
      {jsonSheetOpen ? (
        <div className="modal-backdrop" onClick={() => setJsonSheetOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontSize: 17, fontWeight: 700 }}>粘贴文本备份恢复</span>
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

      {/* Feedback / Errata Sheet */}
      {feedbackOpen ? (
        <div className="modal-backdrop" onClick={() => setFeedbackOpen(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-grabber" />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 17, fontWeight: 700 }}>勘误与体验反馈</span>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 32, height: 32 }}
                onClick={() => setFeedbackOpen(false)}
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleSubmitFeedback} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <SegmentedControl
                value={feedbackKind}
                onChange={setFeedbackKind}
                options={[
                  { id: 'suggestion', label: '体验建议' },
                  { id: 'errata', label: '内容勘误' },
                  { id: 'bug', label: '问题反馈' },
                ]}
              />
              <textarea
                className="input-field"
                rows={4}
                style={{ resize: 'vertical', fontSize: 13.5 }}
                placeholder="写下你的真实使用感受、发现的题干/出处错误或希望顺手改进的细节..."
                value={feedbackMsg}
                onChange={(e) => setFeedbackMsg(e.target.value)}
                required
              />
              {feedbackState.text ? (
                <div
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: feedbackState.status === 'ok' ? 'var(--good)' : 'var(--bad)',
                  }}
                >
                  {feedbackState.text}
                </div>
              ) : null}
              <button
                type="submit"
                className="btn btn-primary btn-pill"
                style={{ padding: '11px' }}
                disabled={feedbackState.status === 'sending' || !feedbackMsg.trim()}
              >
                <Send size={14} /> {feedbackState.status === 'sending' ? '发送中...' : '发送到小岸服务器'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
};
