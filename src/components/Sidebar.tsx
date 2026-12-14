import React from 'react';
import {
  LayoutDashboard,
  Keyboard,
  Palette,
  Film,
  Sparkles,
  FolderKanban,
  Settings,
  ShieldCheck,
  Usb,
  Cpu,
} from 'lucide-react';
import { NavSection, useStudio } from '../store/useStudioStore';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'keyboard', label: 'Keyboard Studio', icon: Keyboard },
  { id: 'lighting', label: 'Lighting Studio', icon: Palette },
  { id: 'animation', label: 'Animation Studio', icon: Film },
  { id: 'effects', label: 'Effects Library', icon: Sparkles },
  { id: 'profiles', label: 'Profiles & Themes', icon: FolderKanban },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const {
    nav,
    setNav,
    connectionState,
    isSimulated,
    deviceStatus,
    flashStats,
    setDeviceModalOpen,
  } = useStudio();

  const flashPct = Math.min(100, (flashStats.writesLastHour / flashStats.maxWritesPerHour) * 100);

  return (
    <aside className="flex w-64 flex-shrink-0 flex-col border-r border-slate-800/80 bg-obsidian-900/95">
      {/* Brand */}
      <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent ring-1 ring-accent/40 shadow-glow">
          <Keyboard className="h-5 w-5" />
        </div>
        <div>
          <div className="text-base font-extrabold tracking-tight text-white">FireflyCtrl Web</div>
          <div className="font-mono text-[10px] text-slate-400">CB-GK-37 • WebHID Studio</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = nav === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setNav(id)}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-accent/15 text-white ring-1 ring-accent/40 shadow-glow'
                  : 'text-slate-400 hover:bg-obsidian-800 hover:text-slate-100'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-accent' : 'text-slate-500 group-hover:text-slate-300'}`} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Hardware & FlashGuard cards */}
      <div className="space-y-3 border-t border-slate-800/80 p-3.5">
        {/* Device status card */}
        <button
          type="button"
          onClick={() => setDeviceModalOpen(true)}
          className="w-full rounded-xl border border-slate-800 bg-obsidian-950/90 p-3 text-left transition hover:border-accent/50"
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              {isSimulated ? <Cpu className="h-3.5 w-3.5 text-amber-400" /> : <Usb className="h-3.5 w-3.5 text-accent" />}
              {connectionState === 'connected'
                ? isSimulated
                  ? 'Simulated GK-37'
                  : 'GK-37 Connected'
                : 'No Device'}
            </span>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connectionState === 'connected'
                  ? isSimulated
                    ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                    : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  : connectionState === 'error'
                  ? 'bg-rose-500'
                  : 'bg-slate-600'
              }`}
            />
          </div>
          <div className="mt-1 font-mono text-[10px] text-slate-400">
            {connectionState === 'connected'
              ? `FW ${deviceStatus?.firmwareVersion ?? '0x0401'} • 04D9:A1CD`
              : 'Click to connect via WebHID'}
          </div>
        </button>

        {/* FlashGuard meter */}
        <div className="rounded-xl border border-slate-800/90 bg-obsidian-950/75 p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              FlashGuard
            </span>
            <span className="font-mono text-slate-400">
              {flashStats.writesLastHour}/{flashStats.maxWritesPerHour}/hr
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                flashPct > 80 ? 'bg-rose-500' : flashPct > 50 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(4, flashPct)}%` }}
            />
          </div>
          <div className="mt-1.5 text-[10px] text-slate-500">
            {flashStats.secondsUntilNextWrite > 0
              ? `Cooldown: ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
              : 'Ready • Preview uses 0 writes'}
          </div>
        </div>
      </div>
    </aside>
  );
};
