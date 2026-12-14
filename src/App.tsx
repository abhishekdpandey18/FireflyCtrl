import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldCheck, Crosshair, Command, Keyboard } from 'lucide-react';
import { StudioProvider, useStudio } from './store/useStudioStore';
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
    flashStats,
    ledMapping,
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

      // Ctrl/Cmd + K -> Command Palette
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
        return;
      }

      // Escape closes topmost modal
      if (e.key === 'Escape') {
        if (commandPaletteOpen) setCommandPaletteOpen(false);
        else if (shortcutsModalOpen) setShortcutsModalOpen(false);
        else if (calibrationModalOpen) setCalibrationModalOpen(false);
        else if (deviceModalOpen) setDeviceModalOpen(false);
        return;
      }

      if (isEditable) return;

      // Ctrl/Cmd + Z (Undo) & Ctrl/Cmd + Y or Ctrl/Cmd + Shift + Z (Redo)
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

      // Ctrl/Cmd + Enter -> Apply to Keyboard
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        void applyToKeyboard();
        return;
      }

      // ? -> Keyboard Shortcuts Cheat Sheet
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

  return (
    <div className="relative flex min-h-screen bg-obsidian-950 text-slate-100">
      {/* Subtle Ambient Accent Glow */}
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-20"
        style={{
          background:
            'radial-gradient(circle at 82% 8%, rgb(var(--accent-rgb) / 0.25), transparent 42%), radial-gradient(circle at 18% 92%, rgb(var(--accent-rgb) / 0.14), transparent 38%)',
        }}
      />

      <Sidebar />

      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className={`flex-1 overflow-y-auto ${compact ? 'p-4' : 'p-6'}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={nav}
              initial={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
              transition={{ duration: preferences.reducedMotion ? 0 : 0.18 }}
              className="mx-auto max-w-7xl"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* Compact Studio Status Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-obsidian-900/80 px-5 py-2 text-[11px] text-slate-400 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1 hover:text-white"
            >
              <Command className="h-3 w-3 text-accent" />
              <kbd className="rounded bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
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
              <kbd className="rounded bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                ?
              </kbd>
              <span>Shortcuts</span>
            </button>
            <span className="hidden sm:inline text-slate-500">
              <kbd className="rounded bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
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
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              <span>
                FlashGuard: {flashStats.writesLastHour}/{flashStats.maxWritesPerHour} hr
              </span>
            </span>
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
      <div className="fixed bottom-12 right-5 z-50 flex max-w-md flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              onClick={() => dismissToast(t.id)}
              className={`cursor-pointer rounded-xl border px-4 py-3 text-xs font-medium shadow-xl backdrop-blur-md ${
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
  <StudioProvider>
    <StudioShell />
  </StudioProvider>
);

export default App;
