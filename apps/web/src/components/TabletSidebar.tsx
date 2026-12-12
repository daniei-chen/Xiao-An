import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Clock3, Keyboard, Moon, PanelLeftClose, PanelLeftOpen, PenTool, Sun } from 'lucide-react';
import { ThemeMode, UserProfile } from '@xingce/core';
import { AvatarBadge } from './AvatarBadge';
import { PillTabItem } from './SlidingPillTabBar';
import { useFocusTimerLiveBadge } from '../hooks/useFocusTimer';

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
  onOpenShortcuts?: () => void;
}

const SLOT_STEP = 48; // 44px button height + 4px vertical gap
const RELEASE_CANCEL_MARGIN = 64;

/**
 * Apple iPadOS Liquid Glass Sidebar:
 * Shares the same sliding-pill physics & pointer release-to-switch feel as SlidingPillTabBar.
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
  onOpenShortcuts,
}: TabletSidebarProps<T>) {
  const subscribedLiveFocusBadge = useFocusTimerLiveBadge();
  const resolvedFocusBadge = liveFocusBadge !== undefined ? liveFocusBadge : subscribedLiveFocusBadge;
  const navRef = useRef<HTMLElement>(null);
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.id === activeTab));
  const draggingRef = useRef(false);
  const suppressClickRef = useRef(false);
  const suppressResetTimerRef = useRef<number | null>(null);
  const releaseTimerRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [releasedTab, setReleasedTab] = useState<T | null>(null);
  const startRef = useRef<{ y: number; moved: boolean; pointerId: number }>({
    y: 0,
    moved: false,
    pointerId: -1,
  });

  useEffect(() => {
    return () => {
      if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current);
      if (suppressResetTimerRef.current !== null) window.clearTimeout(suppressResetTimerRef.current);
    };
  }, []);

  const triggerReleaseFeedback = (tabId: T) => {
    if (releaseTimerRef.current !== null) window.clearTimeout(releaseTimerRef.current);
    setReleasedTab(null);
    window.requestAnimationFrame(() => {
      setReleasedTab(tabId);
      releaseTimerRef.current = window.setTimeout(() => {
        setReleasedTab(null);
      }, 220);
    });
  };

  const computeRatio = (clientY: number): number => {
    const el = navRef.current;
    if (!el) return activeIndex;
    const rect = el.getBoundingClientRect();
    const relY = clientY - rect.top - 5 - 22;
    return Math.max(0, Math.min(tabs.length - 1, relY / SLOT_STEP));
  };

  const isWithinReleaseZone = (clientX: number, clientY: number): boolean => {
    const el = navRef.current;
    if (!el) return true;
    const rect = el.getBoundingClientRect();
    return (
      clientX >= rect.left - RELEASE_CANCEL_MARGIN &&
      clientX <= rect.right + RELEASE_CANCEL_MARGIN &&
      clientY >= rect.top - RELEASE_CANCEL_MARGIN &&
      clientY <= rect.bottom + RELEASE_CANCEL_MARGIN
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingRef.current = true;
    suppressClickRef.current = false;
    startRef.current = { y: e.clientY, moved: false, pointerId: e.pointerId };
    setDragging(true);
    setDragIndex(activeIndex);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    if (!startRef.current.moved && Math.abs(e.clientY - startRef.current.y) > 5) {
      startRef.current.moved = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore synthetic events
      }
    }
    if (startRef.current.moved) {
      setDragIndex(computeRatio(e.clientY));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    setDragIndex(null);

    suppressClickRef.current = true;
    if (suppressResetTimerRef.current !== null) window.clearTimeout(suppressResetTimerRef.current);
    suppressResetTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 100);

    if (!isWithinReleaseZone(e.clientX, e.clientY)) return;

    const target = tabs[Math.round(computeRatio(e.clientY))];
    if (target) {
      triggerReleaseFeedback(target.id);
      onChange(target.id);
    }
  };

  const currentPos = dragIndex !== null ? dragIndex : activeIndex;
  const isSliding = dragging && startRef.current.moved;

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
            <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)' }}>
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

      {/* Main Nav Tabs with Vertical Liquid-Glass Sliding Pill */}
      <nav
        ref={navRef}
        className="tablet-sidebar-nav"
        role="tablist"
        aria-label="平板主导航"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragging(false);
          setDragIndex(null);
        }}
      >
        <div
          className={`tablet-nav-pill ${isSliding ? 'tablet-nav-pill--dragging' : ''} ${
            releasedTab ? 'tablet-nav-pill--released' : ''
          }`}
          style={{
            transform: `translateY(${currentPos * SLOT_STEP}px)`,
            transition: isSliding
              ? 'transform 0.04s linear'
              : 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
        {tabs.map((tab, idx) => {
          const active = dragIndex !== null ? Math.round(dragIndex) === idx : tab.id === activeTab;
          const isReleased = releasedTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={tab.id === activeTab}
              aria-label={tab.label}
              title={tab.label}
              className={`tablet-nav-item ${active ? 'active' : ''} ${
                isReleased ? 'tablet-nav-item--released' : ''
              }`}
              onClick={() => {
                if (suppressClickRef.current) {
                  suppressClickRef.current = false;
                  return;
                }
                triggerReleaseFeedback(tab.id);
                onChange(tab.id);
              }}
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
            className="tablet-tool-item tablet-account-item"
            style={{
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
            <span className="tablet-account-text">
              <span className="tablet-account-name">{profile.nickname}</span>
              <span
                className="tablet-account-sub"
                style={{ color: isSignedIn ? 'var(--good)' : 'var(--text-muted)' }}
              >
                {isSignedIn ? '● 已开启云同步' : '点此登录云同步'}
              </span>
            </span>
          </button>
        ) : null}
        {resolvedFocusBadge && onJumpFocus ? (
          <button
            type="button"
            className="tablet-tool-item tabular"
            style={{
              background: 'rgba(52, 199, 89, 0.14)',
              color: 'var(--good)',
              fontWeight: 700,
            }}
            onClick={onJumpFocus}
            title={`专注计时中 ${resolvedFocusBadge}`}
            aria-label={`专注计时中 ${resolvedFocusBadge}`}
          >
            <Clock3 size={16} strokeWidth={2.2} />
            <span className="tablet-tool-label">专注 {resolvedFocusBadge}</span>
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
        {onOpenShortcuts ? (
          <button
            type="button"
            className="tablet-tool-item"
            onClick={onOpenShortcuts}
            title="键盘与分屏快捷键 (?)"
            aria-label="快捷键说明"
          >
            <Keyboard size={17} strokeWidth={2} />
            <span className="tablet-tool-label">快捷键 (?)</span>
          </button>
        ) : null}
      </div>
    </aside>
  );
}
