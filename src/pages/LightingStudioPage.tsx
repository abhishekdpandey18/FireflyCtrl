import React, { useMemo, useState } from 'react';
import { Palette, Layers, Sparkles, Wand2, Heart } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { hexToHsv, hsvToHex } from '../utils/colorTools';
import { ColorWheel } from '../components/ColorWheel';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { ResizablePreviewShell } from '../components/ResizablePreviewShell';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { applyGradientToKeys } from '../effects/generators';
import { QUICK_COLOR_PRESETS } from '../effects/presets';
import { COLOR_SLOTS, ColorSlotName, MODE_LABELS, ModeName } from '../hardware/protocol';
import { COLOR_TEMP_PRESETS, GRADIENT_PRESETS, HarmonyKind, generateHarmonyPalette, rgb8To6BitPreview } from '../utils/colorTools';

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
  { id: 'complementary', label: 'Comp' },
  { id: 'analogous', label: 'Analogous' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'split_complementary', label: 'Split' },
  { id: 'monochromatic', label: 'Mono' },
];

export const LightingStudioPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    preferences,
    ledMapping,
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
      pushRecentColor(activeColor);
      const nextPal = [...staged.palette];
      nextPal[6] = activeColor;
      updateStaged({
        mode: 'static',
        colorSlot: 'custom',
        customHex: activeColor,
        palette: nextPal,
        activeThemeName: `Solid ${activeColor}`,
      });
    }
  };

  const applyGradient = (
    stops: [string, string, string] = [gradStart, gradMid, gradEnd],
    angle = gradAngle
  ) => {
    const targetIds = selectedKeys.size > 0 ? Array.from(selectedKeys) : undefined;
    const painted = applyGradientToKeys(stops, angle, targetIds);
    updateStaged({
      mode: 'per_key',
      perKey: targetIds ? { ...staged.perKey, ...painted } : painted,
      activeThemeName: 'Custom Gradient',
    });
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

  const isFav = preferences.favoriteColors.includes(activeColor.toUpperCase());
  const hw6 = useMemo(() => rgb8To6BitPreview(activeColor), [activeColor]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Pinned Resizable Keyboard Preview */}
      <ResizablePreviewShell
        header={
          <>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white">Lighting Preview</span>
            {selectedKeys.size > 0 && (
              <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[10px] text-accent">
                {selectedKeys.size} selected
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <select
              value={staged.mode}
              onChange={(e) => updateStaged({ mode: e.target.value as ModeName })}
              className="studio-input py-1 text-[11px]"
            >
              {HARDWARE_MODES.map((m) => (
                <option key={m} value={m}>
                  HW: {MODE_LABELS[m]}
                </option>
              ))}
              <option value="per_key">Per-Key Static</option>
            </select>
            <select
              value={staged.colorSlot}
              onChange={(e) => updateStaged({ colorSlot: e.target.value as ColorSlotName })}
              className="studio-input py-1 text-[11px]"
            >
              {(Object.keys(COLOR_SLOTS) as ColorSlotName[]).map((slot) => (
                <option key={slot} value={slot}>
                  Slot: {slot}
                </option>
              ))}
            </select>
            {selectedKeys.size > 0 && (
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                className="studio-btn px-2 py-1 text-[10px]"
              >
                Clear Sel
              </button>
            )}
          </div>
          </>
        }
      >
        {(heightPx) => (
          <KeyboardCanvas
            keyColors={previewColors}
            selectedKeys={selectedKeys}
            onSelectionChange={setSelectedKeys}
            ledMapping={ledMapping}
            highContrast={preferences.highContrastLegends}
            maxHeightPx={heightPx}
          />
        )}
      </ResizablePreviewShell>

      {/* Bottom 3-Column Zero-Scroll Control Deck */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 overflow-hidden">
        {/* Col 1: Colour Wheel + HEX + Actions */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between overflow-y-auto p-3 lg:col-span-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Palette className="h-3.5 w-3.5 text-accent" /> Colour Picker (Slot {activeSlot + 1})
            </span>
            <button
              type="button"
              onClick={() => toggleFavoriteColor(activeColor.toUpperCase())}
              className="rounded-lg p-1 text-slate-400 hover:text-rose-400"
              title="Toggle Favourite Colour"
            >
              <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
            </button>
          </div>

          <div className="my-1 flex flex-col gap-2">
            <ColorWheel
              value={activeColor}
              onChange={handleWheelChange}
              recentColors={preferences.recentColors}
              favoriteColors={preferences.favoriteColors}
              onToggleFavorite={toggleFavoriteColor}
              onCommitColor={pushRecentColor}
            />
            {(() => {
              const [hDeg, sPct, vPct] = hexToHsv(activeColor);
              return (
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-white/[0.06] bg-obsidian-950/70 px-2 py-1.5 text-[9.5px]">
                  {(
                    [
                      ['H', hDeg, 360, '°', (v: number) => handleWheelChange(hsvToHex(v, sPct, vPct))],
                      ['S', sPct, 100, '%', (v: number) => handleWheelChange(hsvToHex(hDeg, v, vPct))],
                      ['V', vPct, 100, '%', (v: number) => handleWheelChange(hsvToHex(hDeg, sPct, v))],
                    ] as const
                  ).map(([lbl, val, max, unit, fn]) => (
                    <label key={lbl} className="flex flex-col gap-0.5">
                      <span className="flex justify-between font-mono text-slate-400">
                        <span>{lbl}</span>
                        <span className="tabular text-slate-300">{val}{unit}</span>
                      </span>
                      <input
                        type="range"
                        aria-label={`HSV ${lbl}`}
                        min={0}
                        max={max}
                        value={val}
                        onChange={(e) => fn(Number(e.target.value))}
                        className="w-full"
                      />
                    </label>
                  ))}
                </div>
              );
            })()}
            <button
              type="button"
              onClick={applyColorToSelectedOrAll}
              className="studio-btn-accent justify-center py-1.5 text-[11px]"
            >
              {selectedKeys.size > 0 ? `Paint ${selectedKeys.size} Keys` : 'Apply to Whole Board'}
            </button>
          </div>
        </div>

        {/* Col 2: 7-Slot Hardware Palette (0x30) + Color Harmony Generator */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between p-3 lg:col-span-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Layers className="h-3.5 w-3.5 text-accent" /> 7-Slot HW Palette (0x30)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateStaged({ palette: [...staged.palette.slice(1), staged.palette[0]] })}
                  className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                  title="Rotate Palette Left"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => updateStaged({ palette: [staged.palette[6], ...staged.palette.slice(0, 6)] })}
                  className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                  title="Rotate Palette Right"
                >
                  →
                </button>
                <button
                  type="button"
                  onClick={() => updateStaged({ palette: [...staged.palette].reverse() })}
                  className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[9px] text-slate-300 hover:text-white"
                  title="Reverse Palette"
                >
                  ⇄
                </button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {staged.palette.map((hx, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlot(idx)}
                  className={`flex flex-col items-center gap-1 rounded-lg border p-1 transition ${
                    activeSlot === idx
                      ? 'border-white bg-obsidian-800 ring-1 ring-accent'
                      : 'border-slate-800 bg-obsidian-950 hover:border-slate-600'
                  }`}
                >
                  <span className="h-7 w-full rounded" style={{ backgroundColor: hx }} />
                  <span className="font-mono text-[9px] text-slate-400">#{idx + 1}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Colour Presets */}
          <div className="border-t border-slate-800/80 pt-2">
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="font-semibold uppercase text-slate-500">Swatches &amp; Color Temp</span>
              <span className="font-mono text-[9px] text-slate-400">
                6-bit HW: ({hw6.r6}, {hw6.g6}, {hw6.b6})
              </span>
            </div>
            <div className="mb-1.5 flex gap-1">
              {COLOR_TEMP_PRESETS.map((ct) => (
                <button
                  key={ct.kelvin}
                  type="button"
                  onClick={() => handleWheelChange(ct.hex)}
                  className="flex flex-1 items-center justify-center gap-1 rounded border border-slate-800 bg-obsidian-950 py-0.5 text-[9px] text-slate-300 hover:border-white/40"
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: ct.hex }} />
                  {ct.kelvin}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_COLOR_PRESETS.slice(0, 12).map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  onClick={() => handleWheelChange(c.hex)}
                  className="h-5 w-5 rounded-full border border-white/20 transition hover:scale-110"
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          {/* Auto Color Harmony Generator */}
          <div className="space-y-2 border-t border-slate-800/80 pt-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[11px] font-bold text-white">
                <Wand2 className="h-3 w-3 text-accent" /> Color Harmony
              </span>
              <button
                type="button"
                onClick={() => {
                  updateStaged({ palette: harmonyPalette, activeThemeName: `Harmony (${harmonyKind})` });
                  notify('Pushed harmony colours to 7-slot hardware palette.', 'info');
                }}
                className="rounded-lg bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent hover:bg-accent hover:text-obsidian-950"
              >
                Push to 7-Slot
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {HARMONIES.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setHarmonyKind(h.id)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                    harmonyKind === h.id
                      ? 'bg-accent text-obsidian-950'
                      : 'bg-obsidian-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {harmonyPalette.map((hx, idx) => (
                <span
                  key={`${hx}_${idx}`}
                  className="h-5 flex-1 rounded border border-white/15"
                  style={{ backgroundColor: hx }}
                  title={hx}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Col 3: Gradient Editor + 10 Gradient Presets */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between p-3 lg:col-span-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 text-accent" /> Gradient Studio
              </span>
              <button
                type="button"
                onClick={() => applyGradient()}
                className="rounded-lg bg-accent px-2.5 py-1 text-[10px] font-bold text-obsidian-950"
              >
                Apply Gradient
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="color"
                value={gradStart}
                onChange={(e) => setGradStart(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded bg-transparent"
              />
              <input
                type="color"
                value={gradMid}
                onChange={(e) => setGradMid(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded bg-transparent"
              />
              <input
                type="color"
                value={gradEnd}
                onChange={(e) => setGradEnd(e.target.value)}
                className="h-6 w-8 cursor-pointer rounded bg-transparent"
              />
              <div className="flex flex-1 items-center gap-1.5 text-[10px] text-slate-400">
                <span>Angle</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={gradAngle}
                  onChange={(e) => setGradAngle(Number(e.target.value))}
                  className="w-full"
                />
                <span className="w-7 font-mono text-slate-200">{gradAngle}°</span>
              </div>
            </div>

            <div
              className="h-4 w-full rounded-lg border border-white/15"
              style={{
                background: `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradMid}, ${gradEnd})`,
              }}
            />
          </div>

          <div className="mt-2 min-h-0 flex-1 overflow-y-auto border-t border-slate-800/80 pt-2">
            <div className="mb-1 text-[10px] font-semibold uppercase text-slate-500">
              10 Instant Gradient Presets
            </div>
            <div className="grid grid-cols-2 gap-1.5">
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
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-1 text-left text-[10px] text-slate-300 transition hover:border-accent/60 hover:text-white"
                >
                  <span
                    className="h-3 w-7 flex-shrink-0 rounded"
                    style={{
                      background: `linear-gradient(90deg, ${gp.stops.join(', ')})`,
                    }}
                  />
                  <span className="truncate">{gp.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
