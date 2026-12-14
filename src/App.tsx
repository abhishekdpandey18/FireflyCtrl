import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, Crosshair, Command, Keyboard } from 'lucide-react';
import { NavSection, StudioProvider, useStudio } from './store/useStudioStore';
import { getFlashGuardStatusView } from './hardware/writeManager';
import { ErrorBoundary } from './components/ErrorBoundary';
import { APP_FULL_TITLE } from './version';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DeviceModal } from './components/DeviceModal';
import { CalibrationWizardModal } from './components/CalibrationWizardModal';
import { CommandPalette } from './components/CommandPalette';
import { ShortcutsModal } from './components/ShortcutsModal';
import { OnboardingModal } from './components/OnboardingModal';
import { DashboardPage } from './pages/DashboardPage';
import { KeyboardStudioPage } from './pages/KeyboardStudioPage';
import { LightingStudioPage } from './pages/LightingStudioPage';
import { AnimationStudioPage } from './pages/AnimationStudioPage';
import { EffectsLibraryPage } from './pages/EffectsLibraryPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { SettingsPage } from './pages/SettingsPage';

const StudioShell: React.FC = () => {
  const {
    nav,
    toasts,
    dismissToast,
    preferences,
    connectionState,
    isSimulated,
    hasUnappliedChanges,
    flashStats,
    ledMapping,
    setNav,
    undo,
    redo,
    applyToKeyboard,
    commandPaletteOpen,
    setCommandPaletteOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    calibrationModalOpen,
    setCalibrationModalOpen,
    deviceModalOpen,
    setDeviceModalOpen,
  } = useStudio();

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (shortcutsModalOpen) setShortcutsModalOpen(false);
        else if (calibrationModalOpen) setCalibrationModalOpen(false);
        else if (deviceModalOpen) setDeviceModalOpen(false);
        return;
      }

      if (isEditable) return;

      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if (mod && e.key === 'Enter') {
        e.preventDefault();
        void applyToKeyboard();
        return;
      }

      if (e.altKey && !mod && e.key >= '1' && e.key <= '7') {
        const order: NavSection[] = ['dashboard', 'keyboard', 'lighting', 'animation', 'effects', 'profiles', 'settings'];
        const targetNav = order[Number(e.key) - 1];
        if (targetNav) {
          e.preventDefault();
          setNav(targetNav);
          return;
        }
      }

      if (e.key === '?' && !mod && !e.altKey) {
        e.preventDefault();
        setShortcutsModalOpen(!shortcutsModalOpen);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandPaletteOpen,
    shortcutsModalOpen,
    calibrationModalOpen,
    deviceModalOpen,
    setCommandPaletteOpen,
    setShortcutsModalOpen,
    setCalibrationModalOpen,
    setDeviceModalOpen,
    setNav,
    undo,
    redo,
    applyToKeyboard,
  ]);

  const renderPage = () => {
    switch (nav) {
      case 'dashboard':
        return <DashboardPage />;
      case 'keyboard':
        return <KeyboardStudioPage />;
      case 'lighting':
        return <LightingStudioPage />;
      case 'animation':
        return <AnimationStudioPage />;
      case 'effects':
        return <EffectsLibraryPage />;
      case 'profiles':
        return <ProfilesPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  const calibratedCount = Object.keys(ledMapping).length;
  const compact = preferences.uiDensity === 'compact';
  const fgStatus = getFlashGuardStatusView({
    connectionState,
    isSimulated,
    hasUnappliedChanges,
    flashStats,
  });

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-obsidian-950 text-slate-100">

      <Sidebar />

      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className={`min-h-0 flex-1 overflow-hidden ${compact ? 'p-2.5' : 'p-3'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={nav}
              initial={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
              transition={{ duration: preferences.reducedMotion ? 0 : 0.14 }}
              className="mx-auto flex h-full min-h-0 w-full max-w-[1600px] flex-col overflow-hidden"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Slim Studio Status Footer */}
        <footer className="flex flex-shrink-0 items-center justify-between gap-2 border-t border-slate-800/80 bg-obsidian-900/85 px-4 py-1 text-[10px] text-slate-400 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="font-mono font-semibold text-slate-300">{APP_FULL_TITLE}</span>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <Command className="h-3 w-3 text-accent" />
              <kbd className="rounded bg-obsidian-950 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                Ctrl+K
              </kbd>
              <span>Palette</span>
            </button>
            <button
              type="button"
              onClick={() => setShortcutsModalOpen(true)}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <Keyboard className="h-3 w-3 text-accent" />
              <kbd className="rounded bg-obsidian-950 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                ?
              </kbd>
              <span>Shortcuts</span>
            </button>
            <span className="hidden sm:inline text-slate-500">
              <kbd className="rounded bg-obsidian-950 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                Ctrl+Enter
              </kbd>{' '}
              Apply
            </span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setCalibrationModalOpen(true)}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <Crosshair className="h-3 w-3 text-accent" />
              <span>LED Map: {calibratedCount}/87</span>
            </button>
            <button
              type="button"
              onClick={() => setNav('settings')}
              title="Open FlashGuard communication settings"
              className="tabular inline-flex items-center gap-1 hover:text-white"
            >
              <ShieldCheck
                className={`h-3 w-3 ${
                  fgStatus.tone === 'rose'
                    ? 'text-rose-400'
                    : fgStatus.tone === 'amber'
                    ? 'text-amber-400'
                    : fgStatus.tone === 'accent'
                    ? 'text-accent'
                    : 'text-emerald-400'
                }`}
              />
              <span>{fgStatus.footerLabel}</span>
            </button>
          </div>
        </footer>
      </div>

      {/* Studio Modals & Overlays */}
      <DeviceModal />
      <CalibrationWizardModal />
      <CommandPalette />
      <ShortcutsModal />
      <OnboardingModal />

      {/* Toast stack */}
      <div className="fixed bottom-10 right-4 z-50 flex max-w-md flex-col gap-1.5">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              onClick={() => dismissToast(t.id)}
              className={`cursor-pointer rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
                t.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                  : t.kind === 'error'
                  ? 'border-rose-500/40 bg-rose-950/90 text-rose-200'
                  : t.kind === 'warning'
                  ? 'border-amber-500/40 bg-amber-950/90 text-amber-200'
                  : 'border-slate-700 bg-obsidian-900/95 text-slate-200'
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <StudioProvider>
      <StudioShell />
    </StudioProvider>
  </ErrorBoundary>
);

export default App;
