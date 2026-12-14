import React, { useState } from 'react';
import {
  MousePointer2,
  Paintbrush,
  Eraser,
  Crosshair,
  CheckSquare,
  Shuffle,
  XCircle,
  RotateCcw,
  Wand2,
  AlertTriangle,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas, KeyboardInteractionMode } from '../components/KeyboardCanvas';
import {
  GK37_KEYS,
  GK37_KEY_MAP,
  GROUP_LABELS,
  KeyGroup,
  ROW_LABELS,
} from '../keyboard/layout';
import { PER_KEY_DESIGNS, generatePerKeyDesign } from '../effects/generators';

export const KeyboardStudioPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    ledMapping,
    setKeyLedIndex,
    clearKeyLedIndex,
    preferences,
    pushRecentColor,
    notify,
  } = useStudio();

  const [tool, setTool] = useState<KeyboardInteractionMode>('select');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [brushColor, setBrushColor] = useState(staged.customHex || '#00E5FF');
  const [selectedDesign, setSelectedDesign] = useState(PER_KEY_DESIGNS[0]);
  const [calKeyId, setCalKeyId] = useState<string | null>(null);
  const [calIndexInput, setCalIndexInput] = useState('0');

  const calibratedCount = Object.keys(ledMapping).length;

  const paintSingleKey = (keyId: string, hex: string) => {
    updateStaged({
      mode: 'per_key',
      perKey: { ...staged.perKey, [keyId]: hex },
    });
  };

  const eraseSingleKey = (keyId: string) => {
    const next = { ...staged.perKey };
    delete next[keyId];
    updateStaged({ mode: 'per_key', perKey: next });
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

  const selectAll = () => setSelectedKeys(new Set(GK37_KEYS.map((k) => k.keyId)));
  const clearSelection = () => setSelectedKeys(new Set());
  const invertSelection = () => {
    const next = new Set<string>();
    GK37_KEYS.forEach((k) => {
      if (!selectedKeys.has(k.keyId)) next.add(k.keyId);
    });
    setSelectedKeys(next);
  };

  const handleLoadDesign = (name: string) => {
    setSelectedDesign(name);
    const map = generatePerKeyDesign(name);
    updateStaged({
      mode: 'per_key',
      perKey: map,
      activeThemeName: name,
    });
    notify(`Loaded 87-key design "${name}" into preview.`, 'info');
  };

  const handleCalibrateClick = (keyId: string) => {
    setCalKeyId(keyId);
    const existing = ledMapping[keyId];
    setCalIndexInput(existing !== undefined ? String(existing) : '0');
  };

  const saveCalibration = () => {
    if (!calKeyId) return;
    const idx = Number(calIndexInput);
    if (!Number.isInteger(idx) || idx < 0 || idx > 127) {
      notify('LED index must be an integer between 0 and 127.', 'error');
      return;
    }
    setKeyLedIndex(calKeyId, idx);
    notify(`Mapped ${calKeyId} → Hardware LED #${idx}.`, 'success');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'select', label: 'Select', icon: MousePointer2 },
              { id: 'paint', label: 'Paint Brush', icon: Paintbrush },
              { id: 'erase', label: 'Eraser', icon: Eraser },
              { id: 'calibrate', label: 'LED Calibration', icon: Crosshair },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={`studio-btn text-xs ${
                tool === id ? 'border-accent bg-accent/15 text-accent shadow-glow' : ''
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Active brush colour */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-950 px-2.5 py-1.5 text-xs">
            <span className="text-slate-400">Colour</span>
            <input
              type="color"
              value={brushColor}
              onChange={(e) => setBrushColor(e.target.value.toUpperCase())}
              className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent"
            />
            <span className="font-mono text-[11px] text-slate-200">{brushColor}</span>
          </label>
          <button
            type="button"
            onClick={() => applyColorToSelected(brushColor)}
            className="studio-btn-accent py-1.5 text-xs"
          >
            Fill Selected ({selectedKeys.size})
          </button>
          <button
            type="button"
            onClick={eraseSelected}
            disabled={selectedKeys.size === 0}
            className="studio-btn py-1.5 text-xs"
          >
            Erase Selected
          </button>
        </div>
      </div>

      {/* Main Interactive GK-37 Board */}
      <KeyboardCanvas
        keyColors={staged.perKey}
        selectedKeys={selectedKeys}
        onSelectionChange={setSelectedKeys}
        interactionMode={tool}
        activeColor={brushColor}
        onPaintKey={paintSingleKey}
        onEraseKey={eraseSingleKey}
        onCalibrateKey={handleCalibrateClick}
        ledMapping={ledMapping}
        showCalibrationBadges={tool === 'calibrate'}
      />

      {/* Calibration Banner when active */}
      {tool === 'calibrate' && (
        <div className="studio-panel border-amber-500/40 bg-amber-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-amber-200">
                  Hardware LED Index Calibration ({calibratedCount} / 87 mapped)
                </h3>
                <p className="mt-0.5 text-xs text-amber-200/80">
                  Visual key positions are kept strictly separate from Holtek LED indices (0..127). Click any key above to assign its verified hardware LED index. Uncalibrated keys are safely skipped on upload.
                </p>
              </div>
            </div>

            {calKeyId && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-950 p-2.5">
                <span className="text-xs font-semibold text-white">
                  Key: <span className="font-mono text-accent">{GK37_KEY_MAP[calKeyId]?.label ?? calKeyId}</span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={127}
                  value={calIndexInput}
                  onChange={(e) => setCalIndexInput(e.target.value)}
                  className="studio-input w-20 font-mono text-xs"
                />
                <button type="button" onClick={saveCalibration} className="studio-btn-accent py-1.5 text-xs">
                  Save Index
                </button>
                <button
                  type="button"
                  onClick={() => clearKeyLedIndex(calKeyId)}
                  className="studio-btn py-1.5 text-xs"
                >
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Bottom Panels: Selection Tools + 36 Art Designs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Selection Tools */}
        <div className="studio-panel space-y-4 p-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Selection Tools</h3>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={selectAll} className="studio-btn py-1 text-xs">
                <CheckSquare className="h-3.5 w-3.5" /> All
              </button>
              <button type="button" onClick={invertSelection} className="studio-btn py-1 text-xs">
                <Shuffle className="h-3.5 w-3.5" /> Invert
              </button>
              <button type="button" onClick={clearSelection} className="studio-btn py-1 text-xs">
                <XCircle className="h-3.5 w-3.5" /> Clear
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: {} })}
                className="studio-btn py-1 text-xs text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Clear Board
              </button>
            </div>
          </div>

          {/* Row Selection */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Select by Row
            </div>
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
            </div>
          </div>

          {/* Group Selection */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Select by Key Group
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.entries(GROUP_LABELS) as Array<[KeyGroup, string]>).map(([group, label]) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => selectByGroup(group)}
                  className="rounded-lg border border-slate-700/80 bg-obsidian-950 px-2.5 py-1 text-xs text-slate-300 hover:border-accent/60 hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Palette Swatches */}
          <div>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Quick Swatches (Click to pick, Double-click to fill selected)
            </div>
            <div className="flex flex-wrap gap-2">
              {[...preferences.favoriteColors, ...preferences.recentColors]
                .filter((v, i, arr) => arr.indexOf(v) === i)
                .slice(0, 14)
                .map((hx) => (
                  <button
                    key={hx}
                    type="button"
                    onClick={() => setBrushColor(hx)}
                    onDoubleClick={() => applyColorToSelected(hx)}
                    title={hx}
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
        </div>

        {/* 36 Built-in Per-Key Designs */}
        <div className="studio-panel space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-accent" />
            <h3 className="text-sm font-bold text-white">36 Per-Key Art Designs</h3>
          </div>
          <p className="text-xs text-slate-400">
            Mathematically mapped to the exact 87-key CB-GK-37 physical layout.
          </p>
          <select
            value={selectedDesign}
            onChange={(e) => handleLoadDesign(e.target.value)}
            className="studio-input w-full text-xs"
          >
            {PER_KEY_DESIGNS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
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
