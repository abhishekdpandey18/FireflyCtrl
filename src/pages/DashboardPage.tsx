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
  Power,
  Moon,
  Crosshair,
  Activity,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { ResizablePreviewShell } from '../components/ResizablePreviewShell';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { MODE_LABELS, ModeName } from '../hardware/protocol';
import { getFlashGuardStatusView } from '../hardware/writeManager';
import { QUICK_COLOR_PRESETS } from '../effects/presets';
import { DOM_CODE_TO_GK37 } from '../utils/colorTools';

const QUICK_MODES: ModeName[] = [
  'static',
  'wave',
  'wave_diagonal',
  'breathe',
  'reactive',
  'ripple',
  'raindrop',
  'swirl',
  'per_key',
];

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
    hasUnappliedChanges,
    flashStats,
    ledMapping,
    preferences,
    updatePreferences,
    refreshStatus,
    randomizeCohesiveTheme,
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
  const [lastKeyTested, setLastKeyTested] = useState<string | null>(null);
  const [keyPressCount, setKeyPressCount] = useState(0);

  useEffect(() => {
    if (preferences.reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!document.hidden) setPhase((p) => p + dt * (0.4 + staged.speed * 0.45));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [staged.speed, preferences.reducedMotion]);

  useEffect(() => {
    if (!keyTestEnabled) {
      setPressedKeys(new Set());
      return;
    }
    const down = (e: KeyboardEvent) => {
      const kid = DOM_CODE_TO_GK37[e.code];
      if (!kid) return;
      setPressedKeys((prev) => new Set(prev).add(kid));
      setLastKeyTested(kid);
      setKeyPressCount((c) => c + 1);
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

  // Estimate live 5V USB LED current draw (87 SMD RGB LEDs, ~4.5mA max per LED at full white)
  const estPowerMa = useMemo(() => {
    const vals = Object.values(previewColors);
    if (vals.length === 0 || activeRenderState.brightness === 0) return 38; // MCU idle ~38mA
    let channelSum = 0;
    for (const hx of vals) {
      const clean = hx.startsWith('#') ? hx.slice(1) : hx;
      if (clean.length !== 6) continue;
      const r = parseInt(clean.slice(0, 2), 16) || 0;
      const g = parseInt(clean.slice(2, 4), 16) || 0;
      const b = parseInt(clean.slice(4, 6), 16) || 0;
      channelSum += (r + g + b) / (255 * 3);
    }
    const ledMa = channelSum * 4.4 * (activeRenderState.brightness / 63);
    return Math.round(38 + ledMa);
  }, [previewColors, activeRenderState.brightness]);

  const fgStatus = getFlashGuardStatusView({
    connectionState,
    isSimulated,
    hasUnappliedChanges,
    flashStats,
  });
  const calibratedCount = Object.keys(ledMapping).length;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Compact Beginner Quick-Start Strip (single slim row when disconnected) */}
      {preferences.showBeginnerTips && connectionState !== 'connected' && (
        <div className="flex flex-shrink-0 items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-1.5 text-[11px]">
          <span className="truncate text-slate-200">
            <strong className="text-accent">Quick Start:</strong> 1. Connect GK-37 (or Simulator) → 2. Preview lighting below → 3. Click <strong>Apply</strong>.
          </span>
          <div className="flex flex-shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void connectSimulated()}
              className="rounded-lg border border-slate-700 bg-obsidian-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-accent"
            >
              Try Simulator
            </button>
            <button
              type="button"
              onClick={() => setDeviceModalOpen(true)}
              className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-obsidian-950"
            >
              Connect GK-37
            </button>
            <button
              type="button"
              onClick={() => updatePreferences({ showBeginnerTips: false })}
              title="Dismiss beginner tips"
              className="rounded-lg px-1.5 py-1 text-[11px] text-slate-400 hover:text-white"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Pinned Resizable Keyboard Preview */}
      <ResizablePreviewShell
        header={
          <>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white">Live Preview</span>
            <span className="rounded-full bg-obsidian-950 px-2 py-0.5 font-mono text-[10px] text-accent">
              {MODE_LABELS[activeRenderState.mode]}
            </span>
            <div className="flex rounded-lg border border-slate-800 bg-obsidian-950 p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setPreviewSource('staged')}
                className={`rounded px-2 py-0.5 font-semibold ${
                  previewSource === 'staged' ? 'bg-accent text-obsidian-950' : 'text-slate-400'
                }`}
              >
                Staged
              </button>
              <button
                type="button"
                disabled={!applied}
                onClick={() => setPreviewSource('hardware')}
                className={`rounded px-2 py-0.5 font-semibold disabled:opacity-35 ${
                  previewSource === 'hardware' ? 'bg-emerald-400 text-obsidian-950' : 'text-slate-400'
                }`}
              >
                Last HW
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setKeyTestEnabled((v) => !v)}
              className={`rounded-lg border px-2 py-1 text-[10px] font-semibold transition ${
                keyTestEnabled
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
              }`}
              title="Highlight keys as you type on your physical keyboard"
            >
              <Activity className="mr-1 inline h-3 w-3" />
              Key Test {keyTestEnabled ? `ON (${keyPressCount}${lastKeyTested ? ` • ${lastKeyTested}` : ''})` : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                updateStaged({
                  mode: 'static',
                  colorSlot: 'custom',
                  customHex: '#F59E0B',
                  palette: Array(7).fill('#F59E0B'),
                  brightness: 13,
                  activeThemeName: 'Night 20%',
                })
              }
              className="rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:border-amber-400/50"
            >
              <Moon className="mr-1 inline h-3 w-3" />
              Night
            </button>
            <button
              type="button"
              onClick={() => updateStaged({ brightness: 0, activeThemeName: 'Lights Off' })}
              className="rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-rose-400/50 hover:text-rose-300"
            >
              <Power className="mr-1 inline h-3 w-3" />
              Off
            </button>
          </div>
          </>
        }
      >
        {(heightPx) => (
          <KeyboardCanvas
            keyColors={previewColors}
            pressedKeys={pressedKeys}
            ledMapping={ledMapping}
            highContrast={preferences.highContrastLegends}
            interactive={false}
            maxHeightPx={heightPx}
          />
        )}
      </ResizablePreviewShell>

      {/* Bottom 12-Column Zero-Scroll Control Deck */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 overflow-hidden">
        {/* Col 1: Brightness, Speed & Hardware Modes */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between p-3 lg:col-span-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Sun className="h-3.5 w-3.5 text-accent" /> Brightness
              </span>
              <div className="flex items-center gap-1">
                {BRIGHTNESS_STOPS.map((st) => (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => updateStaged({ brightness: st.val })}
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] transition ${
                      Math.abs(staged.brightness - st.val) <= 2
                        ? 'bg-accent font-bold text-obsidian-950'
                        : 'bg-obsidian-950 text-slate-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="range"
              min={0}
              max={63}
              value={staged.brightness}
              onChange={(e) => updateStaged({ brightness: Number(e.target.value) }, false)}
              className="w-full"
            />

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1 text-slate-300">
                    <Gauge className="h-3 w-3 text-accent" /> Speed
                  </span>
                  <span className="font-mono text-white">{staged.speed}/7</span>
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
              <div>
                <div className="mb-1 text-[11px] text-slate-300">Direction</div>
                <div className="grid grid-cols-2 gap-1 rounded-lg bg-obsidian-950 p-0.5 text-[10px]">
                  {[0, 1].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateStaged({ direction: d })}
                      className={`rounded py-1 font-semibold ${
                        staged.direction === d
                          ? 'bg-accent text-obsidian-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {d === 0 ? 'Right →' : '← Left'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Firmware Mode Pills */}
          <div className="mt-2 border-t border-slate-800/80 pt-2">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Hardware Modes (MCU Native)
            </div>
            <div className="flex flex-wrap gap-1">
              {QUICK_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => updateStaged({ mode: m, activeThemeName: MODE_LABELS[m] })}
                  className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                    staged.mode === m
                      ? 'bg-accent text-obsidian-950'
                      : 'border border-slate-800 bg-obsidian-950 text-slate-300 hover:border-accent/50'
                  }`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Col 2: Quick Colour Swatches & Studio Shortcuts */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between p-3 lg:col-span-4">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 text-accent" /> 1-Click Colour Presets
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={randomizeCohesiveTheme}
                  className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300 hover:text-accent"
                >
                  Randomize
                </button>
                <button
                  type="button"
                  onClick={() => setNav('lighting')}
                  className="text-[10px] font-semibold text-accent hover:underline"
                >
                  Full Picker →
                </button>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {QUICK_COLOR_PRESETS.slice(0, 12).map((p) => (
                <button
                  key={p.name}
                  type="button"
                  title={p.name}
                  onClick={() => {
                    pushRecentColor(p.hex);
                    updateStaged({
                      mode: 'static',
                      colorSlot: 'custom',
                      customHex: p.hex,
                      palette: Array(7).fill(p.hex),
                      activeThemeName: p.name,
                    });
                  }}
                  className="group flex flex-col items-center gap-1 rounded-lg border border-slate-800 bg-obsidian-950 p-1.5 transition hover:border-white/40"
                >
                  <span className="h-4 w-full rounded" style={{ backgroundColor: p.hex }} />
                  <span className="w-full truncate text-center text-[9px] text-slate-400 group-hover:text-white">
                    {p.name.split(' ')[0]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1.5 border-t border-slate-800/80 pt-2">
            <button
              type="button"
              onClick={() => setNav('keyboard')}
              className="studio-btn justify-center py-1.5 text-[10px]"
            >
              <Keyboard className="h-3 w-3 text-accent" /> Per-Key
            </button>
            <button
              type="button"
              onClick={() => setNav('animation')}
              className="studio-btn justify-center py-1.5 text-[10px]"
            >
              <Film className="h-3 w-3 text-accent" /> Animate
            </button>
            <button
              type="button"
              onClick={() => setNav('effects')}
              className="studio-btn justify-center py-1.5 text-[10px]"
            >
              <Palette className="h-3 w-3 text-accent" /> Effects
            </button>
          </div>
        </div>

        {/* Col 3: Hardware & FlashGuard Telemetry */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between p-3 lg:col-span-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Cpu className="h-3.5 w-3.5 text-accent" /> Hardware Status
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  connectionState === 'connected'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {connectionState === 'connected'
                  ? isSimulated
                    ? 'Simulator'
                    : 'Connected'
                  : 'Offline'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[10px]">
              <div className="rounded-lg border border-white/[0.07] bg-[#080a10] p-2">
                <div className="text-slate-500">Firmware</div>
                <div className="tabular font-mono font-bold text-white">
                  {deviceStatus?.firmwareVersion?.replace(' (Simulated)', '') ?? '0x0401'}
                </div>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-[#080a10] p-2">
                <div className="text-slate-500">LED Map</div>
                <div className="tabular font-mono font-bold text-accent">{calibratedCount}/87</div>
              </div>
              <div className="rounded-lg border border-white/[0.07] bg-[#080a10] p-2" title="Estimated 5V USB current draw (MCU + 87 RGB LEDs)">
                <div className="text-slate-500">Est. Draw</div>
                <div className="tabular font-mono font-bold text-emerald-300">
                  {estPowerMa}mA
                </div>
              </div>
            </div>

            {/* FlashGuard Status */}
            <div className="rounded-lg border border-white/[0.07] bg-[#080a10] p-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="flex items-center gap-1 font-semibold text-slate-300">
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
                  FlashGuard
                </span>
                <span
                  className={`font-mono font-semibold ${
                    fgStatus.tone === 'rose'
                      ? 'text-rose-300'
                      : fgStatus.tone === 'amber'
                      ? 'text-amber-300'
                      : fgStatus.tone === 'accent'
                      ? 'text-accent'
                      : 'text-emerald-300'
                  }`}
                >
                  {fgStatus.badge}
                </span>
              </div>
              <div className="mt-1 truncate text-[10px] text-slate-400">
                {fgStatus.summary}
              </div>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setDeviceModalOpen(true)}
              className="studio-btn justify-center py-1.5 text-[10px]"
            >
              <Usb className="h-3 w-3 text-accent" /> Device
            </button>
            <button
              type="button"
              onClick={() => setCalibrationModalOpen(true)}
              className="studio-btn justify-center py-1.5 text-[10px]"
            >
              <Crosshair className="h-3 w-3 text-accent" /> Calibrate
            </button>
            {connectionState === 'connected' && (
              <button
                type="button"
                onClick={() => void refreshStatus()}
                className="studio-btn col-span-2 justify-center py-1 text-[10px]"
              >
                Sync Hardware Status
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
