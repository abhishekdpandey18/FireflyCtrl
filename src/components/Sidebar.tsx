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
  Layers,
} from 'lucide-react';
import { NavSection, useStudio } from '../store/useStudioStore';
import { APP_NAME, APP_VERSION } from '../version';

interface NavGroup {
  label: string;
  items: Array<{
    id: NavSection;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Studio',
    items: [
      { id: 'dashboard', label: 'Dashboard', shortcut: 'Alt+1', icon: LayoutDashboard },
      { id: 'static', label: 'Static Studio', shortcut: 'Alt+2', icon: Layers },
      { id: 'keyboard', label: 'Keyboard Studio', shortcut: 'Alt+3', icon: Keyboard },
      { id: 'lighting', label: 'Lighting Studio', shortcut: 'Alt+4', icon: Palette },
      { id: 'animation', label: 'Animation Studio', shortcut: 'Alt+5', icon: Film },
    ],
  },
  {
    label: 'Library',
    items: [
      { id: 'effects', label: 'Effects Library', shortcut: 'Alt+6', icon: Sparkles },
      { id: 'profiles', label: 'Profiles & Themes', shortcut: 'Alt+7', icon: FolderKanban },
    ],
  },
  {
    label: 'System',
    items: [{ id: 'settings', label: 'Settings', shortcut: 'Alt+8', icon: Settings }],
  },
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

  const flashPct = isSimulated
    ? 0
    : Math.min(100, (flashStats.writesLastHour / flashStats.maxWritesPerHour) * 100);
  const calCount = Object.keys(ledMapping).length;

  return (
    <aside
      className={`flex flex-shrink-0 flex-col border-r border-white/[0.07] bg-[#0b0e16] transition-all duration-200 ${
        sidebarCollapsed ? 'w-[64px]' : 'w-[228px]'
      }`}
    >
      {/* Brand + Collapse toggle */}
      <div className="flex h-12 items-center justify-between border-b border-white/[0.07] px-3">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-accent/35 bg-accent/10 text-accent">
            <Keyboard className="h-4 w-4" />
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0 truncate">
              <div className="flex items-center gap-1.5 text-[13px] font-bold tracking-tight text-white">
                <span className="truncate">{APP_NAME}</span>
                <span className="rounded border border-accent/25 bg-accent/10 px-1 py-0.5 font-mono text-[9px] font-semibold text-accent">
                  v{APP_VERSION}
                </span>
              </div>
              <div className="font-mono text-[9.5px] tracking-wide text-slate-500">
                CB-GK-37 • 04D9:A1CD
              </div>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          className="rounded-md p-1 text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-200"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-3.5 w-3.5" />
          ) : (
            <PanelLeftClose className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Quick Command Search */}
      {!sidebarCollapsed && (
        <div className="px-2.5 pt-2.5">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            className="flex w-full items-center justify-between rounded-lg border border-white/[0.08] bg-[#080a10] px-2.5 py-1.5 text-[11px] text-slate-400 transition hover:border-white/15 hover:text-slate-200"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-slate-500" />
              Search commands...
            </span>
            <kbd className="studio-kbd">Ctrl+K</kbd>
          </button>
        </div>
      )}

      {/* Categorized Navigation */}
      <nav className="flex-1 space-y-3 overflow-y-auto px-2.5 py-2.5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!sidebarCollapsed && (
              <div className="px-2 pb-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {group.label}
              </div>
            )}
            {group.items.map(({ id, label, shortcut, icon: Icon }) => {
              const active = nav === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setNav(id)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={label}
                  title={sidebarCollapsed ? `${label} (${shortcut})` : undefined}
                  className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    sidebarCollapsed ? 'justify-center' : 'justify-between'
                  } ${
                    active
                      ? 'bg-white/[0.07] text-white'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  }`}
                >
                  {active && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r-full bg-accent" />
                  )}
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-3.5 w-3.5 flex-shrink-0 transition ${
                        active ? 'text-accent' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                    {!sidebarCollapsed && <span className="truncate">{label}</span>}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="font-mono text-[9px] text-slate-600 opacity-0 transition group-hover:opacity-100">
                      {shortcut}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}

        {/* Calibration Studio Launcher */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setCalibrationModalOpen(true)}
            title="Smart LED Calibration Studio"
            className={`flex w-full items-center gap-2.5 rounded-lg border border-dashed border-white/10 bg-white/[0.015] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-accent/50 hover:bg-accent/10 hover:text-white ${
              sidebarCollapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            <span className="flex items-center gap-2">
              <Crosshair className="h-3.5 w-3.5 flex-shrink-0 text-accent" />
              {!sidebarCollapsed && <span>LED Calibration</span>}
            </span>
            {!sidebarCollapsed && (
              <span className="tabular rounded bg-[#080a10] px-1.5 py-0.5 font-mono text-[9.5px] text-slate-400">
                {calCount}/87
              </span>
            )}
          </button>
        </div>
      </nav>

      {/* Bottom Hardware & FlashGuard Telemetry */}
      <div className="space-y-2 border-t border-white/[0.07] p-2.5">
        <button
          type="button"
          onClick={() => setDeviceModalOpen(true)}
          title="Device Connection & Diagnostics"
          className={`w-full rounded-lg border border-white/[0.08] bg-[#080a10] p-2 text-left transition hover:border-accent/45 ${
            sidebarCollapsed ? 'flex justify-center' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              {isSimulated ? (
                <Cpu className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Usb className="h-3.5 w-3.5 text-accent" />
              )}
              {!sidebarCollapsed &&
                (connectionState === 'connected'
                  ? isSimulated
                    ? 'Simulated GK-37'
                    : 'GK-37 Connected'
                  : 'Disconnected')}
            </span>
            {!sidebarCollapsed && (
              <span
                className={`h-2 w-2 rounded-full ${
                  connectionState === 'connected'
                    ? isSimulated
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                    : connectionState === 'error'
                    ? 'bg-rose-500'
                    : 'bg-slate-600'
                }`}
              />
            )}
          </div>
          {!sidebarCollapsed && (
            <div className="mt-1 truncate font-mono text-[9.5px] text-slate-500">
              {connectionState === 'connected'
                ? `FW ${deviceStatus?.firmwareVersion ?? '0x0401'}`
                : 'Click to connect WebHID'}
            </div>
          )}
        </button>

        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => setNav('settings')}
            title="Configure FlashGuard in Settings"
            className="w-full rounded-lg border border-white/[0.07] bg-[#080a10] p-2 text-left transition hover:border-white/15"
          >
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                FlashGuard
              </span>
              <span className="tabular font-mono text-[10px] text-slate-400">
                {isSimulated
                  ? 'Sim (0 wear)'
                  : `${flashStats.writesLastHour}/${flashStats.maxWritesPerHour} hr`}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800/90">
              <div
                className={`h-full rounded-full transition-all ${
                  isSimulated
                    ? 'bg-amber-400/60'
                    : flashPct > 80
                    ? 'bg-rose-500'
                    : flashPct > 50
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.max(4, flashPct)}%` }}
              />
            </div>
            <div className="mt-1 text-[9.5px] text-slate-500">
              {isSimulated
                ? 'Simulator • 0 hardware writes'
                : flashStats.secondsUntilNextWrite > 0
                ? `Cooldown: ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                : 'Protected • 0 writes on preview'}
            </div>
          </button>
        )}
      </div>
    </aside>
  );
};
