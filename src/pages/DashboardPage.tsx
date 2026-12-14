import React, { useEffect, useMemo, useState } from 'react';
import {
  Usb,
  Cpu,
  ShieldCheck,
  Sun,
  Gauge,
  Sparkles,
  Palette,
  Keyboard,
  Film,
  Zap,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { MODE_LABELS } from '../hardware/protocol';
import { QUICK_COLOR_PRESETS } from '../effects/presets';

export const DashboardPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    connectionState,
    isSimulated,
    deviceStatus,
    flashStats,
    lastSyncAt,
    setNav,
    setDeviceModalOpen,
    connectSimulated,
    pushRecentColor,
  } = useStudio();

  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPhase((p) => p + dt * (0.4 + staged.speed * 0.45));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [staged.speed]);

  const previewColors = useMemo(
    () =>
      renderHardwareEffectFrame({
        modeName: staged.mode,
        phase,
        brightness: staged.brightness,
        direction: staged.direction,
        colorSlot: staged.colorSlot,
        paletteHex: staged.palette,
        perKeyColors: staged.perKey,
      }),
    [staged, phase]
  );

  const flashPct = Math.min(100, (flashStats.writesLastHour / flashStats.maxWritesPerHour) * 100);

  return (
    <div className="space-y-6">
      {/* Top Status Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Connection Card */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Hardware Status
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                connectionState === 'connected'
                  ? isSimulated
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {connectionState === 'connected'
                ? isSimulated
                  ? 'Simulated'
                  : 'Connected'
                : 'Disconnected'}
            </span>
          </div>
          <div className="mt-2.5 text-lg font-bold text-white">Cosmic Byte Firefly GK-37</div>
          <div className="mt-1 font-mono text-xs text-slate-400">
            VID:PID 04D9:A1CD • FW {deviceStatus?.firmwareVersion ?? 'Not Probed'}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => setDeviceModalOpen(true)}
              className="studio-btn flex-1 py-1.5 text-xs"
            >
              <Usb className="h-3.5 w-3.5 text-accent" />
              {connectionState === 'connected' ? 'Diagnostics' : 'Connect'}
            </button>
            {connectionState !== 'connected' && (
              <button
                type="button"
                onClick={() => void connectSimulated()}
                className="studio-btn border-amber-500/30 bg-amber-500/10 py-1.5 text-xs text-amber-200 hover:bg-amber-500/20"
              >
                <Cpu className="h-3.5 w-3.5" />
                Sim
              </button>
            )}
          </div>
        </div>

        {/* Active Theme & Effect */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Active Theme & Effect
            </span>
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2.5 truncate text-lg font-bold text-white">{staged.activeThemeName}</div>
          <div className="mt-1 text-xs text-slate-400">
            Mode: <span className="font-semibold text-accent">{MODE_LABELS[staged.mode]}</span>
          </div>
          <div className="mt-3 flex items-center gap-1.5">
            {staged.palette.map((hx, i) => (
              <span
                key={`${hx}_${i}`}
                className="h-4 w-4 rounded-md border border-white/15"
                style={{ backgroundColor: hx }}
                title={`Slot ${i + 1}: ${hx}`}
              />
            ))}
          </div>
        </div>

        {/* Brightness & Speed */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Output Parameters
            </span>
            <Zap className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-3 space-y-2.5">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Sun className="h-3.5 w-3.5 text-amber-300" /> Brightness
                </span>
                <span className="font-mono text-slate-300">
                  {Math.round((staged.brightness / 63) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={63}
                value={staged.brightness}
                onChange={(e) => updateStaged({ brightness: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Gauge className="h-3.5 w-3.5 text-accent" /> Speed
                </span>
                <span className="font-mono text-slate-300">{staged.speed} / 7</span>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                value={staged.speed}
                onChange={(e) => updateStaged({ speed: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Flash Write Monitor */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Flash Protection
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white">{flashStats.writesLastHour}</span>
            <span className="text-xs text-slate-400">/ {flashStats.maxWritesPerHour} writes/hr</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all ${
                flashPct > 80 ? 'bg-rose-500' : flashPct > 50 ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
              style={{ width: `${Math.max(4, flashPct)}%` }}
            />
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            {lastSyncAt
              ? `Last hardware sync: ${new Date(lastSyncAt).toLocaleTimeString()}`
              : 'Preview runs locally with zero USB writes'}
          </div>
        </div>
      </div>

      {/* Live Keyboard Preview */}
      <div className="studio-panel p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Live Hardware Preview</h2>
            <p className="text-xs text-slate-400">
              Real-time local simulation of your staged lighting configuration. Click Apply in the top bar to write to hardware.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setNav('lighting')} className="studio-btn text-xs">
              <Palette className="h-3.5 w-3.5 text-accent" /> Lighting Studio
            </button>
            <button type="button" onClick={() => setNav('keyboard')} className="studio-btn text-xs">
              <Keyboard className="h-3.5 w-3.5 text-accent" /> Per-Key Studio
            </button>
            <button type="button" onClick={() => setNav('animation')} className="studio-btn text-xs">
              <Film className="h-3.5 w-3.5 text-accent" /> Animation Studio
            </button>
          </div>
        </div>
        <KeyboardCanvas keyColors={previewColors} interactive={false} />
      </div>

      {/* Quick Lighting Presets */}
      <div className="studio-panel p-5">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Quick Lighting Presets</h3>
            <p className="text-xs text-slate-400">One-click staging for instant solid colours or native rainbow wave.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9">
          {QUICK_COLOR_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                pushRecentColor(preset.hex);
                const nextPalette = [...staged.palette];
                nextPalette[6] = preset.hex;
                updateStaged({
                  mode: preset.mode,
                  colorSlot: preset.colorSlot,
                  customHex: preset.hex,
                  palette: nextPalette,
                  activeThemeName: preset.name,
                });
              }}
              className="group flex flex-col items-center gap-2 rounded-xl border border-slate-800 bg-obsidian-950/80 p-3 transition hover:border-accent/50 hover:bg-obsidian-800"
            >
              <span
                className="h-7 w-7 rounded-full border border-white/20 shadow transition group-hover:scale-110"
                style={{
                  background:
                    preset.name === 'Rainbow'
                      ? 'conic-gradient(#ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)'
                      : preset.hex,
                  boxShadow: `0 0 14px ${preset.hex}44`,
                }}
              />
              <span className="text-[11px] font-medium text-slate-200">{preset.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
