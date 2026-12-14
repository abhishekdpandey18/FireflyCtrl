import React, { useRef, useState } from 'react';
import {
  MousePointer2,
  Paintbrush,
  Eraser,
  Pipette,
  PaintBucket,
  FlipHorizontal2,
  FlipVertical2,
  Crosshair,
  CheckSquare,
  Shuffle,
  XCircle,
  RotateCcw,
  Wand2,
  Camera,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Contrast,
  Sun,
  Search,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas, KeyboardInteractionMode } from '../components/KeyboardCanvas';
import {
  GK37_KEYS,
  GROUP_LABELS,
  KeyGroup,
  ROW_LABELS,
} from '../keyboard/layout';
import { PER_KEY_DESIGNS, generatePerKeyDesign } from '../effects/generators';
import {
  QUICK_KEY_ZONES,
  exportSvgToPng,
  findMirroredKeyId,
  flipPerKeyMap,
  floodFillSameColor,
  invertPerKeyColors,
  scalePerKeyBrightness,
  shiftPerKeyMap,
} from '../utils/colorTools';

export const KeyboardStudioPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    ledMapping,
    preferences,
    pushRecentColor,
    setCalibrationModalOpen,
    notify,
  } = useStudio();

  const [tool, setTool] = useState<KeyboardInteractionMode>('select');
  const [mirrorPaint, setMirrorPaint] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [brushColor, setBrushColor] = useState(staged.customHex || '#00E5FF');
  const [selectedDesign, setSelectedDesign] = useState(PER_KEY_DESIGNS[0]);
  const [keySearch, setKeySearch] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const calibratedCount = Object.keys(ledMapping).length;

  const paintSingleKey = (keyId: string, hex: string) => {
    const next = { ...staged.perKey, [keyId]: hex };
    if (mirrorPaint) {
      const m = findMirroredKeyId(keyId);
      if (m) next[m] = hex;
    }
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const eraseSingleKey = (keyId: string) => {
    const next = { ...staged.perKey };
    delete next[keyId];
    if (mirrorPaint) {
      const m = findMirroredKeyId(keyId);
      if (m) delete next[m];
    }
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const handleEyedrop = (_keyId: string, hex: string) => {
    setBrushColor(hex.toUpperCase());
    pushRecentColor(hex.toUpperCase());
    setTool('paint');
    notify(`Sampled colour ${hex.toUpperCase()} into Paint Brush.`, 'info');
  };

  const handleFloodFill = (keyId: string) => {
    const filled = floodFillSameColor(staged.perKey, keyId, brushColor);
    pushRecentColor(brushColor);
    updateStaged({ mode: 'per_key', perKey: filled });
  };

  const applyColorToSelected = (hex: string) => {
    if (selectedKeys.size === 0) {
      notify('Select one or more keys first (click, Ctrl+click, Shift+click, or drag).', 'info');
      return;
    }
    const next = { ...staged.perKey };
    selectedKeys.forEach((kid) => {
      next[kid] = hex;
    });
    pushRecentColor(hex);
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const eraseSelected = () => {
    if (selectedKeys.size === 0) return;
    const next = { ...staged.perKey };
    selectedKeys.forEach((kid) => delete next[kid]);
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const selectByRow = (row: number) => {
    setSelectedKeys(new Set(GK37_KEYS.filter((k) => k.row === row).map((k) => k.keyId)));
  };

  const selectByGroup = (group: KeyGroup) => {
    setSelectedKeys(new Set(GK37_KEYS.filter((k) => k.group === group).map((k) => k.keyId)));
  };

  const handleKeySearch = (q: string) => {
    setKeySearch(q);
    const clean = q.trim().toLowerCase();
    if (!clean) return;
    const matched = GK37_KEYS.filter(
      (k) => k.label.toLowerCase().includes(clean) || k.keyId.toLowerCase().includes(clean)
    ).map((k) => k.keyId);
    if (matched.length > 0) {
      setSelectedKeys(new Set(matched));
    }
  };

  const handleLoadDesign = (name: string) => {
    setSelectedDesign(name);
    const map = generatePerKeyDesign(name);
    updateStaged({ mode: 'per_key', perKey: map, activeThemeName: name });
    notify(`Loaded 87-key design "${name}" into preview.`, 'info');
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      await exportSvgToPng(svgRef.current, `firefly-gk37-${staged.activeThemeName.toLowerCase().replace(/\s+/g, '-')}.png`);
      notify('Exported high-resolution PNG snapshot of your GK-37 layout!', 'success');
    } catch {
      notify('Failed to export PNG snapshot.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Primary Creative Toolbar */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'select', label: 'Select', icon: MousePointer2 },
              { id: 'paint', label: 'Brush', icon: Paintbrush },
              { id: 'fill', label: 'Fill', icon: PaintBucket },
              { id: 'eyedropper', label: 'Pick', icon: Pipette },
              { id: 'erase', label: 'Eraser', icon: Eraser },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`studio-btn py-1.5 text-xs ${
                tool === id ? 'border-accent bg-accent/15 text-accent shadow-glow' : ''
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setMirrorPaint((m) => !m)}
            title="Mirror left/right brush strokes symmetrically"
            className={`studio-btn py-1.5 text-xs ${
              mirrorPaint ? 'border-accent bg-accent/15 text-accent' : ''
            }`}
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            <span>Mirror</span>
          </button>

          <button
            type="button"
            onClick={() => setCalibrationModalOpen(true)}
            className="studio-btn border-amber-500/40 bg-amber-500/10 py-1.5 text-xs text-amber-200 hover:bg-amber-500/20"
          >
            <Crosshair className="h-3.5 w-3.5 text-amber-400" />
            <span>Calibrate ({calibratedCount}/87)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-950 px-2.5 py-1.5 text-xs">
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrushColor(e.target.value.toUpperCase())}
              className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent"
            />
            <span className="font-mono text-[11px] text-slate-200">{brushColor}</span>
          </label>
          <button
            type="button"
            onClick={() => applyColorToSelected(brushColor)}
            className="studio-btn-accent py-1.5 text-xs"
          >
            Fill ({selectedKeys.size})
          </button>
          <button
            type="button"
            onClick={eraseSelected}
            disabled={selectedKeys.size === 0}
            className="studio-btn py-1.5 text-xs"
          >
            Erase
          </button>
          <button
            type="button"
            onClick={() => void handleExportPng()}
            title="Download high-res PNG snapshot of your RGB keyboard"
            className="studio-btn py-1.5 text-xs"
          >
            <Camera className="h-3.5 w-3.5 text-accent" /> PNG
          </button>
        </div>
      </div>

      {/* Main Interactive GK-37 Board */}
      <KeyboardCanvas
        svgExternalRef={svgRef}
        keyColors={staged.perKey}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        interactionMode={tool}
        activeColor={brushColor}
        mirrorPaint={mirrorPaint}
        onPaintKey={paintSingleKey}
        onEraseKey={eraseSingleKey}
        onEyedropKey={handleEyedrop}
        onFillKey={handleFloodFill}
        ledMapping={ledMapping}
        highContrast={preferences.highContrastLegends}
      />

      {/* Matrix Transform Strip */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
        <span className="font-semibold text-slate-400">Matrix Transforms:</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: flipPerKeyMap(staged.perKey, 'horizontal') })}
            className="studio-btn py-1 text-xs"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" /> Flip H
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: flipPerKeyMap(staged.perKey, 'vertical') })}
            className="studio-btn py-1 text-xs"
          >
            <FlipVertical2 className="h-3.5 w-3.5" /> Flip V
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, -1, 0) })}
            className="studio-btn px-2 py-1"
            title="Shift Left"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 1, 0) })}
            className="studio-btn px-2 py-1"
            title="Shift Right"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 0, -1) })}
            className="studio-btn px-2 py-1"
            title="Shift Up"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 0, 1) })}
            className="studio-btn px-2 py-1"
            title="Shift Down"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: invertPerKeyColors(staged.perKey) })}
            className="studio-btn py-1 text-xs"
          >
            <Contrast className="h-3.5 w-3.5" /> Invert
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: scalePerKeyBrightness(staged.perKey, 0.82) })}
            className="studio-btn py-1 text-xs"
          >
            <Sun className="h-3.5 w-3.5" /> -18%
          </button>
          <button
            type="button"
            onClick={() => updateStaged({ mode: 'per_key', perKey: scalePerKeyBrightness(staged.perKey, 1.2) })}
            className="studio-btn py-1 text-xs"
          >
            <Sun className="h-3.5 w-3.5 text-amber-300" /> +20%
          </button>
        </div>
      </div>

      {/* Bottom Panels: Selection Tools + 36 Art Designs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="studio-panel space-y-3.5 p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Selection & Gaming Zones</h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={keySearch}
                  onChange={(e) => handleKeySearch(e.target.value)}
                  placeholder="Find key..."
                  className="studio-input w-28 py-1 pl-7 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set(GK37_KEYS.map((k) => k.keyId)))}
                className="studio-btn py-1 text-xs"
              >
                <CheckSquare className="h-3.5 w-3.5" /> All
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = new Set<string>();
                  GK37_KEYS.forEach((k) => {
                    if (!selectedKeys.has(k.keyId)) next.add(k.keyId);
                  });
                  setSelectedKeys(next);
                }}
                className="studio-btn py-1 text-xs"
              >
                <Shuffle className="h-3.5 w-3.5" /> Invert
              </button>
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                className="studio-btn py-1 text-xs"
              >
                <XCircle className="h-3.5 w-3.5" /> Clear
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: {} })}
                className="studio-btn py-1 text-xs text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Wipe
              </button>
            </div>
          </div>

          {/* Gaming Zones */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400">Zones:</span>
            {Object.entries(QUICK_KEY_ZONES).map(([zone, keys]) => (
              <button
                key={zone}
                type="button"
                onClick={() => setSelectedKeys(new Set(keys))}
                className="rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/20"
              >
                {zone}
              </button>
            ))}
          </div>

          {/* Rows & Groups */}
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(ROW_LABELS).map(([row, label]) => (
              <button
                key={row}
                type="button"
                onClick={() => selectByRow(Number(row))}
                className="rounded-lg border border-slate-700/80 bg-obsidian-950 px-2.5 py-1 text-xs text-slate-300 hover:border-accent/60 hover:text-white"
              >
                {label}
              </button>
            ))}
            {(Object.entries(GROUP_LABELS) as Array<[KeyGroup, string]>).map(([group, label]) => (
              <button
                key={group}
                type="button"
                onClick={() => selectByGroup(group)}
                className="rounded-lg border border-slate-800 bg-obsidian-900 px-2.5 py-1 text-xs text-slate-400 hover:border-accent/60 hover:text-white"
              >
                {label}
              </button>
            ))}
          </div>

          {/* Quick Swatches */}
          <div className="flex flex-wrap gap-2 pt-1">
            {[...preferences.favoriteColors, ...preferences.recentColors]
              .filter((v, i, arr) => arr.indexOf(v) === i)
              .slice(0, 14)
              .map((hx) => (
                <button
                  key={hx}
                  type="button"
                  onClick={() => setBrushColor(hx)}
                  onDoubleClick={() => applyColorToSelected(hx)}
                  title={`${hx} (double-click to fill selected)`}
                  className={`h-6 w-6 rounded-lg border transition hover:scale-110 ${
                    brushColor.toUpperCase() === hx.toUpperCase()
                      ? 'border-white ring-2 ring-accent'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: hx }}
                />
              ))}
          </div>
        </div>

        {/* 36 Built-in Per-Key Designs */}
        <div className="studio-panel space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-bold text-white">36 Per-Key Art Designs</h3>
          </div>
          <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {PER_KEY_DESIGNS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => handleLoadDesign(name)}
                className={`truncate rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                  selectedDesign === name
                    ? 'border-accent bg-accent/15 font-semibold text-white'
                    : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
