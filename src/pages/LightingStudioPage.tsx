import React, { useMemo, useState } from 'react';
import { Palette, Sliders, Layers, Sparkles, Wand2 } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { ColorWheel } from '../components/ColorWheel';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { applyGradientToKeys } from '../effects/generators';
import { QUICK_COLOR_PRESETS } from '../effects/presets';
import { COLOR_SLOTS, ColorSlotName, MODE_LABELS, ModeName } from '../hardware/protocol';
import { GRADIENT_PRESETS, HarmonyKind, generateHarmonyPalette } from '../utils/colorTools';

const HARDWARE_MODES: ModeName[] = [
  'static',
  'breathe',
  'fade',
  'reactive',
  'little_stars',
  'laser',
  'wave',
  'neon',
  'raindrop',
  'ripple',
  'wave_diagonal',
  'swirl',
];

const HARMONIES: Array<{ id: HarmonyKind; label: string }> = [
  { id: 'complementary', label: 'Complementary' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'split_complementary', label: 'Split-Comp' },
  { id: 'monochromatic', label: 'Monochrome' },
];

export const LightingStudioPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    preferences,
    pushRecentColor,
    toggleFavoriteColor,
    notify,
  } = useStudio();

  const [activeSlot, setActiveSlot] = useState<number>(6);
  const [harmonyKind, setHarmonyKind] = useState<HarmonyKind>('analogous');
  const [gradStart, setGradStart] = useState('#00E5FF');
  const [gradMid, setGradMid] = useState('#A855F7');
  const [gradEnd, setGradEnd] = useState('#FF007F');
  const [gradAngle, setGradAngle] = useState(0);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const activeColor = staged.palette[activeSlot] ?? staged.customHex;
  const harmonyPalette = useMemo(
    () => generateHarmonyPalette(activeColor, harmonyKind),
    [activeColor, harmonyKind]
  );

  const handleWheelChange = (hex: string) => {
    const nextPal = [...staged.palette];
    nextPal[activeSlot] = hex;
    updateStaged(
      {
        palette: nextPal,
        customHex: activeSlot === 6 ? hex : staged.customHex,
      },
      false
    );
  };

  const applySolidWholeBoard = (hex: string) => {
    pushRecentColor(hex);
    const nextPal = [...staged.palette];
    nextPal[6] = hex;
    updateStaged({
      mode: 'static',
      colorSlot: 'custom',
      customHex: hex,
      palette: nextPal,
      activeThemeName: `Solid ${hex}`,
    });
  };

  const applyColorToSelectedOrAll = () => {
    if (selectedKeys.size > 0) {
      const nextPerKey = { ...staged.perKey };
      selectedKeys.forEach((kid) => {
        nextPerKey[kid] = activeColor;
      });
      pushRecentColor(activeColor);
      updateStaged({ mode: 'per_key', perKey: nextPerKey });
      notify(`Painted ${selectedKeys.size} selected keys with ${activeColor}.`, 'info');
    } else {
      applySolidWholeBoard(activeColor);
      notify(`Staged solid ${activeColor} for entire keyboard.`, 'info');
    }
  };

  const applyGradient = (stops: [string, string, string] = [gradStart, gradMid, gradEnd], angle = gradAngle) => {
    const targetIds = selectedKeys.size > 0 ? Array.from(selectedKeys) : undefined;
    const painted = applyGradientToKeys(stops, angle, targetIds);
    updateStaged({
      mode: 'per_key',
      perKey: targetIds ? { ...staged.perKey, ...painted } : painted,
      activeThemeName: 'Custom Gradient',
    });
    notify(
      targetIds
        ? `Applied gradient to ${targetIds.length} selected keys.`
        : 'Applied gradient across all 87 keys.',
      'info'
    );
  };

  const previewColors = useMemo(
    () =>
      renderHardwareEffectFrame({
        modeName: staged.mode,
        phase: 0.4,
        brightness: staged.brightness,
        direction: staged.direction,
        colorSlot: staged.colorSlot,
        paletteHex: staged.palette,
        perKeyColors: staged.perKey,
      }),
    [staged]
  );

  return (
    <div className="space-y-5">
      <KeyboardCanvas
        keyColors={previewColors}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        interactionMode="select"
        highContrast={preferences.highContrastLegends}
        compact
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Colour Wheel + Color Harmony Generator */}
        <div className="studio-panel space-y-5 p-5 xl:col-span-6">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Palette className="h-4 w-4 text-accent" />
              Colour Picker & Swatches
            </h2>
            <button
              type="button"
              onClick={applyColorToSelectedOrAll}
              className="studio-btn-accent py-1.5 text-xs"
            >
              {selectedKeys.size > 0
                ? `Apply to ${selectedKeys.size} Selected`
                : 'Apply to Entire Keyboard'}
            </button>
          </div>

          <ColorWheel
            value={activeColor}
            onChange={handleWheelChange}
            recentColors={preferences.recentColors}
            favoriteColors={preferences.favoriteColors}
            onToggleFavorite={toggleFavoriteColor}
            onCommitColor={pushRecentColor}
          />

          {/* Auto Color Harmony Generator */}
          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Wand2 className="h-3.5 w-3.5 text-accent" />
                Auto Color Harmony (1-Click 7-Slot Palette)
              </span>
              <button
                type="button"
                onClick={() => {
                  updateStaged({ palette: harmonyPalette, colorSlot: 'rainbow' });
                  notify(`Loaded ${harmonyKind} harmony into 7-slot hardware palette!`, 'success');
                }}
                className="rounded-lg bg-accent/15 px-2.5 py-1 text-[11px] font-semibold text-accent hover:bg-accent/25"
              >
                Push to 7-Slot Palette
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HARMONIES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHarmonyKind(h.id)}
                  className={`rounded-lg px-2 py-1 text-[11px] transition ${
                    harmonyKind === h.id
                      ? 'bg-accent text-obsidian-950 font-semibold'
                      : 'border border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {harmonyPalette.map((hx, i) => (
                <button
                  key={`${hx}_${i}`}
                  type="button"
                  onClick={() => handleWheelChange(hx)}
                  title={`Click to pick ${hx}`}
                  className="h-6 rounded-lg border border-white/15 transition hover:scale-105"
                  style={{ backgroundColor: hx }}
                />
              ))}
            </div>
          </div>

          {/* Quick One-Click Presets */}
          <div className="border-t border-slate-800 pt-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              One-Click Preset Colours
            </div>
            <div className="flex flex-wrap gap-2">
              {QUICK_COLOR_PRESETS.filter((p) => p.mode === 'static').map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => applySolidWholeBoard(p.hex)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-obsidian-950 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-accent/60"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white/20"
                    style={{ backgroundColor: p.hex }}
                  />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: 7-Slot Palette + Mode Controls + Gradient Presets */}
        <div className="space-y-5 xl:col-span-6">
          <div className="studio-panel space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="h-4 w-4 text-accent" />
                7-Slot Hardware Palette (Command 0x30)
              </h3>
              <span className="font-mono text-[11px] text-slate-400">
                Editing Slot {activeSlot + 1}
              </span>
            </div>
            <div className="grid grid-cols-7 gap-2">
              {staged.palette.map((hx, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 transition ${
                    activeSlot === idx
                      ? 'border-accent bg-accent/10 shadow-glow'
                      : 'border-slate-800 bg-obsidian-950 hover:border-slate-600'
                  }`}
                >
                  <span
                    className="h-7 w-full rounded-lg border border-white/15"
                    style={{ backgroundColor: hx }}
                  />
                  <span className="font-mono text-[10px] text-slate-400">
                    {idx === 6 ? 'Custom' : `S${idx + 1}`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="studio-panel space-y-4 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Sliders className="h-4 w-4 text-accent" />
              Firmware Effect Parameters
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Firmware Mode</label>
                <select
                  value={staged.mode === 'per_key' ? 'static' : staged.mode}
                  onChange={(e) => updateStaged({ mode: e.target.value as ModeName })}
                  className="studio-input w-full text-xs"
                >
                  {HARDWARE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {MODE_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Colour Slot</label>
                <select
                  value={staged.colorSlot}
                  onChange={(e) => updateStaged({ colorSlot: e.target.value as ColorSlotName })}
                  className="studio-input w-full text-xs"
                >
                  {Object.keys(COLOR_SLOTS).map((slot) => (
                    <option key={slot} value={slot}>
                      {slot.charAt(0).toUpperCase() + slot.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-400">
                  <span>Brightness</span>
                  <span className="font-mono">{Math.round((staged.brightness / 63) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={63}
                  value={staged.brightness}
                  onChange={(e) => updateStaged({ brightness: Number(e.target.value) }, false)}
                  className="w-full"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-400">
                  <span>Speed</span>
                  <span className="font-mono">{staged.speed}/7</span>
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
                <div className="mb-1 text-xs text-slate-400">Direction</div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateStaged({ direction: 0 })}
                    className={`flex-1 rounded-lg border py-1 text-xs ${
                      staged.direction === 0
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-slate-700 bg-obsidian-950 text-slate-400'
                    }`}
                  >
                    Forward
                  </button>
                  <button
                    type="button"
                    disabled={staged.mode === 'swirl'}
                    onClick={() => updateStaged({ direction: 1 })}
                    className={`flex-1 rounded-lg border py-1 text-xs disabled:opacity-40 ${
                      staged.direction === 1
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-slate-700 bg-obsidian-950 text-slate-400'
                    }`}
                  >
                    Reverse
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Gradient Editor + 10 Presets */}
          <div className="studio-panel space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="h-4 w-4 text-accent" />
                Gradient Editor & 10 Presets
              </h3>
              <button type="button" onClick={() => applyGradient()} className="studio-btn-accent py-1 text-xs">
                Apply Gradient
              </button>
            </div>
            <div
              className="h-7 w-full rounded-xl border border-white/15"
              style={{
                background: `linear-gradient(${gradAngle + 90}deg, ${gradStart}, ${gradMid}, ${gradEnd})`,
              }}
            />
            <div className="grid grid-cols-4 items-center gap-2">
              {[
                { label: 'Start', val: gradStart, set: setGradStart },
                { label: 'Mid', val: gradMid, set: setGradMid },
                { label: 'End', val: gradEnd, set: setGradEnd },
              ].map((s) => (
                <label
                  key={s.label}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-1 text-[11px]"
                >
                  <input
                    type="color"
                    value={s.val}
                    onChange={(e) => s.set(e.target.value.toUpperCase())}
                    className="h-4 w-5 cursor-pointer bg-transparent"
                  />
                  <span className="text-slate-400">{s.label}</span>
                </label>
              ))}
              <div>
                <div className="text-[10px] text-slate-400">Angle {gradAngle}°</div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={gradAngle}
                  onChange={(e) => setGradAngle(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {GRADIENT_PRESETS.map((gp) => (
                <button
                  key={gp.name}
                  type="button"
                  onClick={() => {
                    setGradStart(gp.stops[0]);
                    setGradMid(gp.stops[1]);
                    setGradEnd(gp.stops[2]);
                    setGradAngle(gp.angle);
                    applyGradient(gp.stops, gp.angle);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-1 text-[11px] text-slate-300 hover:border-accent/60 hover:text-white"
                >
                  <span
                    className="h-3 w-5 rounded"
                    style={{
                      background: `linear-gradient(90deg, ${gp.stops[0]}, ${gp.stops[1]}, ${gp.stops[2]})`,
                    }}
                  />
                  {gp.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
