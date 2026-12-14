import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { StudioProvider, useStudio } from './store/useStudioStore';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DeviceModal } from './components/DeviceModal';
import { DashboardPage } from './pages/DashboardPage';
import { KeyboardStudioPage } from './pages/KeyboardStudioPage';
import { LightingStudioPage } from './pages/LightingStudioPage';
import { AnimationStudioPage } from './pages/AnimationStudioPage';
import { EffectsLibraryPage } from './pages/EffectsLibraryPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { SettingsPage } from './pages/SettingsPage';

const StudioShell: React.FC = () => {
  const { nav, toasts, dismissToast } = useStudio();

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

  return (
    <div className="flex min-h-screen bg-obsidian-950 text-slate-100">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={nav}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mx-auto max-w-7xl"
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <DeviceModal />

      {/* Toast stack */}
      <div className="fixed bottom-5 right-5 z-50 flex max-w-md flex-col gap-2">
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
