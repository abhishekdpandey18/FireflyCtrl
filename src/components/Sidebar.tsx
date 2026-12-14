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
  PanelLeftClose,
  PanelLeftOpen,
  Crosshair,
  Search,
} from 'lucide-react';
import { NavSection, useStudio } from '../store/useStudioStore';
import { APP_NAME, APP_VERSION } from '../version';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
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
    sidebarCollapsed,
    setSidebarCollapsed,
    connectionState,
    isSimulated,
    deviceStatus,
    flashStats,
    ledMapping,
    setDeviceModalOpen,
    setCalibrationModalOpen,
    setCommandPaletteOpen,
  } = useStudio();

  const flashPct = Math.min(100, (flashStats.writesLastHour / flashStats.maxWritesPerHour) * 100);
  const calCount = Object.keys(ledMapping).length;

  return (
    <aside
      className={`flex flex-shrink-0 flex-col border-r border-slate-800/80 bg-obsidian-900/95 transition-all duration-200 ${
        sidebarCollapsed ? 'w-[68px]' : 'w-56'
      }`}
    >
      {/* Brand + Collapse toggle */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-2.5">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent ring-1 ring-accent/40 shadow-glow">
            <Keyboard className="h-5 w-5" />
          </div>
          {!sidebarCollapsed && (
            <div className="truncate">
              <div className="flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-white"><span>{APP_NAME}</span><span className="rounded bg-accent/15 px-1 py-0.5 font-mono text-[9px] text-accent">v{APP_VERSION}</span></div>
              <div className="font-mono text-[10px] text-slate-400">CB-GK-37 • WebHID</div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-obsidian-800 hover:text-white"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Quick Command Search pill */}
      {!sidebarCollapsed && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/90 px-3 py-2 text-xs text-slate-400 transition hover:border-accent/50 hover:text-slate-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-accent" />
              Quick Search...
            </span>
            <kbd className="rounded border border-slate-700 bg-obsidian-900 px-1.5 py-0.5 font-mono text-[9px] text-slate-400">
              Ctrl+K
            </kbd>
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = nav === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setNav(id)}
              title={sidebarCollapsed ? label : undefined}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition ${
                sidebarCollapsed ? 'justify-center' : ''
              } ${
                active
                  ? 'bg-accent/15 text-white ring-1 ring-accent/40 shadow-glow'
                  : 'text-slate-400 hover:bg-obsidian-800 hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 flex-shrink-0 ${
                  active ? 'text-accent' : 'text-slate-500 group-hover:text-slate-300'
                }`}
              />
              {!sidebarCollapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}

        {/* Guided Calibration Wizard quick launcher */}
        <button
          type="button"
          onClick={() => setCalibrationModalOpen(true)}
          title="Guided LED Calibration Wizard"
          className={`mt-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-slate-700/90 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-accent/60 hover:bg-accent/10 hover:text-white ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Crosshair className="h-4 w-4 flex-shrink-0 text-accent" />
            {!sidebarCollapsed && <span>LED Calibration</span>}
          </span>
          {!sidebarCollapsed && (
            <span className="rounded-md bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {calCount}/87
            </span>
          )}
        </button>
      </nav>

      {/* Bottom Hardware & FlashGuard cards */}
      <div className="space-y-2 border-t border-slate-800/80 p-2.5">
        <button
          type="button"
          onClick={() => setDeviceModalOpen(true)}
          title="Device Connection & Diagnostics"
          className={`w-full rounded-xl border border-slate-800 bg-obsidian-950/90 p-2.5 text-left transition hover:border-accent/50 ${
            sidebarCollapsed ? 'flex justify-center' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              {isSimulated ? (
                <Cpu className="h-4 w-4 text-amber-400" />
              ) : (
                <Usb className="h-4 w-4 text-accent" />
              )}
              {!sidebarCollapsed &&
                (connectionState === 'connected'
                  ? isSimulated
                    ? 'Simulated GK-37'
                    : 'GK-37 Connected'
                  : 'No Device')}
            </span>
            {!sidebarCollapsed && (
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
            )}
          </div>
          {!sidebarCollapsed && (
            <div className="mt-1 font-mono text-[10px] text-slate-400">
              {connectionState === 'connected'
                ? `FW ${deviceStatus?.firmwareVersion ?? '0x0401'} • 04D9:A1CD`
                : 'Click to connect via WebHID'}
            </div>
          )}
        </button>

        {!sidebarCollapsed && (
          <div className="rounded-xl border border-slate-800/90 bg-obsidian-950/75 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                FlashGuard
              </span>
              <span className="font-mono text-slate-400">
                {flashStats.writesLastHour}/{flashStats.maxWritesPerHour}/hr
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  flashPct > 80 ? 'bg-rose-500' : flashPct > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.max(4, flashPct)}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-500">
              {flashStats.secondsUntilNextWrite > 0
                ? `Cooldown: ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                : 'Ready • Preview uses 0 writes'}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
