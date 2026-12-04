import React from 'react';
import { BookOpen, Clock3, Moon, PanelLeftClose, PanelLeftOpen, PenTool, Sun } from 'lucide-react';
import { ThemeMode, UserProfile } from '@xingce/core';
import { AvatarBadge } from './AvatarBadge';
import { PillTabItem } from './SlidingPillTabBar';

interface TabletSidebarProps<T extends string> {
  tabs: PillTabItem<T>[];
  activeTab: T;
  theme: ThemeMode;
  collapsed: boolean;
  profile?: UserProfile;
  isSignedIn?: boolean;
  liveFocusBadge?: string | null;
  onJumpFocus?: () => void;
  onJumpProfile?: () => void;
  onToggleCollapse: () => void;
  onChange: (tab: T) => void;
  onOpenScratchpad: () => void;
  onOpenCheatsheet: () => void;
  onToggleTheme: () => void;
}

/**
 * Apple iPadOS Liquid Glass Sidebar:
 * Defaults to OPEN (expanded with brand + labels), and supports 1-tap collapse to pure icon rail.
 */
export function TabletSidebar<T extends string>({
  tabs,
  activeTab,
  theme,
  collapsed,
  profile,
  isSignedIn = false,
  liveFocusBadge,
  onJumpFocus,
  onJumpProfile,
  onToggleCollapse,
  onChange,
  onOpenScratchpad,
  onOpenCheatsheet,
  onToggleTheme,
}: TabletSidebarProps<T>) {
  return (
    <aside
      className={`tablet-sidebar ${collapsed ? 'tablet-sidebar--collapsed' : ''}`}
      aria-label="平板主导航"
    >
      {/* Brand Header + Collapse/Expand Toggle */}
      <div className="tablet-sidebar-brand">
        <div className="tablet-sidebar-brand-main">
          <img
            src="./favicon.png"
            alt="小岸"
            className="tablet-sidebar-logo"
          />
          <div className="tablet-sidebar-brand-text">
            <div style={{ fontSize: 16.5, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)' }}>
              小岸
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
              你的日常备考助手
            </div>
          </div>
        </div>
        <button
          type="button"
          className="tablet-collapse-btn"
          onClick={onToggleCollapse}
          title={collapsed ? '展开侧边栏' : '收起为图标栏'}
          aria-label={collapsed ? '展开侧边栏' : '收起为图标栏'}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen size={16} strokeWidth={2} /> : <PanelLeftClose size={16} strokeWidth={2} />}
        </button>
      </div>

      {/* Main Nav Tabs */}
      <nav className="tablet-sidebar-nav" role="tablist">
        {tabs.map((tab) => {
          const active = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={tab.label}
              title={tab.label}
              className={`tablet-nav-item ${active ? 'active' : ''}`}
              onClick={() => onChange(tab.id)}
            >
              <span className="tablet-nav-icon">{tab.renderIcon(active)}</span>
              <span className="tablet-nav-label">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Study Tools */}
      <div className="tablet-sidebar-tools">
        {profile && onJumpProfile ? (
          <button
            type="button"
            className="tablet-tool-item"
            style={{
              padding: collapsed ? '6px' : '7px 10px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              background: 'var(--surface-elevated)',
              boxShadow: 'var(--shadow-elevated)',
            }}
            onClick={onJumpProfile}
            title={`${profile.nickname}${isSignedIn ? ' · 已云同步' : ' · 点击登录云同步'}`}
          >
            <AvatarBadge
              avatarUrl={profile.avatarUrl}
              avatarPreset={profile.avatarPreset}
              nickname={profile.nickname}
              size={26}
              ring={isSignedIn}
            />
            <span
              className="tablet-tool-label"
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                lineHeight: 1.2,
                minWidth: 0,
              }}
            >
              <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 118 }}>
                {profile.nickname}
              </span>
              <span style={{ fontSize: 10, color: isSignedIn ? 'var(--good)' : 'var(--text-muted)' }}>
                {isSignedIn ? '● 已开启云同步' : '点此登录云同步'}
              </span>
            </span>
          </button>
        ) : null}
        {liveFocusBadge && onJumpFocus ? (
          <button
            type="button"
            className="tablet-tool-item tabular"
            style={{
              background: 'rgba(52, 199, 89, 0.14)',
              color: 'var(--good)',
              fontWeight: 700,
            }}
            onClick={onJumpFocus}
            title={`专注计时中 ${liveFocusBadge}`}
            aria-label={`专注计时中 ${liveFocusBadge}`}
          >
            <Clock3 size={16} strokeWidth={2.2} />
            <span className="tablet-tool-label">专注 {liveFocusBadge}</span>
          </button>
        ) : null}
        <button
          type="button"
          className="tablet-tool-item"
          onClick={onOpenScratchpad}
          title="全屏手写草稿板"
          aria-label="全屏手写草稿板"
        >
          <PenTool size={17} strokeWidth={2} />
          <span className="tablet-tool-label">全屏草稿</span>
        </button>
        <button
          type="button"
          className="tablet-tool-item"
          onClick={onOpenCheatsheet}
          title="公式与闪卡速查"
          aria-label="公式与闪卡速查"
        >
          <BookOpen size={17} strokeWidth={2} />
          <span className="tablet-tool-label">速查闪卡</span>
        </button>
        <button
          type="button"
          className="tablet-tool-item"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切换浅色纯白' : '切换 OLED 纯黑'}
          aria-label={theme === 'dark' ? '切换浅色纯白' : '切换 OLED 纯黑'}
        >
          {theme === 'dark' ? <Sun size={17} strokeWidth={2} /> : <Moon size={17} strokeWidth={2} />}
          <span className="tablet-tool-label">{theme === 'dark' ? '亮白模式' : '纯黑模式'}</span>
        </button>
      </div>
    </aside>
  );
}
