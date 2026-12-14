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
  Power,
  Moon,
  Crosshair,
  Activity,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { MODE_LABELS, ModeName } from '../hardware/protocol';
import { QUICK_COLOR_PRESETS } from '../effects/presets';
import { DOM_CODE_TO_GK37 } from '../utils/colorTools';

const QUICK_MODES: ModeName[] = ['static', 'wave', 'breathe', 'reactive', 'ripple', 'swirl', 'per_key'];
const BRIGHTNESS_STOPS = [
  { label: 'Off', val: 0 },
  { label: '25%', val: 16 },
  { label: '50%', val: 32 },
  { label: '75%', val: 48 },
  { label: '100%', val: 63 },
];

export const DashboardPage: React.FC = () => {
  const {
    staged,
    applied,
    updateStaged,
    connectionState,
    isSimulated,
    deviceStatus,
    flashStats,
    lastSyncAt,
    preferences,
    setNav,
    setDeviceModalOpen,
    setCalibrationModalOpen,
    connectSimulated,
    pushRecentColor,
  } = useStudio();

  const [phase, setPhase] = useState(0);
  const [previewSource, setPreviewSource] = useState<'staged' | 'hardware'>('staged');
  const [keyTestEnabled, setKeyTestEnabled] = useState(false);
  const [pressedKeys, setPressedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (preferences.reducedMotion) return;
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
  }, [staged.speed, preferences.reducedMotion]);

  // Live Physical Keypress Visualizer
  useEffect(() => {
    if (!keyTestEnabled) {
      setPressedKeys(new Set());
      return;
    }
    const down = (e: KeyboardEvent) => {
      const kid = DOM_CODE_TO_GK37[e.code];
      if (!kid) return;
      setPressedKeys((prev) => new Set(prev).add(kid));
    };
    const up = (e: KeyboardEvent) => {
      const kid = DOM_CODE_TO_GK37[e.code];
      if (!kid) return;
      setPressedKeys((prev) => {
        const next = new Set(prev);
        next.delete(kid);
        return next;
      });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [keyTestEnabled]);

  const activeRenderState = previewSource === 'hardware' && applied ? applied : staged;

  const previewColors = useMemo(
    () =>
      renderHardwareEffectFrame({
        modeName: activeRenderState.mode,
        phase,
        brightness: activeRenderState.brightness,
        direction: activeRenderState.direction,
        colorSlot: activeRenderState.colorSlot,
        paletteHex: activeRenderState.palette,
        perKeyColors: activeRenderState.perKey,
      }),
    [activeRenderState, phase]
  );

  const flashPct = Math.min(100, (flashStats.writesLastHour / flashStats.maxWritesPerHour) * 100);
  const remainingWrites = Math.max(0, flashStats.maxWritesPerHour - flashStats.writesLastHour);

  return (
    <div className="space-y-5">
      {/* Beginner 3-Step Quick Start Banner (when disconnected & tips enabled) */}
      {preferences.showBeginnerTips && connectionState !== 'connected' && (
        <div className="studio-panel flex flex-wrap items-center justify-between gap-4 border-accent/35 bg-gradient-to-r from-accent/10 via-obsidian-900 to-obsidian-900 p-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full bg-accent px-2.5 py-0.5 font-bold text-obsidian-950">
              GET STARTED
            </span>
            <span className="text-slate-200">
              <strong>1.</strong> Connect your GK-37 (or Try Simulator) →{' '}
              <strong>2.</strong> Pick a theme or paint keys → <strong>3.</strong> Click{' '}
              <span className="text-accent">Apply</span>.
            </span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void connectSimulated()}
              className="studio-btn border-amber-500/40 bg-amber-500/10 py-1.5 text-xs text-amber-200"
            >
              <Cpu className="h-3.5 w-3.5" /> Try Simulator
            </button>
            <button
              type="button"
              onClick={() => setDeviceModalOpen(true)}
              className="studio-btn-accent py-1.5 text-xs"
            >
              <Usb className="h-3.5 w-3.5" /> Connect GK-37
            </button>
          </div>
        </div>
      )}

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
          <div className="mt-2.5 text-base font-bold text-white">Cosmic Byte Firefly GK-37</div>
          <div className="mt-1 font-mono text-xs text-slate-400">
            04D9:A1CD • FW {deviceStatus?.firmwareVersion ?? 'Not Probed'}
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
            <button
              type="button"
              onClick={() => setCalibrationModalOpen(true)}
              className="studio-btn py-1.5 text-xs"
              title="Guided LED Calibration Wizard"
            >
              <Crosshair className="h-3.5 w-3.5 text-accent" />
              Calibrate
            </button>
          </div>
        </div>

        {/* Active Theme & Power Quick Controls */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Active Theme
            </span>
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2.5 truncate text-base font-bold text-white">
            {staged.activeThemeName}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Mode: <span className="font-semibold text-accent">{MODE_LABELS[staged.mode]}</span>
          </div>
          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              onClick={() => updateStaged({ brightness: staged.brightness > 0 ? 0 : 56 })}
              className={`studio-btn flex-1 py-1 text-[11px] ${
                staged.brightness === 0 ? 'border-rose-500/50 bg-rose-500/15 text-rose-200' : ''
              }`}
            >
              <Power className="h-3 w-3" /> {staged.brightness === 0 ? 'Turn On' : 'Lights Off'}
            </button>
            <button
              type="button"
              onClick={() => updateStaged({ brightness: 13 })}
              className="studio-btn flex-1 py-1 text-[11px]"
            >
              <Moon className="h-3 w-3 text-amber-300" /> Night 20%
            </button>
          </div>
        </div>

        {/* Brightness & Speed with Quick Stops */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Output Controls
            </span>
            <Zap className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2.5 space-y-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-slate-300">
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
                onChange={(e) => updateStaged({ brightness: Number(e.target.value) }, false)}
                className="w-full"
              />
              <div className="mt-1 flex justify-between gap-1">
                {BRIGHTNESS_STOPS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => updateStaged({ brightness: s.val })}
                    className={`flex-1 rounded py-0.5 text-[10px] transition ${
                      Math.abs(staged.brightness - s.val) <= 2
                        ? 'bg-accent/20 font-semibold text-accent'
                        : 'bg-obsidian-950 text-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-0.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 text-slate-300">
                  <Gauge className="h-3.5 w-3.5 text-accent" /> Speed
                </span>
                <span className="font-mono text-slate-300">{staged.speed} / 7</span>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                value={staged.speed}
                onChange={(e) => updateStaged({ speed: Number(e.target.value) }, false)}
                className="w-full"
              />
            </div>
          </div>
        </div>

        {/* Flash Write Monitor & Forecast */}
        <div className="studio-panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              FlashGuard Budget
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-white">{remainingWrites}</span>
            <span className="text-xs text-slate-400">writes left this hour</span>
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
              ? `Synced at ${new Date(lastSyncAt).toLocaleTimeString()}`
              : 'Preview runs locally with 0 USB writes'}
          </div>
        </div>
      </div>

      {/* Live Keyboard Preview with Staged/Hardware Toggle & Keypress Tester */}
      <div className="studio-panel p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-white">Live Hardware Preview</h2>
            <div className="flex rounded-xl border border-slate-800 bg-obsidian-950 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewSource('staged')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  previewSource === 'staged' ? 'bg-accent text-obsidian-950' : 'text-slate-400'
                }`}
              >
                Staged Preview
              </button>
              <button
                type="button"
                disabled={!applied}
                onClick={() => setPreviewSource('hardware')}
                className={`rounded-lg px-2.5 py-1 font-semibold transition disabled:opacity-40 ${
                  previewSource === 'hardware' ? 'bg-emerald-400 text-obsidian-950' : 'text-slate-400'
                }`}
              >
                Last Applied HW
              </button>
            </div>
            <button
              type="button"
              onClick={() => setKeyTestEnabled((v) => !v)}
              className={`studio-btn py-1 text-[11px] ${
                keyTestEnabled ? 'border-accent bg-accent/15 text-accent' : ''
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              {keyTestEnabled ? 'Key Tester Active (Type!)' : 'Test Physical Keys'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setNav('lighting')} className="studio-btn py-1.5 text-xs">
              <Palette className="h-3.5 w-3.5 text-accent" /> Lighting
            </button>
            <button type="button" onClick={() => setNav('keyboard')} className="studio-btn py-1.5 text-xs">
              <Keyboard className="h-3.5 w-3.5 text-accent" /> Per-Key
            </button>
            <button type="button" onClick={() => setNav('animation')} className="studio-btn py-1.5 text-xs">
              <Film className="h-3.5 w-3.5 text-accent" /> Animation
            </button>
          </div>
        </div>

        <KeyboardCanvas
          keyColors={previewColors}
          pressedKeys={pressedKeys}
          highContrast={preferences.highContrastLegends}
          interactive={false}
        />

        {/* One-Click Firmware Mode Quick Bar */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Quick Mode:
          </span>
          {QUICK_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => updateStaged({ mode: m })}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                staged.mode === m
                  ? 'bg-accent text-obsidian-950 font-semibold'
                  : 'border border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
              }`}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {/* Quick Lighting Presets */}
      <div className="studio-panel p-5">
        <div className="mb-3">
          <h3 className="text-sm font-bold text-white">Quick Lighting Presets</h3>
          <p className="text-xs text-slate-400">One-click staging for instant solid colours or native rainbow wave.</p>
        </div>
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-9">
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
