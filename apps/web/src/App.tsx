import React, { useEffect, useRef, useState } from 'react';
import { PracticeQuestion, generateDailyWarmupBatch } from '@xingce/core';
import { CheatsheetModal } from './components/CheatsheetModal';
import { PracticeRunner } from './components/PracticeRunner';
import { ScratchpadOverlay } from './components/ScratchpadOverlay';
import { SlidingPillTabBar } from './components/SlidingPillTabBar';
import { TabletSidebar } from './components/TabletSidebar';
import { UpdateModal } from './components/UpdateModal';
import {
  IconFocus,
  IconPractice,
  IconProfile,
  IconReview,
} from './components/TabIcons';
import { BasicCalcPage } from './pages/BasicCalcPage';
import { CognitivePage } from './pages/CognitivePage';
import { DataAnalysisPage } from './pages/DataAnalysisPage';
import { FocusPage } from './pages/FocusPage';
import { IdiomStudyPage } from './pages/IdiomStudyPage';
import { NumberSeriesPage } from './pages/NumberSeriesPage';
import { OneTableCalcPage } from './pages/OneTableCalcPage';
import { PracticeHome, PracticeRoute } from './pages/PracticeHome';
import { ProfilePage } from './pages/ProfilePage';
import { ReviewPage } from './pages/ReviewPage';
import { ShenlunPage } from './pages/ShenlunPage';
import { useAppStore } from './store/useAppStore';
import {
  UpdateCheckResult,
  checkRemoteRelease,
  getIgnoredUpdateVersion,
  registerBackHandler,
  setIgnoredUpdateVersion,
  triggerHaptic,
} from './utils/nativeBridge';
import { scrollPageToTop } from './utils/scroll';

type MainTab = 'practice' | 'focus' | 'review' | 'profile';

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

export const App: React.FC = () => {
  const store = useAppStore();
  const [activeTab, setActiveTab] = useState<MainTab>('practice');
  const [reviewInitialSection, setReviewInitialSection] = useState<'overview' | 'mistakes' | 'history'>('overview');
  const [practiceRoute, setPracticeRoute] = useState<PracticeRoute>({ view: 'home' });
  const [warmupQuestions, setWarmupQuestions] = useState<PracticeQuestion[]>([]);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadInitialSidebarCollapsed);
  const [exitToast, setExitToast] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const lastBackAtRef = useRef<number>(0);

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

  // Automatically check server release API on every app launch (non-blocking)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runUpdateCheck(false);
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

  // Always snap cleanly to top when switching main tabs or navigating into/out of subpages
  useEffect(() => {
    scrollPageToTop(false);
  }, [activeTab, practiceRoute.view]);

  // Root Android hardware back-button handler (LIFO: subpages & modals override this first)
  useEffect(() => {
    return registerBackHandler(() => {
      if (updateModalOpen) {
        if (!updateResult?.release?.forceUpdate) {
          setUpdateModalOpen(false);
        }
        return true;
      }
      if (scratchpadOpen) {
        setScratchpadOpen(false);
        return true;
      }
      if (cheatsheetOpen) {
        setCheatsheetOpen(false);
        return true;
      }
      if (activeTab === 'practice' && practiceRoute.view !== 'home') {
        setPracticeRoute({ view: 'home' });
        return true;
      }
      if (activeTab !== 'practice') {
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
  }, [updateModalOpen, updateResult, scratchpadOpen, cheatsheetOpen, activeTab, practiceRoute.view]);

  const handleNavigate = (route: PracticeRoute) => {
    triggerHaptic('light');
    if (route.view === 'warmup') {
      setWarmupQuestions(generateDailyWarmupBatch());
    }
    setPracticeRoute(route);
  };

  const handleCompleteSession = (
    record: Parameters<typeof store.addPracticeRecord>[0],
    mistakes: Parameters<typeof store.addMistakes>[0]
  ) => {
    store.addPracticeRecord(record);
    store.addMistakes(mistakes);
  };

  const inPracticeSubpage = activeTab === 'practice' && practiceRoute.view !== 'home';

  const navTabs = [
    { id: 'practice' as const, label: '学习', renderIcon: (a: boolean) => <IconPractice active={a} size={23} /> },
    { id: 'focus' as const, label: '专注', renderIcon: (a: boolean) => <IconFocus active={a} size={23} /> },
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

  return (
    <>
      {!inPracticeSubpage && (
        <TabletSidebar<MainTab>
          tabs={navTabs}
          activeTab={activeTab}
          theme={store.payload.preferences.theme}
          collapsed={sidebarCollapsed}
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
              theme: store.payload.preferences.theme === 'dark' ? 'light' : 'dark',
            });
          }}
        />
      )}
      {activeTab === 'practice' && (
        <>
          {practiceRoute.view === 'home' && (
            <PracticeHome
              theme={store.payload.preferences.theme}
              targetExamName={store.payload.preferences.targetExamName}
              targetExamDate={store.payload.preferences.targetExamDate}
              records={store.payload.records}
              mistakes={store.payload.mistakes}
              focusSessions={store.payload.focusSessions}
              idiomProgress={store.payload.idiomProgress}
              idiomXp={store.payload.idiomXp}
              idiomBestStreak={store.payload.idiomBestStreak}
              shenlunMasteredCount={(store.payload.shenlunMasteredIds ?? []).length}
              shenlunSavedCount={(store.payload.shenlunSavedIds ?? []).length}
              onUpdateExamTarget={(targetExamName, targetExamDate) =>
                store.updatePreferences({ targetExamName, targetExamDate })
              }
              onToggleTheme={() => {
                triggerHaptic('light');
                store.updatePreferences({
                  theme: store.payload.preferences.theme === 'dark' ? 'light' : 'dark',
                });
              }}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onJumpFocus={() => {
                triggerHaptic('light');
                setActiveTab('focus');
                scrollPageToTop(false);
              }}
              onJumpMistakes={() => {
                triggerHaptic('light');
                setReviewInitialSection('mistakes');
                setActiveTab('review');
                scrollPageToTop(false);
              }}
              onNavigate={handleNavigate}
            />
          )}
          {practiceRoute.view === 'idioms' && (
            <IdiomStudyPage
              progress={store.payload.idiomProgress ?? {}}
              xp={store.payload.idiomXp ?? 0}
              bestStreak={store.payload.idiomBestStreak ?? 0}
              soundEnabled={store.payload.preferences.soundEnabled}
              initialMode={practiceRoute.initialMode}
              onToggleSound={() =>
                store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
              }
              onRecordOutcome={store.recordIdiomOutcome}
              onReviveIdiom={store.reviveIdiom}
              onSavePracticeRecord={store.addPracticeRecord}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'shenlun' && (
            <ShenlunPage
              initialTab={practiceRoute.initialTab}
              initialPaper={practiceRoute.initialPaper}
              savedIds={store.payload.shenlunSavedIds ?? []}
              masteredIds={store.payload.shenlunMasteredIds ?? []}
              soundEnabled={store.payload.preferences.soundEnabled}
              onToggleSaved={store.toggleShenlunSaved}
              onToggleMastered={store.toggleShenlunMastered}
              onToggleSound={() =>
                store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
              }
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'warmup' && warmupQuestions.length > 0 && (
            <PracticeRunner
              title="每日 5 分钟综合热身"
              questions={warmupQuestions}
              preferences={store.payload.preferences}
              showPaceBenchmark
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onRestart={() => setWarmupQuestions(generateDailyWarmupBatch())}
              onComplete={handleCompleteSession}
              onExit={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'basic_calc' && (
            <BasicCalcPage
              preferences={store.payload.preferences}
              records={store.payload.records}
              initialType={practiceRoute.initialType}
              autoStart={practiceRoute.autoStart}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onCompleteSession={handleCompleteSession}
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
          {practiceRoute.view === 'data_analysis' && (
            <DataAnalysisPage
              preferences={store.payload.preferences}
              initialType={practiceRoute.initialType}
              autoStart={practiceRoute.autoStart}
              onUpdatePrefs={store.updatePreferences}
              onOpenScratchpad={() => setScratchpadOpen(true)}
              onOpenCheatsheet={() => setCheatsheetOpen(true)}
              onOpenOneTable={() => setPracticeRoute({ view: 'one_table' })}
              onCompleteSession={handleCompleteSession}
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
              onBack={() => setPracticeRoute({ view: 'home' })}
            />
          )}
        </>
      )}

      {activeTab === 'focus' && (
        <FocusPage
          sessions={store.payload.focusSessions}
          soundEnabled={store.payload.preferences.soundEnabled}
          onToggleSound={() =>
            store.updatePreferences({ soundEnabled: !store.payload.preferences.soundEnabled })
          }
          onSaveSession={store.addFocusSession}
        />
      )}

      {activeTab === 'review' && (
        <ReviewPage
          payload={store.payload}
          preferences={store.payload.preferences}
          initialSection={reviewInitialSection}
          onUpdatePrefs={store.updatePreferences}
          onToggleMastered={store.toggleMistakeMastered}
          onDeleteMistake={store.deleteMistake}
          onClearMastered={store.clearMasteredMistakes}
          onAddMockExam={store.addMockExam}
          onDeleteMockExam={store.deleteMockExam}
          onOpenScratchpad={() => setScratchpadOpen(true)}
          onOpenCheatsheet={() => setCheatsheetOpen(true)}
          onCompleteSession={handleCompleteSession}
        />
      )}

      {activeTab === 'profile' && (
        <ProfilePage
          payload={store.payload}
          onUpdatePrefs={store.updatePreferences}
          onOpenCheatsheet={() => setCheatsheetOpen(true)}
          onImportJson={store.importPayloadJson}
          onClearRecords={store.clearLocalRecords}
          updateResult={updateResult}
          checkingUpdate={checkingUpdate}
          onCheckUpdate={() => void runUpdateCheck(true)}
          onOpenUpdateModal={() => setUpdateModalOpen(true)}
        />
      )}

      {!inPracticeSubpage && (
        <SlidingPillTabBar<MainTab>
          activeTab={activeTab}
          onChange={handleSelectTab}
          tabs={navTabs}
        />
      )}

      <ScratchpadOverlay
        open={scratchpadOpen}
        stylusMode={store.payload.preferences.stylusMode}
        onToggleStylus={() =>
          store.updatePreferences({ stylusMode: !store.payload.preferences.stylusMode })
        }
        onClose={() => setScratchpadOpen(false)}
        theme={store.payload.preferences.theme}
      />

      <CheatsheetModal open={cheatsheetOpen} onClose={() => setCheatsheetOpen(false)} />

      {updateModalOpen && updateResult?.release && updateResult.portalOrigin ? (
        <UpdateModal
          release={updateResult.release}
          portalOrigin={updateResult.portalOrigin}
          onDismiss={() => setUpdateModalOpen(false)}
          onIgnoreVersion={(ver) => {
            setIgnoredUpdateVersion(ver);
            setUpdateModalOpen(false);
          }}
        />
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
    </>
  );
};
