import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuxiliaryDrillPrefs,
  FocusSession,
  LastActivityHint,
  ParsedSharedCard,
  PlanTodoItem,
  PracticeQuestion,
  SharedImportClassification,
  customMemoryCardFsrsKey,
  generateDailyWarmupBatch,
  uid,
} from '@xingce/core';
import { PracticeDraftScope } from './utils/practiceDraft';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { InstallGuideBanner } from './components/InstallGuideBanner';
import { OfflineStatusBar } from './components/OfflineStatusBar';
import { SlidingPillTabBar } from './components/SlidingPillTabBar';
import { TabletSidebar } from './components/TabletSidebar';
import { ensureClientErrorBuffer } from './utils/clientDiagnostics';
import { refreshErrataPatches } from './utils/errataPatches';
import {
  IconFocus,
  IconPlan,
  IconPractice,
  IconProfile,
  IconReview,
} from './components/TabIcons';
import { startFocusForPlanItem, useFocusTimerHost } from './hooks/useFocusTimer';
import { useViewport } from './hooks/useViewport';
import { PracticeHome, PracticeRoute, SiteAnnouncement } from './pages/PracticeHome';
import { useAppStore } from './store/useAppStore';
import {
  UpdateCheckResult,
  checkRemoteRelease,
  consumeNativeLaunchRoute,
  consumeNativeSharedText,
  getIgnoredUpdateVersion,
  getOfficialPortalOrigin,
  isRunningInCapacitor,
  registerBackHandler,
  setIgnoredUpdateVersion,
  triggerHaptic,
} from './utils/nativeBridge';
import { scrollPageToTop } from './utils/scroll';

// Lazy-load the launch experience, subpages & secondary tabs so first-screen JS stays ultra-light
const LaunchScreen = lazy(() =>
  import('./components/LaunchScreen').then((m) => ({ default: m.LaunchScreen }))
);
const PracticeRunner = lazy(() =>
  import('./components/PracticeRunner').then((m) => ({ default: m.PracticeRunner }))
);
const CheatsheetModal = lazy(() =>
  import('./components/CheatsheetModal').then((m) => ({ default: m.CheatsheetModal }))
);
const ScratchpadOverlay = lazy(() =>
  import('./components/ScratchpadOverlay').then((m) => ({ default: m.ScratchpadOverlay }))
);
const GlobalSearchModal = lazy(() =>
  import('./components/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal }))
);
const FirstAidModal = lazy(() =>
  import('./components/FirstAidModal').then((m) => ({ default: m.FirstAidModal }))
);
const UpdateModal = lazy(() =>
  import('./components/UpdateModal').then((m) => ({ default: m.UpdateModal }))
);
const ShortcutHelpModal = lazy(() =>
  import('./components/ShortcutHelpModal').then((m) => ({ default: m.ShortcutHelpModal }))
);
const OnboardingWizardModal = lazy(() =>
  import('./components/OnboardingWizardModal').then((m) => ({ default: m.OnboardingWizardModal }))
);
const BasicCalcPage = lazy(() =>
  import('./pages/BasicCalcPage').then((m) => ({ default: m.BasicCalcPage }))
);
const DataAnalysisPage = lazy(() =>
  import('./pages/DataAnalysisPage').then((m) => ({ default: m.DataAnalysisPage }))
);
const OneTableCalcPage = lazy(() =>
  import('./pages/OneTableCalcPage').then((m) => ({ default: m.OneTableCalcPage }))
);
const NumberSeriesPage = lazy(() =>
  import('./pages/NumberSeriesPage').then((m) => ({ default: m.NumberSeriesPage }))
);
const FocusPage = lazy(() =>
  import('./pages/FocusPage').then((m) => ({ default: m.FocusPage }))
);
const IdiomStudyPage = lazy(() =>
  import('./pages/IdiomStudyPage').then((m) => ({ default: m.IdiomStudyPage }))
);
const TheoryPage = lazy(() =>
  import('./pages/TheoryPage').then((m) => ({ default: m.TheoryPage }))
);
const ShenlunPage = lazy(() =>
  import('./pages/ShenlunPage').then((m) => ({ default: m.ShenlunPage }))
);
const CognitivePage = lazy(() =>
  import('./pages/CognitivePage').then((m) => ({ default: m.CognitivePage }))
);
const JudgmentPage = lazy(() =>
  import('./pages/JudgmentPage').then((m) => ({ default: m.JudgmentPage }))
);
const CommonSensePage = lazy(() =>
  import('./pages/CommonSensePage').then((m) => ({ default: m.CommonSensePage }))
);
const QuantTemplatesPage = lazy(() =>
  import('./pages/QuantTemplatesPage').then((m) => ({ default: m.QuantTemplatesPage }))
);
const MicroMockPage = lazy(() =>
  import('./pages/MicroMockPage').then((m) => ({ default: m.MicroMockPage }))
);
const GenesisLabPage = lazy(() =>
  import('./pages/GenesisLabPage').then((m) => ({ default: m.GenesisLabPage }))
);
const CognitiveRadarPage = lazy(() =>
  import('./pages/CognitiveRadarPage').then((m) => ({ default: m.CognitiveRadarPage }))
);
const ReviewPage = lazy(() =>
  import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage }))
);
const PlanPage = lazy(() =>
  import('./pages/PlanPage').then((m) => ({ default: m.PlanPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

const PageFallback: React.FC = () => (
  <div className="app-shell app-shell--no-tab" style={{ justifyContent: 'center', alignItems: 'center', minHeight: '45vh' }}>
    <div style={{ fontSize: 13.5, color: 'var(--text-muted)', fontWeight: 600 }}>加载中…</div>
  </div>
);

type MainTab = 'practice' | 'focus' | 'plan' | 'review' | 'profile';

const SIDEBAR_STORAGE_KEY = 'xiaoan_tablet_sidebar_collapsed_v2';

function loadInitialSidebarCollapsed(): boolean {
  try {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === '1') return true;
    if (saved === '0') return false;
  } catch {
    // ignore storage errors
  }
  // Always default OPEN (expanded) on Tablet per user preference!
  return false;
}

function resolveSubjectTheme(activeTab: string, view: PracticeRoute['view']): string | null {
  if (activeTab === 'focus') return 'focus';
  if (activeTab === 'review') return 'review';
  if (activeTab !== 'practice') return null;
  switch (view) {
    case 'basic_calc':
    case 'number_series':
    case 'warmup':
    case 'cognitive':
      return 'calc';
    case 'data_analysis':
    case 'one_table':
      return 'data';
    case 'quant_templates':
      return 'quant';
    case 'idioms':
      return 'verbal';
    case 'judgment':
      return 'judgment';
    case 'common_sense':
      return 'common_sense';
    case 'theory':
      return 'theory';
    case 'shenlun':
      return 'shenlun';
    case 'genesis_lab':
    case 'micro_mock':
      return 'lab';
    case 'cognitive_radar':
      return 'radar';
    default:
      return null;
  }
}

function describeRouteActivity(route: PracticeRoute): Omit<LastActivityHint, 'timestamp'> | null {
  switch (route.view) {
    case 'basic_calc':
      return { view: 'basic_calc', label: '基础速算', subType: route.initialType };
    case 'data_analysis':
      return { view: 'data_analysis', label: '资料分析专项', subType: route.initialType };
    case 'one_table':
      return { view: 'one_table', label: '一表通算' };
    case 'idioms':
      return { view: 'idioms', label: '高频成语' };
    case 'theory':
      return { view: 'theory', label: '政治理论精选', subType: route.initialCardId };
    case 'shenlun':
      return { view: 'shenlun', label: '申论提分宝库' };
    case 'number_series':
      return { view: 'number_series', label: '数字推理' };
    case 'judgment':
      return { view: 'judgment', label: '判断推理' };
    case 'common_sense':
      return { view: 'common_sense', label: '常识判断' };
    case 'quant_templates':
      return { view: 'quant_templates', label: '数量 8 大母题' };
    case 'micro_mock':
      return { view: 'micro_mock', label: '25 题微模考' };
    case 'genesis_lab':
      return { view: 'genesis_lab', label: '硬核小题实验室' };
    case 'cognitive_radar':
      return { view: 'cognitive_radar', label: 'FSRS 抢救与雷达' };
    default:
      return null;
  }
}

const FocusTimerDaemon: React.FC<{
  soundEnabled: boolean;
  onSaveSession: (session: FocusSession) => void;
  onCompletePlan: (planId: string) => void;
}> = React.memo(({ soundEnabled, onSaveSession, onCompletePlan }) => {
  useFocusTimerHost(soundEnabled, onSaveSession, onCompletePlan);
  return null;
});

export const App: React.FC = () => {
  const store = useAppStore();
  const [launching, setLaunching] = useState(true);
  const finishLaunch = useCallback(() => setLaunching(false), []);
  const handleCompleteLinkedPlan = useCallback(
    (planId: string) => {
      store.completePlanTodoById(planId);
    },
    [store.completePlanTodoById]
  );

  const [activeTab, setActiveTab] = useState<MainTab>('practice');
  const [reviewInitialSection, setReviewInitialSection] = useState<'overview' | 'mistakes' | 'history'>('overview');
  const [reviewInitialMistake, setReviewInitialMistake] = useState<{ id: string; query?: string } | null>(null);
  const [practiceRoute, setPracticeRoute] = useState<PracticeRoute>({ view: 'home' });
  const [warmupQuestions, setWarmupQuestions] = useState<PracticeQuestion[]>([]);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [firstAidOpen, setFirstAidOpen] = useState(false);
  const [scratchSplitActive, setScratchSplitActive] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadInitialSidebarCollapsed);
  const [shortcutHelpOpen, setShortcutHelpOpen] = useState(false);
  const [sharedText, setSharedText] = useState<string | null>(null);
  const [parsedShare, setParsedShare] = useState<ParsedSharedCard | null>(null);
  const [shareClassification, setShareClassification] = useState<SharedImportClassification | null>(null);
  const viewport = useViewport();
  const [exitToast, setExitToast] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [siteAnnouncement, setSiteAnnouncement] = useState<SiteAnnouncement | null>(null);
  const [swWaitingWorker, setSwWaitingWorker] = useState<ServiceWorker | null>(null);
  const lastBackAtRef = useRef<number>(0);

  const resolvedServerBaseUrl =
    store.payload.preferences.serverUrl.trim().replace(/\/+$/, '') ||
    (isRunningInCapacitor()
      ? getOfficialPortalOrigin()
      : typeof window !== 'undefined'
        ? window.location.origin
        : '');

  const { localTodayFocusMinutes, localTodayQuestions } = useMemo(() => {
    const nowDate = new Date();
    const todayStartMs = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate()
    ).getTime();
    const mins = Math.round(
      store.payload.focusSessions
        .filter((s) => s.timestamp >= todayStartMs && s.actualSeconds > 0)
        .reduce((acc, s) => acc + s.actualSeconds, 0) / 60
    );
    const qs = store.payload.records
      .filter((r) => r.timestamp >= todayStartMs && r.totalCount > 0)
      .reduce((acc, r) => acc + r.totalCount, 0);
    return { localTodayFocusMinutes: mins, localTodayQuestions: qs };
  }, [store.payload.focusSessions, store.payload.records]);

  const urgentRescueCount = useMemo(() => {
    const now = Date.now();
    const countedIds = new Set<string>();
    let total = 0;
    for (const m of store.payload.mistakes) {
      if (m.mastered) continue;
      const cardId = `mistake:${m.id}`;
      const dueAt = store.payload.fsrsStates?.[cardId]?.dueAt ?? m.nextReviewAt ?? m.timestamp;
      if (dueAt <= now) {
        countedIds.add(cardId);
        total += 1;
      }
    }
    for (const [id, st] of Object.entries(store.payload.idiomProgress ?? {})) {
      if (st.slashed) continue;
      const cardId = `idiom:${id}`;
      const dueAt = store.payload.fsrsStates?.[cardId]?.dueAt ?? st.nextReviewAt;
      if (dueAt <= now) {
        countedIds.add(cardId);
        total += 1;
      }
    }
    for (const [cardId, fs] of Object.entries(store.payload.fsrsStates ?? {})) {
      if (countedIds.has(cardId)) continue;
      if (fs.dueAt <= now) total += 1;
    }
    return total;
  }, [store.payload.mistakes, store.payload.idiomProgress, store.payload.fsrsStates]);

  useEffect(() => {
    const onSwReady = (e: Event) => {
      const worker = (e as CustomEvent<{ worker?: ServiceWorker }>).detail?.worker ?? null;
      if (worker) setSwWaitingWorker(worker);
    };
    window.addEventListener('xiaoan:sw-update-ready', onSwReady);
    return () => window.removeEventListener('xiaoan:sw-update-ready', onSwReady);
  }, []);

  useEffect(() => {
    const prefs = store.payload.auxiliaryState?.drillPrefs;
    const density = prefs?.readingDensity ?? 'comfort';
    document.documentElement.dataset.density = density;
    if (prefs?.oledBlack) {
      document.documentElement.dataset.oled = '1';
    } else {
      delete document.documentElement.dataset.oled;
    }
    if (prefs?.oneHandMode) {
      document.documentElement.dataset.onehand = '1';
    } else {
      delete document.documentElement.dataset.onehand;
    }
    if (prefs?.warmPaper) {
      document.documentElement.dataset.paper = '1';
    } else {
      delete document.documentElement.dataset.paper;
    }
  }, [
    store.payload.auxiliaryState?.drillPrefs?.readingDensity,
    store.payload.auxiliaryState?.drillPrefs?.oledBlack,
    store.payload.auxiliaryState?.drillPrefs?.oneHandMode,
    store.payload.auxiliaryState?.drillPrefs?.warmPaper,
  ]);

  useEffect(() => {
    if (!sharedText) {
      setParsedShare(null);
      setShareClassification(null);
      return;
    }
    let cancelled = false;
    void Promise.all([
      import('@xingce/core/v100UnifiedEngine'),
      import('@xingce/core/v070MemoryOs'),
      import('@xingce/core/idioms'),
    ]).then(([unifiedMod, memMod, idiomsMod]) => {
      if (cancelled) return;
      const card = unifiedMod.parseSharedTextToCard(sharedText, idiomsMod.getAllIdioms?.() ?? []);
      setParsedShare(card);
      setShareClassification(memMod.classifySharedImportText(sharedText));
    });
    return () => {
      cancelled = true;
    };
  }, [sharedText]);

  useEffect(() => {
    if (!resolvedServerBaseUrl) return;
    let cancelled = false;
    fetch(`${resolvedServerBaseUrl}/api/announcement`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; announcement?: SiteAnnouncement } | null) => {
        if (cancelled || !data?.ok || !data.announcement?.enabled) {
          if (!cancelled) setSiteAnnouncement(null);
          return;
        }
        const dismissedAt = (() => {
          try {
            return localStorage.getItem('xiaoan_dismissed_notice_at');
          } catch {
            return null;
          }
        })();
        if (dismissedAt && dismissedAt === String(data.announcement.updatedAt || '')) {
          setSiteAnnouncement(null);
          return;
        }
        setSiteAnnouncement(data.announcement);
      })
      .catch(() => {
        // Offline graceful fallback
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedServerBaseUrl]);

  const dismissSiteAnnouncement = useCallback(() => {
    setSiteAnnouncement((cur) => {
      if (cur?.updatedAt) {
        try {
          localStorage.setItem('xiaoan_dismissed_notice_at', String(cur.updatedAt));
        } catch {
          // ignore
        }
      }
      return null;
    });
  }, []);

  const runUpdateCheck = async (manual = false) => {
    setCheckingUpdate(true);
    try {
      const res = await checkRemoteRelease();
      setUpdateResult(res);
      if (res.status === 'update' && res.release) {
        const ignored = getIgnoredUpdateVersion();
        if (manual || res.release.forceUpdate || ignored !== res.release.version) {
          setUpdateModalOpen(true);
        }
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  // Global keyboard shortcuts: Ctrl/Cmd+K search, ? shortcut help, Alt+1..5 tabs, Alt+S scratchpad
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape' && shortcutHelpOpen) {
        e.preventDefault();
        setShortcutHelpOpen(false);
        return;
      }
      if (isEditing) return;

      if (e.key === '?') {
        e.preventDefault();
        setShortcutHelpOpen((v) => !v);
        return;
      }
      if (e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === 's') {
          e.preventDefault();
          setScratchpadOpen((v) => !v);
          return;
        }
        const tabMap: Record<string, MainTab> = {
          '1': 'practice',
          '2': 'focus',
          '3': 'plan',
          '4': 'review',
          '5': 'profile',
        };
        if (tabMap[lower]) {
          e.preventDefault();
          setActiveTab(tabMap[lower]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcutHelpOpen]);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-wide-tablet',
      viewport.isWideTablet ? 'true' : 'false'
    );
  }, [viewport.isWideTablet]);

  useEffect(() => {
    const applyLaunchRoute = (routeRaw: string | null) => {
      const route = String(routeRaw || '').trim();
      if (!route) return;
      if (route === 'radar') {
        setActiveTab('practice');
        setPracticeRoute({ view: 'cognitive_radar' });
      } else if (route === 'verbal') {
        setActiveTab('practice');
        setPracticeRoute({ view: 'idioms', initialMode: 'context' });
      } else if (route === 'focus') {
        setActiveTab('focus');
      } else if (route === 'mistakes') {
        setReviewInitialSection('mistakes');
        setActiveTab('review');
      }
    };

    const initialShared = consumeNativeSharedText();
    if (initialShared) {
      setSharedText(initialShared);
    }
    applyLaunchRoute(consumeNativeLaunchRoute());
    window.__xiaoanSharedText = (incoming: string) => {
      if (incoming && incoming.trim()) {
        setSharedText(incoming.trim());
      }
    };
    window.__xiaoanLaunchRoute = (incoming: string) => {
      applyLaunchRoute(incoming);
    };
    return () => {
      if (window.__xiaoanSharedText) {
        delete window.__xiaoanSharedText;
      }
      if (window.__xiaoanLaunchRoute) {
        delete window.__xiaoanLaunchRoute;
      }
    };
  }, []);

  // Allow deep subviews (MicroDrillRunner / ReadingFragmentRunner / IdiomContextRunner) to open global scratchpad
  useEffect(() => {
    const onOpenScratch = () => setScratchpadOpen(true);
    window.addEventListener('xiaoan:open-scratchpad', onOpenScratch);
    return () => window.removeEventListener('xiaoan:open-scratchpad', onOpenScratch);
  }, []);

  // Squeeze-split layout body class when tablet split scratchpad is active
  useEffect(() => {
    const active = scratchpadOpen && scratchSplitActive;
    document.body.classList.toggle('scratch-split-active', active);
    return () => {
      document.body.classList.remove('scratch-split-active');
    };
  }, [scratchpadOpen, scratchSplitActive]);

  // Automatically check server release API on every app launch (non-blocking)
  useEffect(() => {
    ensureClientErrorBuffer();
    const timer = window.setTimeout(() => {
      void runUpdateCheck(false);
      void refreshErrataPatches();
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-sidebar-collapsed',
      sidebarCollapsed ? 'true' : 'false'
    );
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [sidebarCollapsed]);

  // Always snap cleanly to top and apply per-subject accent signature when switching views
  useEffect(() => {
    const subjectTheme = resolveSubjectTheme(activeTab, practiceRoute.view);
    if (subjectTheme) {
      document.documentElement.setAttribute('data-subject', subjectTheme);
    } else {
      document.documentElement.removeAttribute('data-subject');
    }
    scrollPageToTop(false);
  }, [activeTab, practiceRoute.view]);

  const backStateRef = useRef({
    shortcutHelpOpen,
    updateModalOpen,
    updateResult,
    searchOpen,
    firstAidOpen,
    scratchpadOpen,
    cheatsheetOpen,
    sharedText,
    activeTab,
    practiceRouteView: practiceRoute.view,
  });
  backStateRef.current = {
    shortcutHelpOpen,
    updateModalOpen,
    updateResult,
    searchOpen,
    firstAidOpen,
    scratchpadOpen,
    cheatsheetOpen,
    sharedText,
    activeTab,
    practiceRouteView: practiceRoute.view,
  };

  // Root Android hardware back-button handler: registered ONCE so LIFO order never drifts above child views
  useEffect(() => {
    return registerBackHandler(() => {
      const st = backStateRef.current;
      if (st.shortcutHelpOpen) {
        setShortcutHelpOpen(false);
        return true;
      }
      if (st.updateModalOpen) {
        if (!st.updateResult?.release?.forceUpdate) {
          setUpdateModalOpen(false);
        }
        return true;
      }
      if (st.sharedText) {
        setSharedText(null);
        return true;
      }
      if (st.searchOpen) {
        setSearchOpen(false);
        return true;
      }
      if (st.firstAidOpen) {
        setFirstAidOpen(false);
        return true;
      }
      if (st.scratchpadOpen) {
        setScratchpadOpen(false);
        return true;
      }
      if (st.cheatsheetOpen) {
        setCheatsheetOpen(false);
        return true;
      }
      if (st.activeTab === 'practice' && st.practiceRouteView !== 'home') {
        setPracticeRoute({ view: 'home' });
        return true;
      }
      if (st.activeTab !== 'practice') {
        setActiveTab('practice');
        return true;
      }
      const now = Date.now();
      if (now - lastBackAtRef.current < 2000) {
        return false; // allow Android native activity to finish cleanly
      }
      lastBackAtRef.current = now;
      setExitToast(true);
      window.setTimeout(() => setExitToast(false), 1800);
      return true;
    });
  }, []);

  const handleNavigate = (route: PracticeRoute) => {
    triggerHaptic('light');
    if (route.view === 'warmup') {
      setWarmupQuestions(generateDailyWarmupBatch());
    }
    const hint = describeRouteActivity(route);
    if (hint) store.recordLastActivity(hint);
    setPracticeRoute(route);
  };

  const handleCompleteSession = (
    record: Parameters<typeof store.addPracticeRecord>[0],
    mistakes: Parameters<typeof store.addMistakes>[0]
  ) => {
    store.addPracticeRecord(record);
    store.addMistakes(mistakes);
  };

  // 答错当场落库：PracticeRunner 的 toast 此刻已承诺「已记入错题本」，
  // 落库必须跟上，否则用户中途退出这一轮错题就丢了（此前要等整轮结束才落库）。
  const handleMistake = (mistake: Parameters<typeof store.addMistakes>[0][number]) => {
    store.addMistakes([mistake]);
  };

  const inPracticeSubpage = activeTab === 'practice' && practiceRoute.view !== 'home';

  const navTabs = [
    { id: 'practice' as const, label: '学习', renderIcon: (a: boolean) => <IconPractice active={a} size={23} /> },
    { id: 'focus' as const, label: '专注', renderIcon: (a: boolean) => <IconFocus active={a} size={23} /> },
    { id: 'plan' as const, label: '计划', renderIcon: (a: boolean) => <IconPlan active={a} size={23} /> },
    { id: 'review' as const, label: '复盘', renderIcon: (a: boolean) => <IconReview active={a} size={23} /> },
    { id: 'profile' as const, label: '我的', renderIcon: (a: boolean) => <IconProfile active={a} size={23} /> },
  ];

  const handleSelectTab = (tab: MainTab) => {
    triggerHaptic('light');
    if (tab === activeTab && (tab !== 'practice' || practiceRoute.view === 'home')) {
      scrollPageToTop(true);
      return;
    }
    if (tab === 'review') setReviewInitialSection('overview');
    setActiveTab(tab);
    if (tab === 'practice') setPracticeRoute({ view: 'home' });
    scrollPageToTop(false);
  };

  const jumpToFocusTab = () => {
    triggerHaptic('light');
    setActiveTab('focus');
    scrollPageToTop(false);
  };

  const handleStartPlanFocus = (todo: PlanTodoItem) => {
    triggerHaptic('light');
    startFocusForPlanItem({ id: todo.id, title: todo.title, mins: todo.mins });
    setActiveTab('focus');
    scrollPageToTop(false);
  };

  return (
    <PracticeDraftScope.Provider key={`${store.authUser?.id ?? 'local'}:${store.payload.resetAt ?? 0}`} value={`${store.authUser?.id ?? 'local'}:${store.payload.resetAt ?? 0}`}>
      <FocusTimerDaemon
        soundEnabled={store.payload.preferences.soundEnabled}
        onSaveSession={store.addFocusSession}
        onCompletePlan={handleCompleteLinkedPlan}
      />
      {launching ? (
        <Suspense fallback={<div className="launch-screen" />}>
          <LaunchScreen onFinish={finishLaunch} />
        </Suspense>
      ) : null}
      {!inPracticeSubpage && (
        <TabletSidebar<MainTab>
          tabs={navTabs}
          activeTab={activeTab}
          theme={store.resolvedTheme}
          collapsed={sidebarCollapsed}
          profile={store.payload.profile}
          isSignedIn={Boolean(store.authUser)}
          onJumpFocus={jumpToFocusTab}
          onJumpProfile={() => handleSelectTab('profile')}
          onToggleCollapse={() => {
            triggerHaptic('light');
            setSidebarCollapsed((v) => !v);
          }}
          onChange={handleSelectTab}
          onOpenScratchpad={() => setScratchpadOpen(true)}
          onOpenCheatsheet={() => setCheatsheetOpen(true)}
          onToggleTheme={() => {
            triggerHaptic('light');
            store.updatePreferences({
              theme: store.resolvedTheme === 'dark' ? 'light' : 'dark',
            });
          }}
          onOpenShortcuts={() => setShortcutHelpOpen(true)}
        />
      )}
      <AppErrorBoundary
        scopeLabel="当前页面"
        onResetToHome={() => {
          setPracticeRoute({ view: 'home' });
          setActiveTab('practice');
        }}
      >
      <div style={{ width: 'min(96vw, 480px)', margin: '8px auto 0' }}>
        <OfflineStatusBar />
        {activeTab === 'practice' && practiceRoute.view === 'home' ? <InstallGuideBanner /> : null}
      </div>
      {activeTab === 'practice' && (
        <Suspense fallback={<PageFallback />}>
          {practiceRoute.view === 'home' && (
            <PracticeHome
              theme={store.resolvedTheme}
              targetExamName={store.payload.preferences.targetExamName}
              targetExamDate={store.payload.preferences.targetExamDate}
              lastActivity={store.payload.preferences.lastActivity}
              urgentRescueCount={urgentRescueCount}
              announcement={siteAnnouncement}
              onDismissAnnouncement={dismissSiteAnnouncement}
              onUpdateExamTarget={(targetExamName, targetExamDate) =>
                store.updatePreferences({ targetExamName, targetExamDate })
              }
              onToggleTheme={() => {
                triggerHaptic('light');
                store.updatePreferences({
                  theme: store.resolvedTheme === 'dark' ? 'light' : 'dark',
                });
              }}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenSearch={() => setSearchOpen(true)}
              onJumpFocus={jumpToFocusTab}
              onNavigate={handleNavigate}
            />
          )}
          {practiceRoute.view === 'idioms' && (
            <IdiomStudyPage
              progress={store.payload.idiomProgress ?? {}}
              customIdioms={store.payload.customIdioms ?? []}
              xp={store.payload.idiomXp ?? 0}
              bestStreak={store.payload.idiomBestStreak ?? 0}
              soundEnabled={store.payload.preferences.soundEnabled}
              initialMode={practiceRoute.initialMode}
              initialRoundSize={practiceRoute.initialRoundSize}
              initialScope={practiceRoute.initialScope}
              initialWordId={practiceRoute.initialWordId}
              initialConfusableQuery={practiceRoute.initialConfusableQuery}
              initialContextWords={practiceRoute.initialContextWords}
              onToggleSound={() =>
                store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
              }
              onRecordOutcome={store.recordIdiomOutcome}
              onAddCustomIdiom={store.addCustomIdiom}
              onDeleteCustomIdiom={store.deleteCustomIdiom}
              onReviveIdiom={store.reviveIdiom}
              onSavePracticeRecord={store.addPracticeRecord}
              onAddMistakes={store.addMistakes}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              drillPrefs={store.payload.auxiliaryState?.drillPrefs}
              seenIds={store.payload.auxiliaryState?.microSeenIds}
              onMarkSeen={store.recordMicroSeenIds}
              onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
                store.updateAuxiliaryState((prev) => ({
                  ...prev,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch },
                }))
              }
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'theory' && (
            <TheoryPage
              progress={store.payload.theoryProgress ?? {}}
              lectureProgress={store.payload.lectureProgress ?? {}}
              auxiliaryState={store.payload.auxiliaryState}
              soundEnabled={store.payload.preferences.soundEnabled}
              initialCardId={practiceRoute.initialCardId}
              initialSection={practiceRoute.initialSection}
              initialLectureTopicId={practiceRoute.initialLectureTopicId}
              onMarkRead={store.markTheoryRead}
              onToggleSaved={store.toggleTheorySaved}
              onUpdateAuxiliaryState={store.updateAuxiliaryState}
              onUpdateLectureProgress={store.updateLectureProgress}
              onSavePracticeRecord={store.addPracticeRecord}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'shenlun' && (
            <ShenlunPage
              initialTab={practiceRoute.initialTab}
              initialPaper={practiceRoute.initialPaper}
              initialWorkshopId={practiceRoute.initialWorkshopId}
              initialMode={practiceRoute.initialMode}
              savedIds={store.payload.shenlunSavedIds ?? []}
              masteredIds={store.payload.shenlunMasteredIds ?? []}
              auxiliaryState={store.payload.auxiliaryState}
              soundEnabled={store.payload.preferences.soundEnabled}
              onToggleSaved={store.toggleShenlunSaved}
              onToggleMastered={store.toggleShenlunMastered}
              onToggleSound={() =>
                store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
              }
              onUpdateAuxiliaryState={store.updateAuxiliaryState}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onAddCustomIdiom={store.addCustomIdiom}
              onSavePracticeRecord={store.addPracticeRecord}
              onMistake={handleMistake}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'warmup' && warmupQuestions.length > 0 && (
            <PracticeRunner
              title="每日 5 分钟综合热身"
              questions={warmupQuestions}
              preferences={store.payload.preferences}
              previousRecords={store.payload.records}
              showPaceBenchmark
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onRestart={() => setWarmupQuestions(generateDailyWarmupBatch())}
              onComplete={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onExit={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'basic_calc' && (
            <BasicCalcPage
              preferences={store.payload.preferences}
              records={store.payload.records}
              initialType={practiceRoute.initialType}
              initialCount={practiceRoute.initialCount}
              autoStart={practiceRoute.autoStart}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'data_analysis' && (
            <DataAnalysisPage
              preferences={store.payload.preferences}
              records={store.payload.records}
              drillPrefs={store.payload.auxiliaryState?.drillPrefs}
              seenIds={store.payload.auxiliaryState?.microSeenIds}
              initialType={practiceRoute.initialType}
              initialCount={practiceRoute.initialCount}
              initialMode={practiceRoute.initialMode}
              autoStart={practiceRoute.autoStart}
              onUpdatePrefs={store.updatePreferences}
              onMarkSeen={store.recordMicroSeenIds}
              onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
                store.updateAuxiliaryState((prev) => ({
                  ...prev,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch },
                }))
              }
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onOpenOneTable={() => setPracticeRoute({ view: 'one_table' })}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'one_table' && (
            <OneTableCalcPage
              preferences={store.payload.preferences}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'cognitive' && (
            <CognitivePage
              initialGameId={practiceRoute.initialGameId}
              recentScores={store.payload.cognitiveScores}
              soundEnabled={store.payload.preferences.soundEnabled}
              onToggleSound={() =>
                store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
              }
              onSaveScore={store.addCognitiveScore}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'number_series' && (
            <NumberSeriesPage
              preferences={store.payload.preferences}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'judgment' && (
            <JudgmentPage
              preferences={store.payload.preferences}
              records={store.payload.records}
              initialMode={practiceRoute.initialMode}
              drillPrefs={store.payload.auxiliaryState?.drillPrefs}
              seenIds={store.payload.auxiliaryState?.microSeenIds}
              onMarkSeen={store.recordMicroSeenIds}
              onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
                store.updateAuxiliaryState((prev) => ({
                  ...prev,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch },
                }))
              }
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'common_sense' && (
            <CommonSensePage
              preferences={store.payload.preferences}
              records={store.payload.records}
              initialTopic={practiceRoute.initialTopic}
              initialDetailId={practiceRoute.initialDetailId}
              drillPrefs={store.payload.auxiliaryState?.drillPrefs}
              seenIds={store.payload.auxiliaryState?.microSeenIds}
              onMarkSeen={store.recordMicroSeenIds}
              onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
                store.updateAuxiliaryState((prev) => ({
                  ...prev,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch },
                }))
              }
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'quant_templates' && (
            <QuantTemplatesPage
              preferences={store.payload.preferences}
              records={store.payload.records}
              initialTopic={practiceRoute.initialTopic}
              drillPrefs={store.payload.auxiliaryState?.drillPrefs}
              seenIds={store.payload.auxiliaryState?.microSeenIds}
              onMarkSeen={store.recordMicroSeenIds}
              onUpdateDrillPrefs={(patch: AuxiliaryDrillPrefs) =>
                store.updateAuxiliaryState((prev) => ({
                  ...prev,
                  drillPrefs: { ...(prev.drillPrefs ?? {}), ...patch },
                }))
              }
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'micro_mock' && (
            <MicroMockPage
              preferences={store.payload.preferences}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onAddMockExam={store.addMockExam}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'genesis_lab' && (
            <GenesisLabPage
              initialTab={practiceRoute.initialTab}
              customClozeNotes={store.payload.customClozeNotes ?? []}
              customMemoryCards={store.payload.auxiliaryState?.customMemoryCards ?? []}
              mistakes={store.payload.mistakes}
              fsrsStates={store.payload.fsrsStates}
              desiredRetention={store.payload.preferences.fsrsDesiredRetention}
              reflexSprintBest={store.payload.auxiliaryState?.reflexSprintBest}
              examName={store.payload.preferences.targetExamName}
              targetExamDate={store.payload.preferences.targetExamDate}
              onSaveClozeNote={store.saveCustomClozeNote}
              onDeleteClozeNote={store.deleteCustomClozeNote}
              onAddMemoryCard={store.addCustomMemoryCard}
              onUpdateMemoryCard={store.updateCustomMemoryCard}
              onAddMemoryCardsBulk={store.addCustomMemoryCardsBulk}
              onDeleteMemoryCard={store.deleteCustomMemoryCard}
              onReplaceMemoryCards={store.replaceCustomMemoryCards}
              onUpdateAuxiliaryState={store.updateAuxiliaryState}
              onRateFsrsExact={store.rateFsrsExact}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'cognitive_radar' && (
            <CognitiveRadarPage
              payload={store.payload}
              autoOpenSprint={practiceRoute.autoOpenSprint}
              autoOpenRadio={practiceRoute.autoOpenRadio}
              onPullTomorrowFsrs={store.pullTomorrowFsrsCards}
              onSaveFsrsState={store.saveFsrsState}
              onRecordFsrs={store.recordUnifiedFsrsOutcome}
              onRateFsrsExact={store.rateFsrsExact}
              onSaveMemoryCard={store.addCustomMemoryCard}
              onUpdateAuxiliaryState={store.updateAuxiliaryState}
              onUpdatePrefs={store.updatePreferences}
              onOpenMistakes={(filterHint) => {
                setReviewInitialSection('mistakes');
                if (filterHint) {
                  setReviewInitialMistake({ id: '__filter__', query: filterHint });
                }
                setActiveTab('review');
                scrollPageToTop(false);
              }}
              onJumpPracticeRoute={(route) => handleNavigate(route)}
              onOpenFirstAid={() => setFirstAidOpen(true)}
              onCompleteSession={handleCompleteSession}
              onMistake={handleMistake}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
        </Suspense>
      )}

      {activeTab === 'focus' && (
        <Suspense fallback={<PageFallback />}>
          <FocusPage
            sessions={store.payload.focusSessions}
            soundEnabled={store.payload.preferences.soundEnabled}
            onToggleSound={() =>
              store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
            }
            authToken={store.authToken}
            currentUserId={store.authUser?.id}
            serverBaseUrl={resolvedServerBaseUrl}
            localTodayFocusMinutes={localTodayFocusMinutes}
            localTodayQuestions={localTodayQuestions}
            onJumpProfile={() => handleSelectTab('profile')}
          />
        </Suspense>
      )}

      {activeTab === 'plan' && (
        <Suspense fallback={<PageFallback />}>
          <PlanPage
            todos={store.payload.planTodos ?? []}
            soundEnabled={store.payload.preferences.soundEnabled}
            targetExamDate={store.payload.preferences.targetExamDate}
            dailyMinutesBudget={store.payload.preferences.dailyMinutesBudget}
            onUpsertTodo={store.upsertPlanTodo}
            onToggleTodo={store.togglePlanTodo}
            onDeleteTodo={store.deletePlanTodo}
            onJumpLinkedRoute={(routeId) => {
              setActiveTab('practice');
              setPracticeRoute({ view: routeId as PracticeRoute['view'] } as PracticeRoute);
            }}
            onStartFocusForPlan={handleStartPlanFocus}
          />
        </Suspense>
      )}

      {activeTab === 'review' && (
        <Suspense fallback={<PageFallback />}>
          <ReviewPage
            payload={store.payload}
            preferences={store.payload.preferences}
            initialSection={reviewInitialSection}
            initialMistakeId={reviewInitialMistake?.id ?? null}
            initialMistakeQuery={reviewInitialMistake?.query}
            onClearInitialMistake={() => setReviewInitialMistake(null)}
            onUpdatePrefs={store.updatePreferences}
            onToggleMastered={store.toggleMistakeMastered}
            onSetMistakeCauseTag={store.setMistakeCauseTag}
            onUpdateMistakeMnemonic={store.updateMistakeMnemonic}
            onReplaceMistakeItem={store.replaceMistakeItem}
            onDismissAutoDraft={store.dismissAutoMistakeCard}
            onRecordMistakeRetryOutcome={store.recordMistakeRetryOutcome}
            storageWarning={store.storageWarning}
            onDeleteMistake={store.deleteMistake}
            onClearMastered={store.clearMasteredMistakes}
            onCompactMastered={store.compactMasteredMistakes}
            onAddMockExam={store.addMockExam}
            onDeleteMockExam={store.deleteMockExam}
            onOpenScratchpad={() => setScratchpadOpen(true)}
            onOpenCheatsheet={() => setCheatsheetOpen(true)}
            onCompleteSession={handleCompleteSession}
            onMistake={handleMistake}
            onRecordFsrs={store.recordUnifiedFsrsOutcome}
            onRateFsrsExact={store.rateFsrsExact}
            onSaveMemoryCard={store.addCustomMemoryCard}
            auxiliaryState={store.payload.auxiliaryState}
            onUpdateAuxiliaryState={store.updateAuxiliaryState}
            onJumpPracticeRoute={(route) => {
              setActiveTab('practice');
              handleNavigate(route);
            }}
            onOpenCognitiveRadar={() => {
              setActiveTab('practice');
              setPracticeRoute({ view: 'cognitive_radar' });
            }}
          />
        </Suspense>
      )}

      {activeTab === 'profile' && (
        <Suspense fallback={<PageFallback />}>
          <ProfilePage
            payload={store.payload}
            auxiliaryState={store.payload.auxiliaryState}
            onUpdateAuxiliaryState={store.updateAuxiliaryState}
            authUser={store.authUser}
            lastSyncedAt={store.lastSyncedAt}
            syncStatus={store.syncStatus}
            syncMessage={store.syncMessage}
            lastSyncMergeSummary={store.lastSyncMergeSummary}
            storageWarning={store.storageWarning}
            onUpdatePrefs={store.updatePreferences}
            onUpdateProfile={store.updateProfile}
            onRegisterAccount={store.registerAccount}
            onLoginAccount={store.loginAccount}
            onLogoutAccount={store.logoutAccount}
            onDeleteAccount={store.deleteAccount}
            onChangeAccountPassword={store.changeAccountPassword}
            onResetAccountPassword={store.resetAccountPassword}
            onSyncAccountNow={() => store.syncAccountNow(false)}
            onListCloudSnapshots={store.listCloudSnapshots}
            onCreateCloudSnapshot={store.createCloudSnapshot}
            onRestoreCloudSnapshot={store.restoreCloudSnapshot}
            onUpdateCloudSnapshotNote={store.updateCloudSnapshotNote}
            onFetchCloudSyncStats={store.fetchCloudSyncStats}
            onOpenCheatsheet={() => setCheatsheetOpen(true)}
            onImportJson={store.importPayloadJson}
            onClearRecords={store.clearLocalRecords}
            onMarkBackupExported={store.markBackupExported}
            updateResult={updateResult}
            checkingUpdate={checkingUpdate}
            onCheckUpdate={() => void runUpdateCheck(true)}
            onOpenUpdateModal={() => setUpdateModalOpen(true)}
          />
        </Suspense>
      )}
      </AppErrorBoundary>

      {!inPracticeSubpage && (
        <SlidingPillTabBar<MainTab>
          activeTab={activeTab}
          onChange={handleSelectTab}
          tabs={navTabs}
        />
      )}

      {scratchpadOpen ? (
        <Suspense fallback={null}>
          <ScratchpadOverlay
            open={scratchpadOpen}
            stylusMode={store.payload.preferences.stylusMode}
            onToggleStylus={() =>
              store.updatePreferences({ stylusMode: !store.payload.preferences.stylusMode })
            }
            onSplitChange={setScratchSplitActive}
            onClose={() => setScratchpadOpen(false)}
            theme={store.resolvedTheme}
          />
        </Suspense>
      ) : null}

      {cheatsheetOpen ? (
        <Suspense fallback={null}>
          <CheatsheetModal
            open={cheatsheetOpen}
            pinnedFormulaIds={store.payload.auxiliaryState?.cheatsheetPins}
            onTogglePinId={(id) =>
              store.updateAuxiliaryState((prev) => {
                const cur = prev.cheatsheetPins ?? [];
                const next = cur.includes(id) ? cur.filter((x) => x !== id) : [id, ...cur];
                return { ...prev, cheatsheetPins: next };
              })
            }
            onClose={() => setCheatsheetOpen(false)}
            onOpenFirstAid={() => {
              setCheatsheetOpen(false);
              setFirstAidOpen(true);
            }}
          />
        </Suspense>
      ) : null}

      {firstAidOpen ? (
        <Suspense fallback={null}>
          <FirstAidModal open={firstAidOpen} onClose={() => setFirstAidOpen(false)} />
        </Suspense>
      ) : null}

      {searchOpen ? (
        <Suspense fallback={null}>
          <GlobalSearchModal
            open={searchOpen}
            mistakes={store.payload.mistakes}
            customIdioms={store.payload.customIdioms ?? []}
            onClose={() => setSearchOpen(false)}
            onNavigatePractice={(route) => {
              setActiveTab('practice');
              handleNavigate(route);
            }}
            onToggleTheme={() =>
              store.updatePreferences({
                theme: store.resolvedTheme === 'dark' ? 'light' : 'dark',
              })
            }
            onOpenCheatsheet={() => setCheatsheetOpen(true)}
            onOpenFirstAid={() => setFirstAidOpen(true)}
            onOpenReflexSprint={() => {
              setActiveTab('practice');
              handleNavigate({ view: 'cognitive_radar', autoOpenSprint: true });
            }}
            onOpenRadio={() => {
              setActiveTab('practice');
              handleNavigate({ view: 'cognitive_radar', autoOpenRadio: true });
            }}
            onOpenPersonalCards={() => {
              setActiveTab('practice');
              handleNavigate({ view: 'genesis_lab', initialTab: 'cloze_import' });
            }}
            onOpenReviewCause={() => {
              setReviewInitialSection('mistakes');
              setActiveTab('review');
              scrollPageToTop(false);
            }}
            onJumpMistakes={(opts) => {
              setReviewInitialSection('mistakes');
              setReviewInitialMistake(opts?.mistakeId ? { id: opts.mistakeId, query: opts.query } : null);
              setActiveTab('review');
            }}
            onSaveMemoryCard={store.addCustomMemoryCard}
          />
        </Suspense>
      ) : null}

      {shortcutHelpOpen ? (
        <Suspense fallback={null}>
          <ShortcutHelpModal open={shortcutHelpOpen} onClose={() => setShortcutHelpOpen(false)} />
        </Suspense>
      ) : null}

      {sharedText ? (
        <div
          className="card anim-pop"
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(84px + var(--safe-bottom))',
            transform: 'translateX(-50%)',
            width: 'min(92vw, 440px)',
            zIndex: 90,
            padding: 14,
            borderRadius: 18,
            boxShadow: 'var(--shadow-elevated)',
            border: '1px solid var(--accent)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--accent)' }}>
              {shareClassification ? shareClassification.title : '收到系统分享 · 自动结构化摘录'}
            </span>
            {parsedShare?.matchedIdiomId ? (
              <span className="chip chip--active" style={{ fontSize: 10, padding: '2px 6px' }}>
                已匹配本地词典
              </span>
            ) : shareClassification ? (
              <span className="chip" style={{ fontSize: 10, padding: '2px 6px' }}>
                {shareClassification.kind === 'bulk_cards'
                  ? '批量记忆卡'
                  : shareClassification.kind === 'shenlun_quote'
                    ? '申论/时政金句'
                    : shareClassification.kind === 'idiom_lookup'
                      ? '短词速查'
                      : '单卡摘录'}
              </span>
            ) : null}
          </div>
          {parsedShare ? (
            <div style={{ padding: '8px 10px', borderRadius: 14, background: 'var(--surface-alt)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ fontSize: 13, color: 'var(--text)' }}>{parsedShare.word}</strong>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {parsedShare.explanation}
              </span>
            </div>
          ) : shareClassification && shareClassification.cards.length > 0 ? (
            <div style={{ padding: '8px 10px', borderRadius: 14, background: 'var(--surface-alt)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              <strong style={{ fontSize: 13, color: 'var(--text)' }}>{shareClassification.cards[0].front}</strong>
              <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                {shareClassification.cards.length > 1
                  ? `共识别 ${shareClassification.cards.length} 条记忆卡，可一键批量收进个人记忆卡库`
                  : shareClassification.cards[0].back.slice(0, 120)}
              </span>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5, maxHeight: 72, overflow: 'hidden' }}>
              {sharedText.length > 120 ? `${sharedText.slice(0, 120)}…` : sharedText}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {shareClassification && shareClassification.cards.length > 0 ? (
              <button
                type="button"
                className="chip chip--active"
                style={{ fontSize: 12, padding: '5px 10px' }}
                onClick={() => {
                  const now = Date.now();
                  if (shareClassification.cards.length >= 2) {
                    const built = shareClassification.cards.map((c, idx) => ({
                      id: uid(`mem_${idx}`),
                      front: c.front,
                      back: c.back,
                      tag: c.tag,
                      deck: c.deck,
                      createdAt: now + idx,
                      updatedAt: now + idx,
                    }));
                    store.addCustomMemoryCardsBulk(built);
                    built.forEach((c) => {
                      store.recordUnifiedFsrsOutcome(customMemoryCardFsrsKey(c.id), { correct: false, elapsedSec: 10 });
                    });
                  } else {
                    const first = shareClassification.cards[0];
                    const saved = store.addCustomMemoryCard({
                      front: parsedShare?.word || first.front,
                      back: parsedShare?.explanation || first.back,
                      tag: first.tag,
                      deck: first.deck,
                      source: '系统分享导入',
                    });
                    if (saved) {
                      store.recordUnifiedFsrsOutcome(customMemoryCardFsrsKey(saved.id), { correct: false, elapsedSec: 10 });
                    }
                  }
                  setSharedText(null);
                  setActiveTab('practice');
                  handleNavigate({ view: 'genesis_lab' });
                }}
              >
                {shareClassification.cards.length >= 2
                  ? `批量收进记忆卡 (${shareClassification.cards.length}条)`
                  : '收进个人记忆卡'}
              </button>
            ) : null}
            <button
              type="button"
              className="chip"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => {
                const line = sharedText.trim();
                const word = parsedShare?.word || line.split(/[\s：:，,。；;]/)[0]?.slice(0, 12) || '摘录词条';
                const explanation =
                  parsedShare?.explanation || (line.length > 14 ? line.slice(0, 180) : `${line}（外部分享摘录）`);
                const entry = store.addCustomIdiom({
                  word,
                  explanation,
                  ...(parsedShare?.distinction ? { distinction: parsedShare.distinction } : {}),
                  ...(parsedShare?.exampleSentence ? { exampleSentence: parsedShare.exampleSentence } : {}),
                });
                store.recordUnifiedFsrsOutcome(`custom:${entry.id}`, { correct: false, elapsedSec: 12 });
                setSharedText(null);
                setActiveTab('practice');
                handleNavigate({ view: 'idioms', initialMode: 'cards' });
              }}
            >
              收入词卡（进 FSRS）
            </button>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => {
                const now = Date.now();
                store.saveCustomClozeNote({
                  id: uid('cloze'),
                  title: parsedShare?.word || '外部摘录填空',
                  rawText: sharedText.trim().slice(0, 1000),
                  createdAt: now,
                  updatedAt: now,
                });
                setSharedText(null);
                setActiveTab('practice');
                handleNavigate({ view: 'genesis_lab' });
              }}
            >
              存为填空笔记
            </button>
            <button
              type="button"
              className="chip"
              style={{ fontSize: 12, padding: '5px 10px' }}
              onClick={() => setSharedText(null)}
            >
              忽略
            </button>
          </div>
        </div>
      ) : null}

      {updateModalOpen && updateResult?.release && updateResult.portalOrigin ? (
        <Suspense fallback={null}>
          <UpdateModal
            release={updateResult.release}
            portalOrigin={updateResult.portalOrigin}
            onDismiss={() => setUpdateModalOpen(false)}
            onIgnoreVersion={(ver) => {
              setIgnoredUpdateVersion(ver);
              setUpdateModalOpen(false);
            }}
          />
        </Suspense>
      ) : null}

      {!launching &&
      !onboardingDismissed &&
      !store.payload.auxiliaryState?.onboardingDone &&
      store.payload.records.length === 0 &&
      store.payload.mistakes.length === 0 &&
      (store.payload.auxiliaryState?.customMemoryCards?.length ?? 0) === 0 ? (
        <Suspense fallback={null}>
          <OnboardingWizardModal
            open
            existingCards={store.payload.auxiliaryState?.customMemoryCards ?? []}
            onSkip={() => {
              setOnboardingDismissed(true);
              store.updateAuxiliaryState((prev) => ({
                ...prev,
                onboardingDone: true,
              }));
            }}
            onComplete={(setup, goRadar) => {
              setOnboardingDismissed(true);
              store.updatePreferences(setup.preferencesPatch);
              store.updateAuxiliaryState((prev) => {
                const existingCards = prev.customMemoryCards ?? [];
                const existingIds = new Set(existingCards.map((c) => c.id));
                const nextCards = [
                  ...setup.starterCardsToAdd.filter((c) => !existingIds.has(c.id)),
                  ...existingCards,
                ].slice(0, 500);
                return {
                  ...prev,
                  onboardingDone: true,
                  drillPrefs: {
                    ...(prev.drillPrefs ?? {}),
                    ...setup.drillPrefsPatch,
                  },
                  customMemoryCards: nextCards,
                };
              });
              if (goRadar) {
                setActiveTab('practice');
                handleNavigate({ view: 'cognitive_radar' });
              }
            }}
          />
        </Suspense>
      ) : null}

      {exitToast ? (
        <div
          className="center-hud"
          style={{
            top: 'auto',
            bottom: 'calc(92px + var(--safe-bottom))',
            transform: 'translateX(-50%)',
            padding: '10px 18px',
            minWidth: 0,
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600 }}>再按一次返回退出小岸</span>
        </div>
      ) : null}

      {swWaitingWorker ? (
        <div className="sw-update-bar anim-pop" role="status">
          <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>发现网页版新版本，刷新即可使用最新资源</span>
          <button
            type="button"
            className="btn btn-primary btn-pill"
            style={{ padding: '6px 12px', fontSize: 12, flexShrink: 0 }}
            onClick={() => {
              swWaitingWorker.postMessage({ type: 'SKIP_WAITING' });
              setSwWaitingWorker(null);
            }}
          >
            立即更新
          </button>
        </div>
      ) : null}

      {store.sessionExpired ? (
        <div className="session-banner anim-pop" role="alert">
          <span style={{ flex: 1, fontSize: 13, fontWeight: 600, lineHeight: 1.5 }}>
            登录已过期，请重新登录（学习记录已保留在本机）
          </span>
          <button
            type="button"
            className="btn btn-tonal btn-pill"
            style={{ padding: '6px 12px', fontSize: 12, flexShrink: 0 }}
            onClick={store.dismissSessionExpired}
          >
            知道了
          </button>
        </div>
      ) : null}
    </PracticeDraftScope.Provider>
  );
};
