import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Database,
  Download,
  ExternalLink,
  Gauge,
  Globe,
  Keyboard,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Moon,
  PenTool,
  RefreshCw,
  Send,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
  UserPlus,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  AccentColorId,
  DEFAULT_PROFILE,
  SyncPayload,
  UserPreferences,
  UserProfile,
  normalizeIdiomProgress,
} from '@xingce/core';
import { AVATAR_PRESETS, AvatarBadge, compressAvatarFile } from '../components/AvatarBadge';
import { CupertinoDatePicker } from '../components/CupertinoDatePicker';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  AccountUser,
  ReaderFontScale,
  readerFontScalePatch,
  resolveReaderFontScale,
} from '../store/useAppStore';
import { computeDaysUntil, getUpcomingExamPresets } from '../utils/examPresets';
import {
  APP_VERSION,
  UpdateCheckResult,
  getOfficialPortalOrigin,
  registerBackHandler,
  submitFeedbackToPortal,
} from '../utils/nativeBridge';

interface ProfilePageProps {
  payload: SyncPayload;
  authUser: AccountUser | null;
  lastSyncedAt: number | null;
  syncStatus: 'idle' | 'syncing' | 'ok' | 'error';
  syncMessage: string;
  storageWarning?: string | null;
  onUpdatePrefs: (patch: Partial<UserPreferences>) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<{ ok: boolean; error?: string }>;
  onRegisterAccount: (input: {
    username: string;
    password: string;
    nickname?: string;
    inviteCode: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onLoginAccount: (input: { username: string; password: string }) => Promise<{ ok: boolean; message: string }>;
  onLogoutAccount: () => Promise<void>;
  onDeleteAccount: (password: string) => Promise<{ ok: boolean; message: string }>;
  onChangeAccountPassword: (input: { currentPassword: string; newPassword: string }) => Promise<{ ok: boolean; message: string }>;
  onResetAccountPassword: (input: { username: string; inviteCode: string; newPassword: string }) => Promise<{ ok: boolean; message: string }>;
  onSyncAccountNow: () => Promise<{ ok: boolean; message: string }>;
  onOpenCheatsheet: () => void;
  onImportJson: (text: string) => { ok: boolean; summary?: string };
  onClearRecords: () => void;
  updateResult: UpdateCheckResult | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onOpenUpdateModal: () => void;
}

/** v0.0.7：我的页面改成微信式入口列表，主页面只放 7 个入口，具体设置进子页。 */
type ProfileSection = 'profile' | 'account' | 'exam' | 'prefs' | 'backup' | 'feedback' | 'about';

const SECTION_TITLES: Record<ProfileSection, string> = {
  profile: '个人资料',
  account: '账号与云同步',
  exam: '考期倒计时',
  prefs: '学习偏好',
  backup: '本机档案与备份',
  feedback: '勘误与建议',
  about: '关于小岸',
};

const TOLERANCE_LABELS: Record<string, string> = {
  strict: '精算',
  standard: '标准',
  relaxed: '速估',
};

/** 列表里的一行：图标 + 标题 + 右侧当前值 + 箭头，整行可点。 */
const EntryRow: React.FC<{
  icon: React.ReactNode;
  tint: string;
  title: string;
  value?: string;
  onClick: () => void;
}> = ({ icon, tint, title, value, onClick }) => (
  <button type="button" className="profile-entry" onClick={onClick}>
    <span className="settings-icon" style={{ background: tint, flexShrink: 0 }}>
      {icon}
    </span>
    <span className="profile-entry-label">{title}</span>
    {value ? <span className="profile-entry-value tabular">{value}</span> : null}
    <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
  </button>
);

export const ProfilePage: React.FC<ProfilePageProps> = ({
  payload,
  authUser,
  lastSyncedAt,
  syncStatus,
  syncMessage,
  storageWarning,
  onUpdatePrefs,
  onUpdateProfile,
  onRegisterAccount,
  onLoginAccount,
  onLogoutAccount,
  onDeleteAccount,
  onChangeAccountPassword,
  onResetAccountPassword,
  onSyncAccountNow,
  onOpenCheatsheet,
  onImportJson,
  onClearRecords,
  updateResult,
  checkingUpdate,
  onCheckUpdate,
  onOpenUpdateModal,
}) => {
  const { preferences } = payload;
  const profile = payload.profile ?? DEFAULT_PROFILE;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);

  /** null = 主列表；其余 = 进入对应子页。 */
  const [section, setSection] = useState<ProfileSection | null>(null);

  // Avatar & Nickname editor state
  const [draftNickname, setDraftNickname] = useState(profile.nickname);
  const [draftAvatarUrl, setDraftAvatarUrl] = useState<string | undefined>(profile.avatarUrl);
  const [draftPreset, setDraftPreset] = useState<string>(profile.avatarPreset || 'bear-default');
  const [profileSaveMsg, setProfileSaveMsg] = useState('');

  // Account login / register / reset state
  const [authSheetMode, setAuthSheetMode] = useState<'closed' | 'login' | 'register' | 'reset'>('closed');
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authNickname, setAuthNickname] = useState('');
  const [authInviteCode, setAuthInviteCode] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Change password (when logged in)
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [curPassword, setCurPassword] = useState('');
  const [nextPassword, setNextPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changePwdNotice, setChangePwdNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [changePwdBusy, setChangePwdBusy] = useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState('');

  const [backupMsg, setBackupMsg] = useState<string>('');
  const [jsonSheetOpen, setJsonSheetOpen] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const [pasteJsonText, setPasteJsonText] = useState<string>('');
  const [feedbackKind, setFeedbackKind] = useState<'suggestion' | 'errata' | 'bug'>('suggestion');
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [feedbackState, setFeedbackState] = useState<{ status: 'idle' | 'sending' | 'ok' | 'err'; text?: string }>({
    status: 'idle',
  });
  const [otaInfo, setOtaInfo] = useState<string | null>(null);
  const portalOrigin = useMemo(() => getOfficialPortalOrigin(), []);
  const examPresets = useMemo(() => getUpcomingExamPresets(), []);

  // 安卓返回键：先关弹层，再退回主列表；都不处理时交回 App（切回练习页）
  useEffect(() => {
    return registerBackHandler(() => {
      if (jsonSheetOpen) {
        setJsonSheetOpen(false);
        return true;
      }
      if (section !== null) {
        setSection(null);
        return true;
      }
      return false;
    });
  }, [jsonSheetOpen, section]);

  const openProfileEditor = () => {
    setDraftNickname(profile.nickname);
    setDraftAvatarUrl(profile.avatarUrl);
    setDraftPreset(profile.avatarPreset || 'bear-default');
    setProfileSaveMsg('');
    setSection('profile');
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressAvatarFile(file);
      setDraftAvatarUrl(compressed);
      setProfileSaveMsg('新头像已裁剪压缩就绪，点击「保存资料」生效');
    } catch (err) {
      setProfileSaveMsg(err instanceof Error ? err.message : '头像处理失败');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftNickname.trim() || DEFAULT_PROFILE.nickname;
    const res = await onUpdateProfile({
      nickname: cleaned,
      avatarUrl: draftAvatarUrl,
      avatarPreset: draftPreset,
    });
    if (res.ok) {
      setProfileSaveMsg(authUser ? '✓ 头像与昵称已更新并同步云端' : '✓ 头像与昵称已保存');
      setSection(null);
    } else {
      setProfileSaveMsg(res.error || '保存失败');
    }
  };

  const handleSubmitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUsername.trim() || !authPassword) return;
    if ((authSheetMode === 'register' || authSheetMode === 'reset') && !authInviteCode.trim()) {
      setAuthNotice(authSheetMode === 'reset' ? '请输入注册时使用的 8 位邀请码' : '内测期注册需要邀请码，请向小岸管理员索取');
      return;
    }
    setAuthBusy(true);
    setAuthNotice('');
    try {
      const res =
        authSheetMode === 'register'
          ? await onRegisterAccount({
              username: authUsername.trim(),
              password: authPassword,
              nickname: authNickname.trim() || profile.nickname,
              inviteCode: authInviteCode.trim(),
            })
          : authSheetMode === 'reset'
            ? await onResetAccountPassword({
                username: authUsername.trim(),
                inviteCode: authInviteCode.trim(),
                newPassword: authPassword,
              })
            : await onLoginAccount({ username: authUsername.trim(), password: authPassword });
      setAuthNotice(res.message);
      if (res.ok) {
        setAuthPassword('');
        setAuthInviteCode('');
        setAuthSheetMode(authSheetMode === 'reset' ? 'login' : 'closed');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nextPassword.length < 6) {
      setChangePwdNotice({ ok: false, msg: '新密码至少 6 位' });
      return;
    }
    if (nextPassword !== confirmPassword) {
      setChangePwdNotice({ ok: false, msg: '两次输入的新密码不一致' });
      return;
    }
    setChangePwdBusy(true);
    setChangePwdNotice(null);
    try {
      const res = await onChangeAccountPassword({
        currentPassword: curPassword,
        newPassword: nextPassword,
      });
      setChangePwdNotice({ ok: res.ok, msg: res.message });
      if (res.ok) {
        setCurPassword('');
        setNextPassword('');
        setConfirmPassword('');
      }
    } finally {
      setChangePwdBusy(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deletePassword) return;
    setDeleteBusy(true);
    setDeleteNotice('');
    try {
      const res = await onDeleteAccount(deletePassword);
      setDeleteNotice(res.message);
      if (res.ok) {
        setDeletePassword('');
        setDeleteSheetOpen(false);
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const localStats = useMemo(() => {
    const totalQuestions = payload.records.reduce((s, r) => s + r.totalCount, 0);
    const pendingMistakes = payload.mistakes.filter((m) => !m.mastered).length;
    // 归一后再计数：老存档可能同时留着改名前的旧 id 与当前 id（同一成语两个键），
    // 直接遍历会把一条成语统计两次。normalizeIdiomProgress 合并为一键，与成语页口径一致。
    const idiomMap = normalizeIdiomProgress(payload.idiomProgress ?? {});
    const masteredIdioms = Object.values(idiomMap).filter((v) => v.level >= 4 || v.slashed).length;
    const customIdiomsCount = (payload.customIdioms ?? []).length;
    const theoryReadCount = Object.values(payload.theoryProgress ?? {}).filter((t) => t.readCount > 0).length;
    const lectureMasteredCount = Object.values(payload.lectureProgress ?? {}).filter((t) => t.mastered).length;
    return { totalQuestions, pendingMistakes, masteredIdioms, customIdiomsCount, theoryReadCount, lectureMasteredCount };
  }, [payload]);

  const handleExport = async () => {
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

  // 列表右侧"当前值"
  const daysLeft = computeDaysUntil(preferences.targetExamDate);
  const examValue = preferences.targetExamName
    ? preferences.targetExamName + (daysLeft === null ? '' : ' · ' + daysLeft + ' 天')
    : '未设置';
  const themeValue = (preferences.theme === 'dark' ? '深色' : preferences.theme === 'light' ? '浅色' : '跟随系统') +
    ' · ' + (TOLERANCE_LABELS[preferences.toleranceScale ?? 'standard'] ?? '标准') + '容差';
  const accountValue = authUser ? '已登录 @' + (authUser.username || '已登录') : '未登录';
  const recordValue = payload.records.length + ' 条记录';

  return (
    <div className="app-shell">
      {section === null ? (
        <>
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

          {/* 入口 1：头像昵称卡片 */}
          <button type="button" className="card card-blue profile-identity" onClick={openProfileEditor}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <AvatarBadge
                avatarUrl={profile.avatarUrl}
                avatarPreset={profile.avatarPreset}
                nickname={profile.nickname}
                size={56}
                ring={Boolean(authUser)}
              />
              <span
                style={{
                  position: 'absolute',
                  right: -2,
                  bottom: -2,
                  width: 21,
                  height: 21,
                  borderRadius: '50%',
                  background: 'var(--accent)',
                  color: '#fff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '2px solid var(--surface-elevated)',
                }}
              >
                <Camera size={11} />
              </span>
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text)' }}>{profile.nickname}</span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2.5px 9px',
                    borderRadius: 999,
                    background: authUser ? 'rgba(52, 199, 89, 0.15)' : 'var(--surface-elevated)',
                    color: authUser ? 'var(--good)' : 'var(--text-muted)',
                  }}
                >
                  {authUser ? '小岸账号 · @' + (authUser.username || '已登录') : '本地访客'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                {authUser
                  ? lastSyncedAt
                    ? '最近云同步：' + new Date(lastSyncedAt).toLocaleTimeString() + ' · 手机/平板无缝衔接'
                    : '已开启跨设备实时云同步，换设备不丢刷题与讲义进度'
                  : '点这里设置头像与昵称'}
              </div>
            </div>
            <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
          </button>

          {/* 入口 2-7 */}
          <div className="card profile-list">
            <EntryRow
              icon={<Cloud size={15.5} />}
              tint="#007AFF"
              title="账号与云同步"
              value={accountValue}
              onClick={() => setSection('account')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<Calendar size={15.5} />}
              tint="#FF9500"
              title="考期倒计时"
              value={examValue}
              onClick={() => setSection('exam')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<Gauge size={15.5} />}
              tint="#5856D6"
              title="学习偏好"
              value={themeValue}
              onClick={() => setSection('prefs')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<Database size={15.5} />}
              tint="#34C759"
              title="本机档案与备份"
              value={recordValue}
              onClick={() => setSection('backup')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<MessageSquarePlus size={15.5} />}
              tint="#0EA5E9"
              title="勘误与建议"
              onClick={() => {
                setFeedbackState({ status: 'idle' });
                setSection('feedback');
              }}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<Globe size={15.5} />}
              tint="#2563EB"
              title="关于小岸"
              value={'v' + APP_VERSION}
              onClick={() => setSection('about')}
            />
          </div>
        </>
      ) : (
        <>
          <div className="profile-subheader">
            <button
              type="button"
              className="btn btn-icon"
              style={{ width: 34, height: 34 }}
              onClick={() => setSection(null)}
              aria-label="返回我的"
            >
              <ChevronLeft size={18} />
            </button>
            <span className="profile-subtitle">{SECTION_TITLES[section]}</span>
          </div>
          {section === 'profile' ? (
            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <AvatarBadge avatarUrl={draftAvatarUrl} avatarPreset={draftPreset} nickname={draftNickname || '小岸'} size={66} ring />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, flex: 1 }}>
                  <button
                    type="button"
                    className="btn btn-tonal btn-pill"
                    style={{ fontSize: 12.5, padding: '8px 12px' }}
                    onClick={() => avatarFileRef.current?.click()}
                  >
                    <Camera size={14} /> 从相册上传头像（自动裁剪压缩）
                  </button>
                  {draftAvatarUrl ? (
                    <button
                      type="button"
                      className="chip"
                      style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: 11.5 }}
                      onClick={() => setDraftAvatarUrl(undefined)}
                    >
                      改用下方预设头像
                    </button>
                  ) : null}
                </div>
                <input ref={avatarFileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
              </div>

              <div className="card">
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>
                  或选择预设头像
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {AVATAR_PRESETS.map((p) => {
                    const selected = !draftAvatarUrl && draftPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setDraftAvatarUrl(undefined);
                          setDraftPreset(p.id);
                        }}
                        style={{
                          border: selected ? '2px solid var(--accent)' : '1px solid var(--border)',
                          borderRadius: 14,
                          padding: 6,
                          background: 'var(--surface)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <AvatarBadge avatarPreset={p.id} nickname={p.label} size={38} />
                        <span style={{ fontSize: 10.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  用户昵称（最多 24 字）
                </div>
                <input
                  className="input-field"
                  maxLength={24}
                  placeholder="输入你想显示的名字"
                  value={draftNickname}
                  onChange={(e) => setDraftNickname(e.target.value)}
                  required
                />
              </div>

              {profileSaveMsg ? (
                <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>{profileSaveMsg}</div>
              ) : null}

              <button type="submit" className="btn btn-primary btn-pill" style={{ width: '100%', padding: 12 }}>
                <Check size={15} /> 保存头像与昵称
              </button>
            </form>
          ) : null}

          {section === 'account' ? (
            <div className="card card-blue" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="settings-icon" style={{ background: authUser ? '#34C759' : '#8E8E93' }}>
                  <Cloud size={15.5} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 700 }}>
                    {authUser ? '小岸账号 · @' + (authUser.username || '已登录') : '本地访客 · 未登录云同步'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {authUser
                      ? lastSyncedAt
                        ? '最近云同步：' + new Date(lastSyncedAt).toLocaleTimeString() + ' · 手机/平板无缝衔接'
                        : '已开启跨设备实时云同步，换设备不丢刷题与讲义进度'
                      : '未登录也能用全部功能，数据只存在本机；登录后自动合并云端记录'}
                  </div>
                </div>
              </div>

              {authUser ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {/* 同步是全自动的（每次练习结束自动上传），不再需要手动按钮；这里只显示状态 */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '9px 12px',
                      borderRadius: 14,
                      background: 'var(--surface-elevated)',
                      fontSize: 12.5,
                      color: syncStatus === 'error' ? 'var(--bad)' : 'var(--text-secondary)',
                      fontWeight: 600,
                    }}
                  >
                    <Cloud size={15} />
                    {syncStatus === 'syncing'
                      ? '正在自动同步到云端…'
                      : syncStatus === 'error'
                        ? '自动同步暂时失败，稍后会自动重试'
                        : lastSyncedAt
                          ? `已自动同步 · ${new Date(lastSyncedAt).toLocaleTimeString()}`
                          : '已开启自动同步（每次练习结束自动上传）'}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ padding: '10px 8px', fontSize: 12 }}
                      onClick={() => {
                        setChangePwdNotice(null);
                        setChangePwdOpen((v) => !v);
                      }}
                    >
                      修改密码
                    </button>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ padding: '10px 8px', fontSize: 12, color: 'var(--text-secondary)' }}
                      onClick={() => void onLogoutAccount()}
                    >
                      <LogOut size={14} /> 退出
                    </button>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ padding: '10px 8px', fontSize: 12, color: 'var(--bad)' }}
                      onClick={() => {
                        setDeleteNotice('');
                        setDeletePassword('');
                        setDeleteSheetOpen((v) => !v);
                      }}
                    >
                      <Trash2 size={14} /> 注销
                    </button>
                  </div>
                  {syncMessage ? (
                    <div style={{ fontSize: 12, color: syncStatus === 'error' ? 'var(--bad)' : 'var(--good)', fontWeight: 600 }}>
                      {syncMessage}
                    </div>
                  ) : null}
                  {changePwdOpen ? (
                    <form
                      onSubmit={handleChangePassword}
                      style={{
                        background: 'var(--surface-elevated)',
                        padding: '13px 14px',
                        borderRadius: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                        boxShadow: 'var(--shadow-elevated)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 800 }}>修改登录密码</span>
                        <button type="button" className="btn btn-icon" style={{ width: 26, height: 26 }} onClick={() => setChangePwdOpen(false)}>
                          <X size={13} />
                        </button>
                      </div>
                      <input
                        type="password"
                        className="input-field"
                        style={{ fontSize: 13, padding: '9px 11px' }}
                        placeholder="当前密码"
                        value={curPassword}
                        onChange={(e) => setCurPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                      />
                      <input
                        type="password"
                        className="input-field"
                        style={{ fontSize: 13, padding: '9px 11px' }}
                        placeholder="新密码（至少 6 位）"
                        value={nextPassword}
                        onChange={(e) => setNextPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                      <input
                        type="password"
                        className="input-field"
                        style={{ fontSize: 13, padding: '9px 11px' }}
                        placeholder="确认新密码"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                      />
                      {changePwdNotice ? (
                        <div style={{ fontSize: 12, color: changePwdNotice.ok ? 'var(--good)' : 'var(--bad)', fontWeight: 600 }}>
                          {changePwdNotice.msg}
                        </div>
                      ) : null}
                      <button
                        type="submit"
                        className="btn btn-primary btn-pill"
                        style={{ padding: '10px', fontSize: 13 }}
                        disabled={changePwdBusy || !curPassword || nextPassword.length < 6}
                      >
                        {changePwdBusy ? '保存中…' : '确认修改密码'}
                      </button>
                    </form>
                  ) : null}
                  {deleteSheetOpen ? (
                    <form
                      onSubmit={handleDeleteAccount}
                      style={{
                        background: 'var(--surface-elevated)',
                        padding: '13px 14px',
                        borderRadius: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                        boxShadow: 'var(--shadow-elevated)',
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--bad)' }}>注销账号（不可恢复）</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                        将永久删除云端账号、头像昵称与全部云同步数据；本机学习记录会保留。输入当前密码确认。
                      </div>
                      <input
                        type="password"
                        className="input-field"
                        style={{ fontSize: 13, padding: '9px 11px' }}
                        placeholder="当前密码"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                        autoComplete="current-password"
                        required
                      />
                      {deleteNotice ? (
                        <div style={{ fontSize: 12, color: 'var(--bad)', fontWeight: 600 }}>{deleteNotice}</div>
                      ) : null}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-tonal btn-pill"
                          style={{ padding: '10px', fontSize: 13 }}
                          onClick={() => setDeleteSheetOpen(false)}
                        >
                          取消
                        </button>
                        <button
                          type="submit"
                          className="btn btn-pill"
                          style={{ padding: '10px', fontSize: 13, background: 'var(--bad)', color: '#fff', border: 'none' }}
                          disabled={deleteBusy || !deletePassword}
                        >
                          {deleteBusy ? '注销中…' : '确认永久注销'}
                        </button>
                      </div>
                    </form>
                  ) : null}
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-pill"
                      style={{ padding: '10px 10px', fontSize: 13 }}
                      onClick={() => {
                        setAuthNotice('');
                        setAuthSheetMode(authSheetMode === 'login' ? 'closed' : 'login');
                      }}
                    >
                      <LogIn size={14} /> 账号登录
                    </button>
                    <button
                      type="button"
                      className="btn btn-tonal btn-pill"
                      style={{ padding: '10px 10px', fontSize: 13 }}
                      onClick={() => {
                        setAuthNotice('');
                        setAuthNickname(profile.nickname);
                        setAuthSheetMode(authSheetMode === 'register' ? 'closed' : 'register');
                      }}
                    >
                      <UserPlus size={14} /> 注册云同步
                    </button>
                  </div>

                  {authSheetMode !== 'closed' ? (
                    <form
                      onSubmit={handleSubmitAuth}
                      style={{
                        background: 'var(--surface-elevated)',
                        padding: '13px 14px',
                        borderRadius: 18,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 9,
                        boxShadow: 'var(--shadow-elevated)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13, fontWeight: 800 }}>
                          {authSheetMode === 'register'
                            ? '注册小岸云账号（自动同步本机数据）'
                            : authSheetMode === 'reset'
                              ? '凭注册邀请码重置密码'
                              : '登录小岸账号（自动合并云端记录）'}
                        </span>
                        <button type="button" className="btn btn-icon" style={{ width: 26, height: 26 }} onClick={() => setAuthSheetMode('closed')}>
                          <X size={13} />
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: authSheetMode === 'register' ? '1fr 1fr' : '1fr', gap: 8 }}>
                        <input
                          className="input-field"
                          style={{ fontSize: 13, padding: '9px 11px' }}
                          placeholder="账号名（3-24位字母/数字/下划线）"
                          value={authUsername}
                          onChange={(e) => setAuthUsername(e.target.value)}
                          autoComplete="username"
                          required
                        />
                        {authSheetMode === 'register' ? (
                          <input
                            className="input-field"
                            style={{ fontSize: 13, padding: '9px 11px' }}
                            placeholder="显示昵称（可随时改）"
                            value={authNickname}
                            onChange={(e) => setAuthNickname(e.target.value)}
                          />
                        ) : null}
                      </div>
                      <input
                        type="password"
                        className="input-field"
                        style={{ fontSize: 13, padding: '9px 11px' }}
                        placeholder={authSheetMode === 'reset' ? '设置新密码（至少 6 位）' : '密码（至少 6 位）'}
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        autoComplete={authSheetMode === 'login' ? 'current-password' : 'new-password'}
                        required
                      />
                      {authSheetMode === 'register' || authSheetMode === 'reset' ? (
                        <input
                          className="input-field"
                          style={{ fontSize: 13, padding: '9px 11px', letterSpacing: '0.06em', textTransform: 'uppercase' }}
                          placeholder={authSheetMode === 'reset' ? '注册时使用的 8 位邀请码' : '邀请码（8 位，形如 ABCD-EFGH）'}
                          value={authInviteCode}
                          onChange={(e) => setAuthInviteCode(e.target.value)}
                          autoComplete="off"
                          required
                        />
                      ) : null}
                      {authNotice ? (
                        <div style={{ fontSize: 12, color: authNotice.includes('已重置') ? 'var(--good)' : 'var(--bad)', fontWeight: 600 }}>{authNotice}</div>
                      ) : null}
                      <button
                        type="submit"
                        className="btn btn-primary btn-pill"
                        style={{ width: '100%', padding: '10px', fontSize: 13 }}
                        disabled={
                          authBusy ||
                          !authUsername.trim() ||
                          authPassword.length < 6 ||
                          ((authSheetMode === 'register' || authSheetMode === 'reset') && !authInviteCode.trim())
                        }
                      >
                        <Cloud size={14} />{' '}
                        {authBusy
                          ? '处理中…'
                          : authSheetMode === 'register'
                            ? '完成注册并开启云同步'
                            : authSheetMode === 'reset'
                              ? '验证邀请码并重置密码'
                              : '登录并合并云端数据'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthNotice('');
                          setAuthSheetMode(authSheetMode === 'reset' ? 'login' : 'reset');
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: '2px 4px',
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--accent)',
                          cursor: 'pointer',
                          alignSelf: 'center',
                        }}
                      >
                        {authSheetMode === 'reset' ? '想起密码了？返回登录' : '忘记密码？凭邀请码自助重置'}
                      </button>
                    </form>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}

          {section === 'exam' ? (
            <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="settings-icon" style={{ background: '#FF9500' }}>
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
                      className={'chip' + (active ? ' active' : '')}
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
              {daysLeft !== null ? (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center' }}>
                  距目标考期还有 {daysLeft} 天
                </div>
              ) : null}
            </div>
          ) : null}
          {section === 'prefs' ? (
            <div className="card" style={{ padding: '4px 16px' }}>
              <div className="inset-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="settings-icon" style={{ background: '#1D1D1F' }}>
                    {preferences.theme === 'dark' ? <Moon size={15.5} /> : <Sun size={15.5} />}
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>外观主题</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>跟随系统 / 浅色 / 深色</div>
                  </div>
                </div>
                <SegmentedControl
                  value={preferences.theme === 'light' || preferences.theme === 'dark' ? preferences.theme : 'system'}
                  onChange={(theme) => onUpdatePrefs({ theme })}
                  style={{ width: 186 }}
                  options={[
                    { id: 'system', label: '跟随系统' },
                    { id: 'light', label: '浅色' },
                    { id: 'dark', label: '深色' },
                  ]}
                />
              </div>

              <div className="inset-divider" />

              <div className="inset-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="settings-icon" style={{ background: '#007AFF' }}>
                    <Keyboard size={15.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>键盘排序</div>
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
                  <span className="settings-icon" style={{ background: '#AF52DE' }}>
                    <Type size={15.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>讲义阅读字号</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>小 / 中 / 大 · 仅作用于讲义正文</div>
                  </div>
                </div>
                <SegmentedControl
                  value={resolveReaderFontScale(preferences)}
                  onChange={(v) => onUpdatePrefs(readerFontScalePatch(v as ReaderFontScale))}
                  style={{ width: 138 }}
                  options={[
                    { id: 'small', label: '小' },
                    { id: 'medium', label: '中' },
                    { id: 'large', label: '大' },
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
                    <div style={{ fontSize: 16, fontWeight: 600 }}>估算容差</div>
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
                    <div style={{ fontSize: 16, fontWeight: 600 }}>触控笔防误触</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>草稿板忽略手掌触控</div>
                  </div>
                </div>
                <button
                  type="button"
                  className={'toggle-switch' + (preferences.stylusMode ? ' on' : '')}
                  onClick={() => onUpdatePrefs({ stylusMode: !preferences.stylusMode })}
                  aria-label="触控笔模式"
                >
                  <span className="toggle-thumb" />
                </button>
              </div>

              <div className="inset-divider" />

              <div className="inset-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="settings-icon" style={{ background: '#0070e0' }}>
                    <Sparkles size={15.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>主题强调色</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>海蓝 / 松绿 / 琥珀 / 紫灰</div>
                  </div>
                </div>
                <SegmentedControl
                  value={preferences.accentColor ?? 'blue'}
                  onChange={(accentColor) => onUpdatePrefs({ accentColor: accentColor as AccentColorId })}
                  style={{ width: 186 }}
                  options={[
                    { id: 'blue', label: '海蓝' },
                    { id: 'emerald', label: '松绿' },
                    { id: 'amber', label: '琥珀' },
                    { id: 'violet', label: '紫灰' },
                  ]}
                />
              </div>

              <div className="inset-divider" />

              <div className="inset-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="settings-icon" style={{ background: '#5D3FD3' }}>
                    <Type size={15.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>全局字号舒适度</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>标准 / 舒适大字</div>
                  </div>
                </div>
                <SegmentedControl
                  value={preferences.fontScale ?? 'normal'}
                  onChange={(fontScale) => onUpdatePrefs({ fontScale })}
                  style={{ width: 144 }}
                  options={[
                    { id: 'normal', label: '标准' },
                    { id: 'large', label: '大字' },
                  ]}
                />
              </div>

              <div className="inset-divider" />

              <div className="inset-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="settings-icon" style={{ background: '#007AFF' }}>
                    <Volume2 size={15.5} />
                  </span>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 600 }}>答题音效与差异震动</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>对错区分清脆提示音与震感</div>
                  </div>
                </div>
                <button
                  type="button"
                  className={'toggle-switch' + (preferences.soundEnabled ? ' on' : '')}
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
                    <div style={{ fontSize: 16, fontWeight: 600 }}>浮窗附带公式提示</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>中央自动浮窗同时显示公式</div>
                  </div>
                </div>
                <button
                  type="button"
                  className={'toggle-switch' + (preferences.quickFeedback ? ' on' : '')}
                  onClick={() => onUpdatePrefs({ quickFeedback: !preferences.quickFeedback })}
                  aria-label="公式提示"
                >
                  <span className="toggle-thumb" />
                </button>
              </div>
            </div>
          ) : null}

          {section === 'backup' ? (
            <>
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
                    fontSize: 11.5,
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
                    if (window.confirm('确定清空刷题记录、错题本、成语记忆与专注历史吗？\n\n清空会同步到云端：已登录账号在其他设备上的这些旧记录也会一并删除，不可恢复。\n保留：个人记忆词条、申论收藏、成语经验值与最高连击、已掌握内容、设置。')) {
                      onClearRecords();
                      setBackupMsg('本地记录已清空');
                    }
                  }}
                >
                  <Trash2 size={15} /> 清空并同步到云端
                </button>
              </div>
            </>
          ) : null}

          {section === 'feedback' ? (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
                  rows={5}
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
          ) : null}

          {section === 'about' ? (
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
                <button
                  type="button"
                  className="btn btn-soft"
                  style={{ fontSize: 13 }}
                  onClick={() => {
                    fetch('/api/ota/manifest')
                      .then((r) => r.json())
                      .then((d: { ok?: boolean; version?: string; bundleHash?: string; assetCount?: number }) => {
                        if (d.ok) {
                          setOtaInfo(`OTA 静默热更就绪 · 资源 ${d.assetCount ?? 0} 项 · 指纹 ${d.bundleHash || 'dev'}`);
                        }
                      })
                      .catch(() => setOtaInfo('离线单机运行中'));
                  }}
                >
                  OTA 静态指纹校验
                </button>
                {portalOrigin ? (
                  <a
                    href={portalOrigin + '/'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                    style={{ fontSize: 13, textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> 打开官网下载页
                  </a>
                ) : null}
              </div>

              {otaInfo ? (
                <div style={{ fontSize: 12, color: 'var(--accent)', background: 'var(--accent-soft)', borderRadius: 14, padding: '8px 11px' }}>
                  {otaInfo}
                </div>
              ) : null}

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
                    borderRadius: 14,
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
                        {updateResult.release.sizeText ? '（' + updateResult.release.sizeText + '）' : ''}，支持无损覆盖升级！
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
          ) : null}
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
      )}

      {/* __PART3__ */}
    </div>
  );
};
