import React, { useEffect, useRef, useState } from 'react';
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
import { ResizablePreviewShell } from '../components/ResizablePreviewShell';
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
  fillUnpaintedKeys,
  findMirroredKeyId,
  flipPerKeyMap,
  floodFillSameColor,
  invertPerKeyColors,
  adjustPerKeySaturation,
  scalePerKeyBrightness,
  shiftPerKeyHue,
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

  const [tool, setTool] = useState<KeyboardInteractionMode>('paint');
  const [mirrorPaint, setMirrorPaint] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [brushColor, setBrushColor] = useState(staged.customHex || '#00E5FF');
  const [keySearch, setKeySearch] = useState('');
  const [templateSearch, setTemplateSearch] = useState('');
  const svgRef = useRef<SVGSVGElement | null>(null);

  const calibratedCount = Object.keys(ledMapping).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === '1') setTool('select');
      else if (k === '2') setTool('paint');
      else if (k === '3') setTool('fill');
      else if (k === '4') setTool('eyedropper');
      else if (k === '5') setTool('erase');
      else if (k === 'm') setMirrorPaint((v) => !v);
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedKeys.size > 0) {
        const next = { ...staged.perKey };
        selectedKeys.forEach((kid) => delete next[kid]);
        updateStaged({ mode: 'per_key', perKey: next });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedKeys, staged.perKey, updateStaged]);

  const copyLayerJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(staged.perKey, null, 2));
      notify('Copied per-key colour layer JSON to clipboard.', 'success');
    } catch {
      notify('Clipboard blocked by browser.', 'error');
    }
  };

  const pasteLayerJson = async () => {
    try {
      const parsed = JSON.parse(await navigator.clipboard.readText()) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        updateStaged({ mode: 'per_key', perKey: parsed });
        notify('Pasted per-key colour layer from clipboard.', 'success');
      }
    } catch {
      notify('Clipboard does not contain a valid per-key JSON map.', 'error');
    }
  };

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
    notify(`Sampled ${hex.toUpperCase()} into Paint Brush.`, 'info');
  };

  const handleFill = (keyId: string) => {
    const next = floodFillSameColor(staged.perKey, keyId, brushColor);
    pushRecentColor(brushColor);
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const paintSelectedKeys = () => {
    if (selectedKeys.size === 0) return;
    const next = { ...staged.perKey };
    selectedKeys.forEach((kid) => {
      next[kid] = brushColor;
    });
    pushRecentColor(brushColor);
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const selectByRow = (rowIdx: number) => {
    setTool('select');
    setSelectedKeys(new Set(GK37_KEYS.filter((k) => k.row === rowIdx).map((k) => k.keyId)));
  };

  const selectByGroup = (grp: KeyGroup) => {
    setTool('select');
    setSelectedKeys(new Set(GK37_KEYS.filter((k) => k.group === grp).map((k) => k.keyId)));
  };

  const handleSearchKey = (q: string) => {
    setKeySearch(q);
    const trimmed = q.trim().toLowerCase();
    if (!trimmed) return;
    const matches = GK37_KEYS.filter(
      (k) => k.label.toLowerCase().includes(trimmed) || k.keyId.toLowerCase().includes(trimmed)
    ).map((k) => k.keyId);
    if (matches.length > 0) {
      setTool('select');
      setSelectedKeys(new Set(matches));
    }
  };

  const handleExportPng = async () => {
    if (!svgRef.current) return;
    try {
      await exportSvgToPng(svgRef.current, 'firefly-gk37-layout.png');
      notify('Exported 2× PNG snapshot of your GK-37 layout.', 'success');
    } catch {
      notify('Could not export PNG snapshot.', 'error');
    }
  };

  const TOOLS: Array<{
    id: KeyboardInteractionMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'select', label: 'Select', icon: MousePointer2 },
    { id: 'paint', label: 'Brush', icon: Paintbrush },
    { id: 'fill', label: 'Fill', icon: PaintBucket },
    { id: 'eyedropper', label: 'Pick', icon: Pipette },
    { id: 'erase', label: 'Erase', icon: Eraser },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Pinned Resizable Interactive Keyboard Canvas */}
      <ResizablePreviewShell
        header={
          <>
          <div className="flex flex-wrap items-center gap-1">
            {TOOLS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  tool === id
                    ? 'bg-accent text-obsidian-950'
                    : 'border border-slate-800 bg-obsidian-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                <Icon className="h-3 w-3" /> {label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setMirrorPaint((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                mirrorPaint
                  ? 'border-accent bg-accent/15 text-accent'
                  : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
              }`}
              title="Mirror left/right strokes symmetrically"
            >
              <FlipHorizontal2 className="h-3 w-3" /> Symmetry
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-0.5 text-[11px]">
              <input
                type="color"
                value={brushColor}
                onChange={(e) => setBrushColor(e.target.value.toUpperCase())}
                className="h-5 w-6 cursor-pointer rounded bg-transparent"
              />
              <span className="font-mono text-[10px] text-slate-200">{brushColor}</span>
            </label>
            {selectedKeys.size > 0 && (
              <button
                type="button"
                onClick={paintSelectedKeys}
                className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-bold text-obsidian-950"
              >
                Paint {selectedKeys.size} Selected
              </button>
            )}
            <button
              type="button"
              onClick={() => setCalibrationModalOpen(true)}
              className="studio-btn px-2 py-1 text-[11px]"
            >
              <Crosshair className="h-3 w-3 text-accent" /> Calibrate ({calibratedCount}/87)
            </button>
            <button
              type="button"
              onClick={() => void handleExportPng()}
              className="studio-btn px-2 py-1 text-[11px]"
              title="Export 2× PNG Snapshot"
            >
              <Camera className="h-3 w-3 text-accent" /> PNG
            </button>
          </div>
          </>
        }
      >
        {(heightPx) => (
          <KeyboardCanvas
            keyColors={staged.perKey}
            selectedKeys={selectedKeys}
            onSelectionChange={setSelectedKeys}
            interactionMode={tool}
            activeColor={brushColor}
            mirrorPaint={mirrorPaint}
            onPaintKey={paintSingleKey}
            onEraseKey={eraseSingleKey}
            onEyedropKey={handleEyedrop}
            onFillKey={handleFill}
            ledMapping={ledMapping}
            showCalibrationBadges={tool === 'calibrate'}
            highContrast={preferences.highContrastLegends}
            maxHeightPx={heightPx}
            svgExternalRef={svgRef}
          />
        )}
      </ResizablePreviewShell>

      {/* Bottom 12-Column Zero-Scroll Control Deck */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 overflow-hidden">
        {/* Col 1: Quick Selection, Gaming Zones & Matrix Transforms */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col justify-between gap-2 p-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 text-[10px] font-bold uppercase text-slate-500">Zones:</span>
              {Object.entries(QUICK_KEY_ZONES).map(([label, keys]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setTool('select');
                    setSelectedKeys(new Set(keys));
                  }}
                  className="rounded-md border border-slate-800 bg-obsidian-950 px-2 py-0.5 text-[10px] font-semibold text-slate-300 hover:border-accent/60 hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-36">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={keySearch}
                onChange={(e) => handleSearchKey(e.target.value)}
                placeholder="Find key..."
                className="studio-input w-full py-0.5 pl-6 text-[10px]"
              />
            </div>
          </div>

          {/* Rows & Groups */}
          <div className="grid grid-cols-2 gap-2 border-y border-slate-800/80 py-2">
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase text-slate-500">Select Row</div>
              <div className="flex flex-wrap gap-1">
                {Object.entries(ROW_LABELS).map(([i, r]) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => selectByRow(Number(i))}
                    className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-obsidian-800 hover:text-white"
                  >
                    {r.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-[10px] font-semibold uppercase text-slate-500">Select Group</div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(GROUP_LABELS) as KeyGroup[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => selectByGroup(g)}
                    className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-obsidian-800 hover:text-white"
                  >
                    {GROUP_LABELS[g].split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Matrix Transforms & Clear */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: flipPerKeyMap(staged.perKey, 'horizontal') })}
                className="studio-btn px-2 py-1 text-[10px]"
                title="Flip Horizontal"
              >
                <FlipHorizontal2 className="h-3 w-3 text-accent" /> Flip H
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: flipPerKeyMap(staged.perKey, 'vertical') })}
                className="studio-btn px-2 py-1 text-[10px]"
                title="Flip Vertical"
              >
                <FlipVertical2 className="h-3 w-3 text-accent" /> Flip V
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, -1, 0) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Shift Left"
              >
                <ArrowLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 1, 0) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Shift Right"
              >
                <ArrowRight className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 0, -1) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Shift Up"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyMap(staged.perKey, 0, 1) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Shift Down"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: invertPerKeyColors(staged.perKey) })}
                className="studio-btn px-2 py-1 text-[10px]"
              >
                <Contrast className="h-3 w-3 text-accent" /> Invert
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: scalePerKeyBrightness(staged.perKey, 0.82) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Dim 18%"
              >
                <Sun className="h-3 w-3 text-slate-400" /> -18%
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: scalePerKeyBrightness(staged.perKey, 1.2) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Brighten 20%"
              >
                +20%
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: shiftPerKeyHue(staged.perKey, 30) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Shift Hue +30°"
              >
                Hue+
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: adjustPerKeySaturation(staged.perKey, 1.25) })}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Boost Saturation +25%"
              >
                Vivid
              </button>
              <button
                type="button"
                onClick={() => void copyLayerJson()}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Copy Per-Key Layer JSON"
              >
                Copy
              </button>
              <button
                type="button"
                onClick={() => void pasteLayerJson()}
                className="studio-btn px-1.5 py-1 text-[10px]"
                title="Paste Per-Key Layer JSON"
              >
                Paste
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set(GK37_KEYS.map((k) => k.keyId)))}
                className="studio-btn px-2 py-1 text-[10px]"
              >
                <CheckSquare className="h-3 w-3" /> All
              </button>
              <button
                type="button"
                onClick={() => {
                  const inv = new Set(GK37_KEYS.map((k) => k.keyId).filter((id) => !selectedKeys.has(id)));
                  setSelectedKeys(inv);
                }}
                className="studio-btn px-2 py-1 text-[10px]"
                title="Invert current key selection"
              >
                Inv Sel
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: fillUnpaintedKeys(staged.perKey, brushColor) })}
                className="studio-btn px-2 py-1 text-[10px]"
                title="Fill only unpainted background keys with brush colour"
              >
                Fill BG
              </button>
              <button
                type="button"
                onClick={() => setSelectedKeys(new Set())}
                className="studio-btn px-2 py-1 text-[10px]"
              >
                <XCircle className="h-3 w-3" /> None
              </button>
              <button
                type="button"
                onClick={() => updateStaged({ mode: 'per_key', perKey: {} })}
                className="studio-btn border-rose-500/30 px-2 py-1 text-[10px] text-rose-300"
              >
                <RotateCcw className="h-3 w-3" /> Clear
              </button>
            </div>
          </div>
        </div>

        {/* Col 2: 36 Per-Key Art Templates */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col p-3 lg:col-span-6">
          <div className="mb-2 flex flex-shrink-0 items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Wand2 className="h-3.5 w-3.5 text-accent" /> Per-Key Art Templates ({PER_KEY_DESIGNS.length})
            </span>
            <input type="text" value={templateSearch} onChange={(e) => setTemplateSearch(e.target.value)} placeholder="Filter templates..." className="studio-input w-32 py-0.5 text-[10px]" />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
            {PER_KEY_DESIGNS.filter((n) => n.toLowerCase().includes(templateSearch.trim().toLowerCase())).map((name) => {
              const sampleMap = generatePerKeyDesign(name);
              const s1 = sampleMap.ESC ?? '#00E5FF';
              const s2 = sampleMap.G ?? '#A855F7';
              const s3 = sampleMap.RIGHT ?? '#FF007F';
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    updateStaged({
                      mode: 'per_key',
                      brightness: staged.brightness <= 0 ? 56 : staged.brightness,
                      perKey: sampleMap,
                      activeThemeName: name,
                    });
                  }}
                  className={`flex flex-col gap-1 rounded-lg border px-2 py-1.5 text-left text-[10px] font-medium transition ${
                    staged.activeThemeName === name
                      ? 'border-accent bg-accent/15 text-white'
                      : 'border-white/[0.08] bg-[#090c13] text-slate-300 hover:border-accent/50 hover:text-white'
                  }`}
                  title={name}
                >
                  <span className="truncate w-full">{name}</span>
                  <span
                    className="h-1 w-full rounded-full"
                    style={{ background: `linear-gradient(90deg, ${s1}, ${s2}, ${s3})` }}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
