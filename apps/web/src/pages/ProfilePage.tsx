import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Database,
  Eye,
  Gauge,
  Globe,
  HardDrive,
  Keyboard,
  LogIn,
  LogOut,
  MessageSquarePlus,
  Moon,
  PenTool,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Type,
  UserPlus,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import {
  AccentColorId,
  AuxiliaryStudyState,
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
  CloudSnapshotMeta,
  CloudSyncStats,
  ReaderFontScale,
  readerFontScalePatch,
  resolveReaderFontScale,
} from '../store/useAppStore';
import { computeDaysUntil, getUpcomingExamPresets } from '../utils/examPresets';
import {
  APP_VERSION,
  UpdateCheckResult,
  registerBackHandler,
  syncNativeDailyReminder,
} from '../utils/nativeBridge';

const PrivacySovereigntyModal = lazy(() =>
  import('../components/PrivacySovereigntyModal').then((m) => ({ default: m.PrivacySovereigntyModal }))
);
const BackupSection = lazy(() =>
  import('./profile/BackupSection').then((m) => ({ default: m.BackupSection }))
);
const FeedbackSection = lazy(() =>
  import('./profile/FeedbackAboutSection').then((m) => ({ default: m.FeedbackSection }))
);
const AboutSection = lazy(() =>
  import('./profile/FeedbackAboutSection').then((m) => ({ default: m.AboutSection }))
);
const OfflineCacheSection = lazy(() =>
  import('./profile/OfflineCacheSection').then((m) => ({ default: m.OfflineCacheSection }))
);

interface ProfilePageProps {
  payload: SyncPayload;
  auxiliaryState?: AuxiliaryStudyState;
  onUpdateAuxiliaryState?: (updater: (prev: AuxiliaryStudyState) => AuxiliaryStudyState) => void;
  authUser: AccountUser | null;
  lastSyncedAt: number | null;
  syncStatus: 'idle' | 'syncing' | 'ok' | 'error';
  syncMessage: string;
  lastSyncMergeSummary?: string;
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
  onListCloudSnapshots?: () => Promise<CloudSnapshotMeta[]>;
  onCreateCloudSnapshot?: (label: string) => Promise<{ ok: boolean; message: string }>;
  onRestoreCloudSnapshot?: (snapshotId: string) => Promise<{ ok: boolean; message: string }>;
  onUpdateCloudSnapshotNote?: (snapshotId: string, note: string) => Promise<{ ok: boolean; message: string }>;
  onFetchCloudSyncStats?: () => Promise<CloudSyncStats | null>;
  onOpenCheatsheet: () => void;
  onImportJson: (text: string) => { ok: boolean; summary?: string };
  onClearRecords: () => void;
  onMarkBackupExported?: () => void;
  updateResult: UpdateCheckResult | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => void;
  onOpenUpdateModal: () => void;
}

/** v0.0.7：我的页面改成微信式入口列表，主页面只放核心入口，具体设置进子页。 */
type ProfileSection = 'profile' | 'account' | 'exam' | 'prefs' | 'backup' | 'offline' | 'feedback' | 'about';

const SECTION_TITLES: Record<ProfileSection, string> = {
  profile: '个人资料',
  account: '账号与云同步',
  exam: '考期倒计时',
  prefs: '学习偏好',
  backup: '本机档案与备份',
  offline: '离线题库缓存',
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
  auxiliaryState,
  onUpdateAuxiliaryState,
  authUser,
  lastSyncedAt,
  syncStatus,
  syncMessage,
  lastSyncMergeSummary,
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
  onMarkBackupExported,
  updateResult,
  checkingUpdate,
  onCheckUpdate,
  onOpenUpdateModal,
  onListCloudSnapshots,
  onCreateCloudSnapshot,
  onRestoreCloudSnapshot,
  onUpdateCloudSnapshotNote,
  onFetchCloudSyncStats,
}) => {
  const { preferences } = payload;
  const profile = payload.profile ?? DEFAULT_PROFILE;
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
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  const [calendarOpen, setCalendarOpen] = useState<boolean>(false);
  const examPresets = useMemo(() => getUpcomingExamPresets(), []);

  // 安卓返回键：优先关掉页内弹层，再退回主列表；不处理时交回 App（切回练习页）
  useEffect(() => {
    return registerBackHandler(() => {
      if (deleteSheetOpen) {
        setDeleteSheetOpen(false);
        return true;
      }
      if (changePwdOpen) {
        setChangePwdOpen(false);
        return true;
      }
      if (authSheetMode !== 'closed') {
        setAuthSheetMode('closed');
        return true;
      }
      if (calendarOpen) {
        setCalendarOpen(false);
        return true;
      }
      if (section !== null) {
        setSection(null);
        return true;
      }
      return false;
    });
  }, [deleteSheetOpen, changePwdOpen, authSheetMode, calendarOpen, section]);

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
            <button type="button" className="profile-entry" onClick={() => setSection('account')}>
              <span className="settings-icon" style={{ background: '#007AFF', flexShrink: 0 }}>
                <Cloud size={15.5} />
              </span>
              <span className="profile-entry-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                账号与云同步
                <span
                  className="sync-status-dot"
                  style={{
                    background: !authUser
                      ? 'var(--text-muted)'
                      : syncStatus === 'syncing'
                        ? 'var(--accent)'
                        : syncStatus === 'error'
                          ? 'var(--warn)'
                          : 'var(--good)',
                  }}
                />
              </span>
              <span className="profile-entry-value tabular">
                {authUser
                  ? syncStatus === 'syncing'
                    ? '同步中…'
                    : syncStatus === 'error'
                      ? '本机已存 · 待同步'
                      : lastSyncedAt
                        ? '已同步'
                        : accountValue
                  : accountValue}
              </span>
              <ChevronRight size={16} color="var(--text-muted)" style={{ flexShrink: 0 }} />
            </button>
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
              value={payload.lastBackupExportAt ? recordValue : `${recordValue} · 待备份`}
              onClick={() => setSection('backup')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<HardDrive size={15.5} />}
              tint="#007AFF"
              title="离线题库缓存"
              value="全科随身离线"
              onClick={() => setSection('offline')}
            />
            <div className="inset-divider" />
            <EntryRow
              icon={<MessageSquarePlus size={15.5} />}
              tint="#0EA5E9"
              title="勘误与建议"
              onClick={() => setSection('feedback')}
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

              <div className="v090-sync-card-grid tabular">
                <div className="v090-sync-stat">
                  <strong>{payload.records.length}</strong>
                  <span>做题记录</span>
                </div>
                <div className="v090-sync-stat">
                  <strong>{payload.mistakes.length}</strong>
                  <span>本机错题</span>
                </div>
                <div className="v090-sync-stat">
                  <strong>{payload.auxiliaryState?.customMemoryCards?.length ?? 0}</strong>
                  <span>私人记忆卡</span>
                </div>
              </div>

              {authUser ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 7,
                      padding: '9px 12px',
                      borderRadius: 14,
                      background: 'var(--surface-elevated)',
                      fontSize: 12.5,
                      color: syncStatus === 'error' ? 'var(--bad)' : 'var(--text-secondary)',
                      fontWeight: 600,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <Cloud size={15} />
                      {syncStatus === 'syncing'
                        ? '正在同步到云端…'
                        : syncStatus === 'error'
                          ? '同步暂未成功（可能离线）'
                          : lastSyncedAt
                            ? `已同步 · ${new Date(lastSyncedAt).toLocaleTimeString()}`
                            : '已开启自动同步（练习结束自动上传）'}
                    </span>
                    <button
                      type="button"
                      className="btn btn-soft btn-pill"
                      style={{ fontSize: 11, padding: '4px 10px' }}
                      disabled={syncStatus === 'syncing'}
                      onClick={() => void onSyncAccountNow()}
                    >
                      {syncStatus === 'error' ? '立即重试' : '立即同步'}
                    </button>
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
                  {lastSyncMergeSummary ? (
                    <div style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}>
                      {lastSyncMergeSummary}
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
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="section-label">外观与护眼</div>
              <div className="card" style={{ padding: '4px 16px' }}>
                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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

                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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

                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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

                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="settings-icon" style={{ background: '#4F46E5' }}>
                      <Type size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>阅读排版密度</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>紧凑 / 舒适 / 大字护眼</div>
                    </div>
                  </div>
                  <SegmentedControl
                    value={auxiliaryState?.drillPrefs?.readingDensity ?? 'comfort'}
                    onChange={(readingDensity) =>
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: {
                          ...(prev.drillPrefs ?? {}),
                          readingDensity: readingDensity as 'compact' | 'comfort' | 'large',
                        },
                      }))
                    }
                    style={{ width: 176 }}
                    options={[
                      { id: 'compact', label: '紧凑' },
                      { id: 'comfort', label: '舒适' },
                      { id: 'large', label: '大字' },
                    ]}
                  />
                </div>

                <div className="inset-divider" />

                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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
                    <span className="settings-icon" style={{ background: '#1D1D1F' }}>
                      <Sparkles size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>深色纯黑 OLED 护眼</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>夜间深色模式下启用纯黑画布</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(auxiliaryState?.drillPrefs?.oledBlack)}
                    className={'toggle-switch' + (auxiliaryState?.drillPrefs?.oledBlack ? ' on' : '')}
                    onClick={() =>
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: {
                          ...(prev.drillPrefs ?? {}),
                          oledBlack: !prev.drillPrefs?.oledBlack,
                        },
                      }))
                    }
                    aria-label="深色纯黑 OLED 护眼"
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>

                <div className="inset-divider" />

                <div className="inset-row">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="settings-icon" style={{ background: '#F59E0B' }}>
                      <Eye size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>护眼暖纸色主题</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>浅色模式下切换米黄暖纸底护眼</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(auxiliaryState?.drillPrefs?.warmPaper)}
                    className={'toggle-switch' + (auxiliaryState?.drillPrefs?.warmPaper ? ' on' : '')}
                    onClick={() =>
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: {
                          ...(prev.drillPrefs ?? {}),
                          warmPaper: !prev.drillPrefs?.warmPaper,
                        },
                      }))
                    }
                    aria-label="护眼暖纸色主题"
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
              </div>

              <div className="section-label">刷题手感与节奏</div>
              <div className="card" style={{ padding: '4px 16px' }}>
                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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

                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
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
                    role="switch"
                    aria-checked={Boolean(preferences.stylusMode)}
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
                    <span className="settings-icon" style={{ background: '#0EA5E9' }}>
                      <Smartphone size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>通勤单手拇指模式</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>小屏刷题把核心操作栏下沉至底部拇指区</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(auxiliaryState?.drillPrefs?.oneHandMode)}
                    className={'toggle-switch' + (auxiliaryState?.drillPrefs?.oneHandMode ? ' on' : '')}
                    onClick={() =>
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: {
                          ...(prev.drillPrefs ?? {}),
                          oneHandMode: !prev.drillPrefs?.oneHandMode,
                        },
                      }))
                    }
                    aria-label="通勤单手拇指模式"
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
                      <div style={{ fontSize: 16, fontWeight: 600 }}>答题音效与差异震动</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>对错区分清脆提示音与震感</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(preferences.soundEnabled)}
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
                    role="switch"
                    aria-checked={Boolean(preferences.quickFeedback)}
                    className={'toggle-switch' + (preferences.quickFeedback ? ' on' : '')}
                    onClick={() => onUpdatePrefs({ quickFeedback: !preferences.quickFeedback })}
                    aria-label="公式提示"
                  >
                    <span className="toggle-thumb" />
                  </button>
                </div>
              </div>

              <div className="section-label">提醒与每日目标</div>
              <div className="card" style={{ padding: '4px 16px' }}>
                <div className="inset-row" style={{ flexWrap: 'wrap', rowGap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="settings-icon" style={{ background: '#0070e0' }}>
                      <Zap size={16} />
                    </span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 600 }}>每日目标题量</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>驾驶舱联动展示今日达成进度</div>
                    </div>
                  </div>
                  <SegmentedControl
                    value={String(auxiliaryState?.drillPrefs?.dailyGoalQuestions ?? 20)}
                    onChange={(v) =>
                      onUpdateAuxiliaryState?.((prev) => ({
                        ...prev,
                        drillPrefs: {
                          ...(prev.drillPrefs ?? {}),
                          dailyGoalQuestions: Number(v),
                        },
                      }))
                    }
                    style={{ width: 176 }}
                    options={[
                      { id: '10', label: '10' },
                      { id: '20', label: '20' },
                      { id: '30', label: '30' },
                      { id: '50', label: '50' },
                    ]}
                  />
                </div>

                <div className="inset-divider" />

                <div className="inset-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className="settings-icon" style={{ background: '#5856D6' }}>
                        <Bell size={15.5} />
                      </span>
                      <div>
                        <div style={{ fontSize: 16, fontWeight: 600 }}>每日温和提醒（纯本地）</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          不依赖推送服务 · 提醒今日 FSRS 临界抢救
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(auxiliaryState?.dailyReminder?.enabled)}
                      className={'toggle-switch' + (auxiliaryState?.dailyReminder?.enabled ? ' on' : '')}
                      onClick={() => {
                        const cur = auxiliaryState?.dailyReminder ?? { enabled: false, hour: 20, minute: 30 };
                        const next = { ...cur, enabled: !cur.enabled };
                        onUpdateAuxiliaryState?.((prev) => ({
                          ...prev,
                          dailyReminder: next,
                        }));
                        syncNativeDailyReminder(next);
                      }}
                      aria-label="每日温和提醒（纯本地）"
                    >
                      <span className="toggle-thumb" />
                    </button>
                  </div>
                  {auxiliaryState?.dailyReminder?.enabled ? (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingLeft: 42 }}>
                      {[
                        { label: '08:00 早间', hour: 8, minute: 0 },
                        { label: '12:30 午休', hour: 12, minute: 30 },
                        { label: '20:30 晚间', hour: 20, minute: 30 },
                        { label: '21:30 睡前', hour: 21, minute: 30 },
                      ].map((slot) => {
                        const active =
                          auxiliaryState.dailyReminder?.hour === slot.hour &&
                          auxiliaryState.dailyReminder?.minute === slot.minute;
                        return (
                          <button
                            key={slot.label}
                            type="button"
                            className={`chip ${active ? 'chip--active' : ''}`}
                            style={{ fontSize: 11.5, padding: '4px 10px' }}
                            onClick={() => {
                              const next = { enabled: true, hour: slot.hour, minute: slot.minute };
                              onUpdateAuxiliaryState?.((prev) => ({
                                ...prev,
                                dailyReminder: next,
                              }));
                              syncNativeDailyReminder(next);
                            }}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          {section === 'backup' ? (
            <Suspense fallback={<div className="card" style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>加载中…</div>}>
              <BackupSection
                payload={payload}
                localStats={localStats}
                isSignedIn={Boolean(authUser)}
                onListCloudSnapshots={onListCloudSnapshots}
                onCreateCloudSnapshot={onCreateCloudSnapshot}
                onRestoreCloudSnapshot={onRestoreCloudSnapshot}
                onUpdateCloudSnapshotNote={onUpdateCloudSnapshotNote}
                onFetchCloudSyncStats={onFetchCloudSyncStats}
                onImportJson={onImportJson}
                onClearRecords={onClearRecords}
                onOpenPrivacyModal={() => setPrivacyModalOpen(true)}
                onMarkBackupExported={onMarkBackupExported}
              />
            </Suspense>
          ) : null}

          {section === 'offline' ? (
            <Suspense fallback={<div className="card" style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>加载中…</div>}>
              <OfflineCacheSection />
            </Suspense>
          ) : null}

          {section === 'feedback' ? (
            <Suspense fallback={<div className="card" style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>加载中…</div>}>
              <FeedbackSection
                syncStatus={syncStatus}
                diagnosticStats={{
                  records: payload.records.length,
                  mistakes: payload.mistakes.length,
                  cards: payload.auxiliaryState?.customMemoryCards?.length ?? 0,
                }}
              />
            </Suspense>
          ) : null}

          {section === 'about' ? (
            <Suspense fallback={<div className="card" style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>加载中…</div>}>
              <AboutSection
                updateResult={updateResult}
                checkingUpdate={checkingUpdate}
                onCheckUpdate={onCheckUpdate}
                onOpenUpdateModal={onOpenUpdateModal}
                onOpenPrivacyModal={() => setPrivacyModalOpen(true)}
              />
            </Suspense>
          ) : null}

        </>
      )}

      {privacyModalOpen ? (
        <Suspense fallback={null}>
          <PrivacySovereigntyModal open={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} />
        </Suspense>
      ) : null}

      {/* __PART3__ */}
    </div>
  );
};
