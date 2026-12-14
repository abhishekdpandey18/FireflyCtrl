import React, { useMemo, useRef, useState } from 'react';
import {
  MousePointer2,
  Paintbrush,
  PaintBucket,
  Pipette,
  Eraser,
  Star,
  Search,
  RotateCcw,
  Shuffle,
  ArrowLeftRight,
  RefreshCw,
  Save,
  Send,
  Upload,
  Download,
  Copy,
  Trash2,
  Heart,
  Sliders,
  Palette,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas, KeyboardInteractionMode } from '../components/KeyboardCanvas';
import { ResizablePreviewShell } from '../components/ResizablePreviewShell';
import { MiniKeyboardPreview } from '../components/MiniKeyboardPreview';
import { ColorWheel } from '../components/ColorWheel';
import { GK37_KEYS, KeyGroup } from '../keyboard/layout';
import {
  STATIC_CATEGORIES,
  STATIC_TEMPLATES,
  STATIC_TEMPLATE_MAP,
  StaticGradientDir,
  StaticTemplateCategory,
  StaticTemplateDef,
  getDominantColorFamily,
} from '../effects/staticTemplates';
import {
  adjustPerKeySaturation,
  floodFillSameColor,
  generateSmartRandomPalette,
  QUICK_KEY_ZONES,
  hexToHsv,
  hsvToHex,
  sanitizeHex,
  scalePerKeyBrightness,
} from '../utils/colorTools';
import { hexToRgb8, rgb8ToHex } from '../hardware/protocol';
import { exportProfileToJson, importProfileFromJson } from '../storage/db';

type CategoryFilter = 'All' | 'Favourites' | 'My Designs' | StaticTemplateCategory;
type SortOption = 'default' | 'alpha' | 'recent';
type ColorCountFilter = 'any' | '1-2' | '3' | '4+';

const SINGLE_PRESETS = [
  { name: 'Purple', hex: '#A855F7' },
  { name: 'Blue', hex: '#3B82F6' },
  { name: 'Red', hex: '#EF4444' },
  { name: 'Green', hex: '#22C55E' },
  { name: 'Cyan', hex: '#00E5FF' },
  { name: 'Yellow', hex: '#FACC15' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Pink', hex: '#EC4899' },
  { name: 'White', hex: '#FFFFFF' },
];

const DOMINANT_FAMILIES = ['All', 'Cyan', 'Purple', 'Red', 'Blue', 'Green', 'Pink', 'Orange', 'Yellow', 'White', 'Dark'];

const TOOLS: Array<{ id: KeyboardInteractionMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'select', label: 'Select', icon: MousePointer2 },
  { id: 'paint', label: 'Brush', icon: Paintbrush },
  { id: 'fill', label: 'Fill', icon: PaintBucket },
  { id: 'eyedropper', label: 'Pick', icon: Pipette },
  { id: 'erase', label: 'Erase', icon: Eraser },
];

const ROW_LABELS = ['F-Row', 'Num', 'QWERTY', 'Home', 'Shift', 'Bottom'];
const GROUP_ITEMS: Array<{ id: KeyGroup; label: string }> = [
  { id: 'function', label: 'Func' },
  { id: 'number', label: 'Num' },
  { id: 'alpha', label: 'Alpha' },
  { id: 'modifier', label: 'Mods' },
  { id: 'nav', label: 'Nav' },
  { id: 'arrow', label: 'Arrows' },
];

export const StaticStudioPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    applyToKeyboard,
    ledMapping,
    preferences,
    updatePreferences,
    pushRecentColor,
    toggleFavoriteColor,
    profiles,
    saveCurrentAsProfile,
    duplicateProfile,
    deleteProfile,
    importProfileObj,
    notify,
  } = useStudio();

  // Workspace mode & selection
  const [rightMode, setRightMode] = useState<'multi' | 'single'>('multi');
  const [tool, setTool] = useState<KeyboardInteractionMode>('paint');
  const [brushColor, setBrushColor] = useState<string>('#00E5FF');
  const [hexDraft, setHexDraft] = useState<string>('#00E5FF');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  // Gallery filters
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [search, setSearch] = useState('');
  const [colorCount, setColorCount] = useState<ColorCountFilter>('any');
  const [dominantColor, setDominantColor] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  // Active template & live palette state (never mutates built-in template)
  const [activeTemplateId, setActiveTemplateId] = useState<string>(STATIC_TEMPLATES[0].id);
  const [activePalette, setActivePalette] = useState<string[]>([...STATIC_TEMPLATES[0].palette]);
  const [activeDir, setActiveDir] = useState<StaticGradientDir>('horizontal');
  const [hoveredPreview, setHoveredPreview] = useState<Record<string, string> | null>(null);
  const [customSaveName, setCustomSaveName] = useState('');

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const favIds = preferences.favoriteStaticTemplates ?? [];
  const recentIds = preferences.recentStaticTemplates ?? [];
  const customDesigns = useMemo(
    () => profiles.filter((p) => p.mode === 'per_key' && Object.keys(p.perKey || {}).length > 0),
    [profiles]
  );

  // Precompute default per-key map for all 50 templates once (fast, zero re-computation)
  const templateMaps = useMemo(() => {
    const out: Record<string, Record<string, string>> = {};
    for (const t of STATIC_TEMPLATES) {
      out[t.id] = t.build(t.palette, t.defaultDirection);
    }
    return out;
  }, []);

  const activeTemplate: StaticTemplateDef = STATIC_TEMPLATE_MAP[activeTemplateId] ?? STATIC_TEMPLATES[0];

  const selectTemplate = (tpl: StaticTemplateDef, alsoApply = false) => {
    const pal = [...tpl.palette];
    const dir = tpl.defaultDirection ?? 'horizontal';
    const perKey = tpl.build(pal, dir);

    setActiveTemplateId(tpl.id);
    setActivePalette(pal);
    setActiveDir(dir);
    setHoveredPreview(null);

    const nextRecent = [tpl.id, ...recentIds.filter((id) => id !== tpl.id)].slice(0, 20);
    updatePreferences({ recentStaticTemplates: nextRecent });

    const nextPatch = {
      mode: 'per_key' as const,
      brightness: staged.brightness <= 0 ? 56 : staged.brightness,
      perKey,
      activeThemeName: tpl.name,
    };
    updateStaged(nextPatch);

    if (alsoApply) {
      void applyToKeyboard(false, nextPatch);
    }
  };

  const applyPaletteToActiveTemplate = (nextPal: string[], nextDir: StaticGradientDir = activeDir) => {
    setActivePalette(nextPal);
    setActiveDir(nextDir);
    const perKey = activeTemplate.build(nextPal, nextDir);
    updateStaged({
      mode: 'per_key',
      brightness: staged.brightness <= 0 ? 56 : staged.brightness,
      perKey,
      activeThemeName: `${activeTemplate.name} (Custom)`,
    });
  };

  const toggleFavTemplate = (id: string) => {
    const next = favIds.includes(id) ? favIds.filter((x) => x !== id) : [...favIds, id];
    updatePreferences({ favoriteStaticTemplates: next });
  };

  const filteredTemplates = useMemo(() => {
    if (category === 'My Designs') return [];
    const q = search.trim().toLowerCase();
    const list = STATIC_TEMPLATES.filter((t) => {
      if (category === 'Favourites' && !favIds.includes(t.id)) return false;
      if (category !== 'All' && category !== 'Favourites' && t.category !== category) return false;
      if (colorCount === '1-2' && t.palette.length > 2) return false;
      if (colorCount === '3' && t.palette.length !== 3) return false;
      if (colorCount === '4+' && t.palette.length < 4) return false;
      if (dominantColor !== 'All' && getDominantColorFamily(t.palette[0]) !== dominantColor) return false;
      if (q) {
        const hay = `${t.name} ${t.category} ${t.description} ${t.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'alpha') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'recent') {
      return [...list].sort((a, b) => {
        const ia = recentIds.indexOf(a.id);
        const ib = recentIds.indexOf(b.id);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }
    return list;
  }, [category, search, colorCount, dominantColor, sortBy, favIds, recentIds]);

  // Single-colour & painting actions
  const setActiveColor = (hex: string) => {
    const clean = sanitizeHex(hex, '#00E5FF');
    setBrushColor(clean);
    setHexDraft(clean);
  };

  const paintKeys = (keyIds: string[], hex = brushColor) => {
    if (keyIds.length === 0) return;
    pushRecentColor(hex);
    const next = { ...staged.perKey };
    for (const id of keyIds) next[id] = hex;
    updateStaged({
      mode: 'per_key',
      brightness: staged.brightness <= 0 ? 56 : staged.brightness,
      perKey: next,
    });
  };

  const paintSingleKey = (keyId: string, hex: string) => {
    pushRecentColor(hex);
    updateStaged({
      mode: 'per_key',
      brightness: staged.brightness <= 0 ? 56 : staged.brightness,
      perKey: { ...staged.perKey, [keyId]: hex },
    });
  };

  const eraseSingleKey = (keyId: string) => {
    const next = { ...staged.perKey };
    delete next[keyId];
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const handleFillKey = (keyId: string) => {
    pushRecentColor(brushColor);
    const next = floodFillSameColor(staged.perKey, keyId, brushColor);
    updateStaged({ mode: 'per_key', perKey: next });
  };

  const handleSaveCustomDesign = async () => {
    const name = customSaveName.trim() || `${staged.activeThemeName || activeTemplate.name} Custom`;
    await saveCurrentAsProfile(name);
    setCustomSaveName('');
  };

  const handleExportCurrentJson = () => {
    const json = JSON.stringify(
      {
        version: 2,
        name: staged.activeThemeName || activeTemplate.name,
        type: 'per_key',
        mode: 'per_key',
        brightness: staged.brightness,
        speed: staged.speed,
        direction: staged.direction,
        colorSlot: staged.colorSlot,
        customHex: staged.customHex,
        palette: staged.palette,
        perKey: staged.perKey,
        favorite: false,
      },
      null,
      2
    );
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(staged.activeThemeName || 'static-design').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.firefly.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported static design JSON.', 'success');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = importProfileFromJson(await file.text());
      await importProfileObj(parsed);
      if (parsed.perKey && Object.keys(parsed.perKey).length > 0) {
        updateStaged({
          mode: 'per_key',
          brightness: parsed.brightness || 56,
          perKey: parsed.perKey,
          activeThemeName: parsed.name,
        });
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid design JSON.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const [r8, g8, b8] = useMemo(() => {
    try {
      return hexToRgb8(brushColor);
    } catch {
      return [0, 229, 255] as [number, number, number];
    }
  }, [brushColor]);

  const displayedKeyColors = hoveredPreview ?? staged.perKey;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Top: Pinned Resizable Keyboard Preview + Inline Paint/Apply Controls */}
      <ResizablePreviewShell
        header={
          <>
            <div className="flex flex-wrap items-center gap-1">
              {TOOLS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                    tool === id
                      ? 'bg-accent text-obsidian-950'
                      : 'border border-white/[0.08] bg-[#090c13] text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}

              <input
                type="color"
                value={brushColor}
                onChange={(e) => setActiveColor(e.target.value)}
                title="Active Brush Colour"
                className="ml-1 h-6 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
              />

              <button
                type="button"
                onClick={() => setSelectedKeys(new Set(GK37_KEYS.map((k) => k.keyId)))}
                className="studio-btn px-2 py-1 text-[10px]"
              >
                All
              </button>
              {selectedKeys.size > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => paintKeys(Array.from(selectedKeys))}
                    className="studio-btn-accent px-2 py-1 text-[10px]"
                  >
                    Paint {selectedKeys.size}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedKeys(new Set())}
                    className="studio-btn px-2 py-1 text-[10px]"
                  >
                    Clear Sel
                  </button>
                </>
              )}
              {hoveredPreview && (
                <span className="rounded bg-accent/15 px-2 py-0.5 font-mono text-[10px] text-accent">
                  Hover Preview
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleSaveCustomDesign()}
                className="studio-btn px-2.5 py-1 text-[11px]"
                title="Save current static design to My Designs (IndexedDB)"
              >
                <Save className="h-3 w-3 text-accent" />
                <span>Save Design</span>
              </button>
              <button
                type="button"
                onClick={() => void applyToKeyboard(false)}
                className="studio-btn-accent px-2.5 py-1 text-[11px]"
                title="Apply static per-key design to GK-37 (Ctrl+Enter)"
              >
                <Send className="h-3 w-3" />
                <span>Apply to Keyboard</span>
              </button>
            </div>
          </>
        }
      >
        {(heightPx) => (
          <KeyboardCanvas
            keyColors={displayedKeyColors}
            selectedKeys={selectedKeys}
            onSelectionChange={setSelectedKeys}
            interactionMode={tool}
            activeColor={brushColor}
            onPaintKey={paintSingleKey}
            onEraseKey={eraseSingleKey}
            onEyedropKey={(_k, hx) => {
              setActiveColor(hx);
              setTool('paint');
            }}
            onFillKey={handleFillKey}
            ledMapping={ledMapping}
            highContrast={preferences.highContrastLegends}
            maxHeightPx={heightPx}
          />
        )}
      </ResizablePreviewShell>

      {/* Bottom 3-Pane Zero-Scroll Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 overflow-hidden">
        {/* LEFT PANE: Categories & Filters */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col gap-2 overflow-y-auto p-2.5 lg:col-span-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
            Categories
          </div>
          <div className="space-y-0.5">
            {(
              [
                ['All', STATIC_TEMPLATES.length],
                ...STATIC_CATEGORIES.map((c) => [c, STATIC_TEMPLATES.filter((t) => t.category === c).length] as const),
                ['My Designs', customDesigns.length],
                ['Favourites', favIds.length],
              ] as Array<[CategoryFilter, number]>
            ).map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                  category === cat
                    ? 'bg-accent/15 text-white ring-1 ring-accent/35'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <span className="truncate">{cat}</span>
                <span className="tabular font-mono text-[10px] text-slate-500">{count}</span>
              </button>
            ))}
          </div>

          <div className="border-t border-white/[0.07] pt-2">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Colours
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(['any', '1-2', '3', '4+'] as ColorCountFilter[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColorCount(c)}
                  className={`rounded-md py-1 text-[10px] font-semibold capitalize transition ${
                    colorCount === c
                      ? 'bg-accent text-obsidian-950'
                      : 'border border-white/[0.07] bg-[#090c13] text-slate-400 hover:text-white'
                  }`}
                >
                  {c === 'any' ? 'Any' : `${c} col`}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.07] pt-2">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Dominant Hue
            </div>
            <select
              value={dominantColor}
              onChange={(e) => setDominantColor(e.target.value)}
              className="studio-input w-full py-1 text-[11px]"
            >
              {DOMINANT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div className="border-t border-white/[0.07] pt-2">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
              Sort
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="studio-input w-full py-1 text-[11px]"
            >
              <option value="default">Curated</option>
              <option value="alpha">A – Z</option>
              <option value="recent">Recently Used</option>
            </select>
          </div>
        </div>

        {/* CENTER PANE: Template Gallery with Static Miniature Keyboard Previews */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col p-2.5 lg:col-span-7">
          <div className="mb-2 flex flex-shrink-0 items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 50 static designs..."
                className="studio-input w-full py-1 pl-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-1">
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportJson(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="studio-btn px-2 py-1 text-[10.5px]"
                title="Import Static Design JSON"
              >
                <Upload className="h-3 w-3 text-accent" /> Import
              </button>
              <button
                type="button"
                onClick={handleExportCurrentJson}
                className="studio-btn px-2 py-1 text-[10.5px]"
                title="Export Current Design JSON"
              >
                <Download className="h-3 w-3 text-accent" /> Export
              </button>
            </div>
          </div>

          {/* My Designs Gallery */}
          {category === 'My Designs' ? (
            customDesigns.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center text-xs text-slate-500">
                No custom static designs saved yet. Customize any template and click Save Design.
              </div>
            ) : (
              <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3 content-start">
                {customDesigns.map((prof) => (
                  <div
                    key={prof.id}
                    onMouseEnter={() => setHoveredPreview(prof.perKey)}
                    onMouseLeave={() => setHoveredPreview(null)}
                    className={`studio-panel-interactive flex flex-col justify-between p-2 ${
                      staged.activeThemeName === prof.name ? 'border-accent/70 ring-1 ring-accent/35' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateStaged({
                          mode: 'per_key',
                          brightness: prof.brightness || 56,
                          perKey: { ...prof.perKey },
                          activeThemeName: prof.name,
                        })
                      }
                      className="text-left"
                    >
                      <MiniKeyboardPreview
                        mode="per_key"
                        perKey={prof.perKey}
                        reducedMotion
                        height={72}
                      />
                      <div className="mt-1.5 truncate text-xs font-semibold text-white">
                        {prof.name}
                      </div>
                    </button>
                    <div className="mt-1.5 flex items-center justify-between border-t border-white/[0.06] pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextPatch = {
                            mode: 'per_key' as const,
                            brightness: prof.brightness || 56,
                            perKey: { ...prof.perKey },
                            activeThemeName: prof.name,
                          };
                          updateStaged(nextPatch);
                          void applyToKeyboard(false, nextPatch);
                        }}
                        className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        Apply
                      </button>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => void duplicateProfile(prof.id)}
                          className="rounded p-1 text-slate-400 hover:text-white"
                          title="Duplicate"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([exportProfileToJson(prof)], { type: 'application/json' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${prof.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.firefly.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="rounded p-1 text-slate-400 hover:text-white"
                          title="Export JSON"
                        >
                          <Download className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteProfile(prof.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-400"
                          title="Delete"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            /* 50 Built-In Static Templates Gallery */
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3 content-start">
              {filteredTemplates.map((tpl) => {
                const isSelected = activeTemplateId === tpl.id;
                const isFav = favIds.includes(tpl.id);
                const keyMap = templateMaps[tpl.id];

                return (
                  <div
                    key={tpl.id}
                    onMouseEnter={() => setHoveredPreview(keyMap)}
                    onMouseLeave={() => setHoveredPreview(null)}
                    className={`studio-panel-interactive group flex flex-col justify-between p-2 ${
                      isSelected ? 'border-accent/80 ring-1 ring-accent/40' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectTemplate(tpl, false)}
                      className="w-full text-left"
                    >
                      <MiniKeyboardPreview
                        mode="per_key"
                        perKey={keyMap}
                        reducedMotion
                        height={72}
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-1">
                        <span className="truncate text-xs font-semibold text-white">
                          {tpl.name}
                        </span>
                        <span className="flex-shrink-0 rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] text-slate-400">
                          {tpl.category}
                        </span>
                      </div>
                    </button>

                    <div className="mt-1.5 flex items-center justify-between border-t border-white/[0.06] pt-1.5">
                      <div className="flex items-center gap-1">
                        {tpl.palette.slice(0, 4).map((hx, idx) => (
                          <span
                            key={`${tpl.id}_${idx}`}
                            className="h-2.5 w-2.5 rounded-full border border-white/15"
                            style={{ backgroundColor: hx }}
                          />
                        ))}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleFavTemplate(tpl.id)}
                          className="rounded p-1 text-slate-500 hover:text-amber-300"
                          title={isFav ? 'Remove Favourite' : 'Favourite'}
                        >
                          <Star className={`h-3 w-3 ${isFav ? 'fill-amber-300 text-amber-300' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => selectTemplate(tpl, true)}
                          className="rounded bg-white/[0.07] px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition hover:bg-accent hover:text-obsidian-950"
                          title="Load and immediately apply to GK-37"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT PANE: Multi-Colour Palette Customizer OR Single-Colour Mode */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col gap-2.5 overflow-y-auto p-3 lg:col-span-3">
          {/* Mode Tabs */}
          <div className="studio-segment grid flex-shrink-0 grid-cols-2">
            <button
              type="button"
              onClick={() => setRightMode('multi')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition ${
                rightMode === 'multi' ? 'bg-accent text-obsidian-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sliders className="h-3 w-3" /> Design Palette
            </button>
            <button
              type="button"
              onClick={() => setRightMode('single')}
              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-semibold transition ${
                rightMode === 'single' ? 'bg-accent text-obsidian-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Palette className="h-3 w-3" /> Single Colour
            </button>
          </div>

          {rightMode === 'multi' ? (
            <div className="flex flex-1 flex-col justify-between gap-2.5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-white">{activeTemplate.name}</div>
                    <div className="text-[10px] text-slate-500">{activeTemplate.category}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTemplate(activeTemplate, false)}
                    className="studio-btn px-2 py-1 text-[10px]"
                    title="Reset to original built-in template"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                </div>

                {/* Live Palette Slots (Primary / Secondary / Accent / ...) */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Global Palette Slots
                  </div>
                  {activePalette.map((hx, idx) => {
                    const role =
                      idx === 0 ? 'Primary' : idx === 1 ? 'Secondary' : idx === 2 ? 'Accent' : `Slot ${idx + 1}`;
                    return (
                      <div
                        key={`pal_${idx}`}
                        className="flex items-center justify-between rounded-lg border border-white/[0.07] bg-[#090c13] px-2 py-1"
                      >
                        <span className="text-[11px] font-medium text-slate-300">{role}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-slate-400">{hx}</span>
                          <input
                            type="color"
                            value={sanitizeHex(hx)}
                            onChange={(e) => {
                              const next = [...activePalette];
                              next[idx] = e.target.value.toUpperCase();
                              applyPaletteToActiveTemplate(next);
                            }}
                            className="h-5 w-7 cursor-pointer rounded border border-white/15 bg-transparent"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Palette Transforms */}
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activePalette.length < 2) return;
                      const rotated = [...activePalette.slice(1), activePalette[0]];
                      applyPaletteToActiveTemplate(rotated);
                    }}
                    className="studio-btn px-1.5 py-1 text-[10px]"
                    title="Rotate palette slots"
                  >
                    <RefreshCw className="h-3 w-3 text-accent" /> Rotate
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPaletteToActiveTemplate([...activePalette].reverse())}
                    className="studio-btn px-1.5 py-1 text-[10px]"
                    title="Reverse palette order"
                  >
                    <ArrowLeftRight className="h-3 w-3 text-accent" /> Reverse
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const rnd = generateSmartRandomPalette();
                      applyPaletteToActiveTemplate(rnd.palette.slice(0, activePalette.length));
                    }}
                    className="studio-btn px-1.5 py-1 text-[10px]"
                    title="Randomize cohesive colours"
                  >
                    <Shuffle className="h-3 w-3 text-accent" /> Random
                  </button>
                </div>

                {/* Gradient Direction (when supported) */}
                {activeTemplate.supportsDirection && (
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Gradient Direction
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(
                        [
                          ['horizontal', 'Horiz'],
                          ['vertical', 'Vert'],
                          ['diagonal', 'Diag'],
                          ['radial', 'Radial'],
                        ] as Array<[StaticGradientDir, string]>
                      ).map(([d, lbl]) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => applyPaletteToActiveTemplate(activePalette, d)}
                          className={`rounded-md py-1 text-[10px] font-semibold transition ${
                            activeDir === d
                              ? 'bg-accent text-obsidian-950'
                              : 'border border-white/[0.07] bg-[#090c13] text-slate-400 hover:text-white'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Saturation & Brightness Nudges */}
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateStaged({
                        mode: 'per_key',
                        perKey: adjustPerKeySaturation(staged.perKey, 1.18),
                      })
                    }
                    className="studio-btn py-1 text-[10px]"
                  >
                    + Vivid
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateStaged({
                        mode: 'per_key',
                        perKey: adjustPerKeySaturation(staged.perKey, 0.82),
                      })
                    }
                    className="studio-btn py-1 text-[10px]"
                  >
                    - Soften
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateStaged({
                        mode: 'per_key',
                        perKey: scalePerKeyBrightness(staged.perKey, 1.15),
                      })
                    }
                    className="studio-btn py-1 text-[10px]"
                  >
                    + Bright
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateStaged({
                        mode: 'per_key',
                        perKey: scalePerKeyBrightness(staged.perKey, 0.85),
                      })
                    }
                    className="studio-btn py-1 text-[10px]"
                  >
                    - Dim
                  </button>
                </div>
              </div>

              {/* Save Custom Design Form */}
              <div className="border-t border-white/[0.07] pt-2">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={customSaveName}
                    onChange={(e) => setCustomSaveName(e.target.value)}
                    placeholder="Custom design name..."
                    className="studio-input min-w-0 flex-1 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveCustomDesign()}
                    className="studio-btn-accent px-2.5 py-1 text-[11px]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* SINGLE COLOUR MODE */
            <div className="flex flex-1 flex-col justify-between gap-2">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-[104px] flex-shrink-0"><ColorWheel value={brushColor} onChange={setActiveColor} /></div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={hexDraft}
                        onChange={(e) => {
                          setHexDraft(e.target.value);
                          if (/^#?[0-9a-fA-F]{6}$/.test(e.target.value.trim())) {
                            setBrushColor(sanitizeHex(e.target.value));
                          }
                        }}
                        className="studio-input w-full py-1 font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => toggleFavoriteColor(brushColor)}
                        className="rounded-lg border border-white/10 bg-[#090c13] p-1.5 text-slate-400 hover:text-rose-400"
                        title="Favourite Colour"
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${
                            preferences.favoriteColors.includes(brushColor)
                              ? 'fill-rose-400 text-rose-400'
                              : ''
                          }`}
                        />
                      </button>
                    </div>
                    {(
                      [
                        ['R', r8, 255, (v: number) => setActiveColor(rgb8ToHex(v, g8, b8))],
                        ['G', g8, 255, (v: number) => setActiveColor(rgb8ToHex(r8, v, b8))],
                        ['B', b8, 255, (v: number) => setActiveColor(rgb8ToHex(r8, g8, v))],
                      ] as const
                    ).map(([lbl, val, max, fn]) => (
                      <div key={lbl} className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-3 font-mono text-slate-400">{lbl}</span>
                        <input
                          type="range"
                          aria-label={`${lbl} channel`}
                          min={0}
                          max={max}
                          value={val}
                          onChange={(e) => fn(Number(e.target.value))}
                          className="flex-1"
                        />
                        <span className="tabular w-6 text-right font-mono text-slate-300">{val}</span>
                      </div>
                    ))}
                    {(() => {
                      const [hDeg, sPct, vPct] = hexToHsv(brushColor);
                      return (
                        <div className="mt-1 grid grid-cols-3 gap-1 border-t border-white/[0.06] pt-1 text-[9.5px]">
                          {(
                            [
                              ['H', hDeg, 360, '°', (v: number) => setActiveColor(hsvToHex(v, sPct, vPct))],
                              ['S', sPct, 100, '%', (v: number) => setActiveColor(hsvToHex(hDeg, v, vPct))],
                              ['V', vPct, 100, '%', (v: number) => setActiveColor(hsvToHex(hDeg, sPct, v))],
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
                  </div>
                </div>

                {/* 9 Quick Presets */}
                <div className="grid grid-cols-3 gap-1">
                  {SINGLE_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setActiveColor(p.hex)}
                      className="flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#090c13] px-1.5 py-1 text-[10px] text-slate-300 hover:border-white/25 hover:text-white"
                    >
                      <span
                        className="h-2.5 w-2.5 flex-shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: p.hex }}
                      />
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>

                {/* Recent & Favourite Swatches */}
                <div className="flex flex-wrap gap-1">
                  {Array.from(new Set([...preferences.favoriteColors, ...preferences.recentColors]))
                    .slice(0, 10)
                    .map((hx) => (
                      <button
                        key={hx}
                        type="button"
                        onClick={() => setActiveColor(hx)}
                        title={hx}
                        className="h-4 w-4 rounded border border-white/20 transition hover:scale-110"
                        style={{ backgroundColor: hx }}
                      />
                    ))}
                </div>

                {/* Apply Single Colour Targets */}
                <div className="space-y-1.5 border-t border-white/[0.07] pt-2">
                  <div className="grid grid-cols-2 gap-1">
                    <button
                      type="button"
                      onClick={() => paintKeys(GK37_KEYS.map((k) => k.keyId))}
                      className="studio-btn-accent py-1 text-[10.5px]"
                    >
                      Entire Board
                    </button>
                    <button
                      type="button"
                      disabled={selectedKeys.size === 0}
                      onClick={() => paintKeys(Array.from(selectedKeys))}
                      className="studio-btn py-1 text-[10.5px]"
                    >
                      Selected ({selectedKeys.size})
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {ROW_LABELS.map((lbl, rowIdx) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() =>
                          paintKeys(GK37_KEYS.filter((k) => k.row === rowIdx).map((k) => k.keyId))
                        }
                        className="rounded border border-white/[0.08] bg-[#090c13] py-1 text-[9.5px] font-medium text-slate-300 hover:border-accent/50 hover:text-white"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    {GROUP_ITEMS.map(({ id, label }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() =>
                          paintKeys(GK37_KEYS.filter((k) => k.group === id).map((k) => k.keyId))
                        }
                        className="rounded border border-white/[0.08] bg-[#090c13] py-1 text-[9.5px] font-medium text-slate-300 hover:border-accent/50 hover:text-white"
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {Object.entries(QUICK_KEY_ZONES).map(([zName, keys]) => (
                      <button
                        key={zName}
                        type="button"
                        onClick={() => paintKeys(keys)}
                        className="rounded border border-white/[0.08] bg-[#090c13] px-1.5 py-0.5 text-[9.5px] text-slate-400 hover:border-accent/50 hover:text-white"
                      >
                        {zName}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
