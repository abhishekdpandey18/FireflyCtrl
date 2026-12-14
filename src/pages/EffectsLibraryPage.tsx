import React, { useMemo, useState } from 'react';
import {
  Star,
  Cpu,
  MonitorPlay,
  Layers,
  SlidersHorizontal,
  Check,
  Search,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { StagedLightingState, useStudio } from '../store/useStudioStore';
import { ensureVibrantPalette } from '../utils/colorTools';
import {
  DEFAULT_PALETTE_HEX,
  EFFECTS_CATALOG,
  EffectCatalogItem,
  EffectCategory,
} from '../effects/presets';
import { generatePerKeyDesign } from '../effects/generators';
import { MiniKeyboardPreview } from '../components/MiniKeyboardPreview';

const CATEGORIES: Array<'All' | 'Favourites' | EffectCategory> = [
  'All',
  'Favourites',
  'Static',
  'Dynamic',
  'Gaming Themes',
  'Simulated Animations',
];

type ExecutionFilter = 'all' | EffectCatalogItem['execution'];

const EXECUTION_FILTERS: Array<{ id: ExecutionFilter; label: string }> = [
  { id: 'all', label: 'All Types' },
  { id: 'firmware_native', label: 'Firmware Native' },
  { id: 'per_key_static', label: 'Per-Key Static' },
  { id: 'local_simulated', label: 'Local Simulation' },
];

function ExecutionBadge({ execution }: { execution: EffectCatalogItem['execution'] }) {
  if (execution === 'firmware_native') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 backdrop-blur">
        <Cpu className="h-3 w-3" /> Firmware Native
      </span>
    );
  }
  if (execution === 'per_key_static') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300 backdrop-blur">
        <Layers className="h-3 w-3" /> Per-Key Static
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur">
      <MonitorPlay className="h-3 w-3" /> Local Simulation
    </span>
  );
}

export const EffectsLibraryPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    applyToKeyboard,
    preferences,
    toggleFavoriteEffect,
    setNav,
    notify,
  } = useStudio();

  const [category, setCategory] = useState<'All' | 'Favourites' | EffectCategory>('All');
  const [execFilter, setExecFilter] = useState<ExecutionFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(EFFECTS_CATALOG[0].id);
  const [paramBrightness, setParamBrightness] = useState(
    staged.brightness > 0 ? staged.brightness : 56
  );
  const [paramSpeed, setParamSpeed] = useState(staged.speed);
  const [hasCustomBrightness, setHasCustomBrightness] = useState(false);
  const [hasCustomSpeed, setHasCustomSpeed] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return EFFECTS_CATALOG.filter((item) => {
      if (category === 'Favourites' && !preferences.favoriteEffects.includes(item.id)) {
        return false;
      }
      if (category !== 'All' && category !== 'Favourites' && item.category !== category) {
        return false;
      }
      if (execFilter !== 'all' && item.execution !== execFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [category, execFilter, searchQuery, preferences.favoriteEffects]);

  const buildTargetState = (item: EffectCatalogItem): StagedLightingState | null => {
    if (item.execution === 'local_simulated') return null;
    const nextBrightness = hasCustomBrightness
      ? paramBrightness
      : item.brightness ?? (paramBrightness > 0 ? paramBrightness : 56);
    const nextSpeed = hasCustomSpeed ? paramSpeed : item.speed ?? paramSpeed;

    if (item.execution === 'per_key_static' && item.design) {
      return {
        ...staged,
        mode: 'per_key',
        brightness: nextBrightness,
        perKey: generatePerKeyDesign(item.design),
        activeThemeName: item.name,
      };
    }

    const mode = item.mode ?? 'wave';
    const colorSlot = item.colorSlot ?? (mode === 'static' ? 'custom' : 'rainbow');
    return {
      ...staged,
      mode,
      colorSlot,
      brightness: nextBrightness,
      speed: nextSpeed,
      direction: item.direction ?? 0,
      palette: item.palette
        ? [...item.palette]
        : ensureVibrantPalette(staged.palette, DEFAULT_PALETTE_HEX),
      activeThemeName: item.name,
    };
  };

  const stageEffect = (item: EffectCatalogItem) => {
    setSelectedId(item.id);
    if (item.execution === 'local_simulated') {
      notify(
        `"${item.name}" is a locally simulated animation. Opening Animation Studio (zero USB writes).`,
        'info'
      );
      setNav('animation');
      return;
    }
    const nextState = buildTargetState(item);
    if (nextState) updateStaged(nextState);
  };

  const applyEffect = async (item: EffectCatalogItem) => {
    setSelectedId(item.id);
    const nextState = buildTargetState(item);
    if (!nextState) return;
    updateStaged(nextState);
    await applyToKeyboard(false, nextState);
  };

  const resetFilters = () => {
    setCategory('All');
    setExecFilter('all');
    setSearchQuery('');
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      {/* Beginner Guide Banner */}
      {preferences.showBeginnerTips && (
        <div className="studio-panel flex flex-wrap items-center justify-between gap-3 border-accent/25 bg-accent/5 px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-300">
            <Sparkles className="h-4 w-4 shrink-0 text-accent" />
            <span>
              <strong className="text-white">Firmware Native</strong> runs directly on the GK-37 chip.{' '}
              <strong className="text-sky-300">Per-Key Static</strong> writes custom key colours via{' '}
              <code>0x12</code>. <strong className="text-amber-300">Local Simulation</strong> previews
              in the Animation Studio with zero USB wear.
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Showing {filtered.length} / {EFFECTS_CATALOG.length}
          </span>
        </div>
      )}

      {/* Search, Category Filter & Execution Pills */}
      <div className="studio-panel flex-shrink-0 space-y-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search effects by name or style..."
              className="studio-input w-full pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {EXECUTION_FILTERS.map((ef) => (
              <button
                key={ef.id}
                type="button"
                onClick={() => setExecFilter(ef.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  execFilter === ef.id
                    ? 'border border-accent/60 bg-accent/15 text-accent'
                    : 'border border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
                }`}
              >
                {ef.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-accent text-obsidian-950 shadow-glow'
                    : 'border border-slate-800 bg-obsidian-950 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-400">
              <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
              Brightness:
              <input
                type="range"
                min={8}
                max={63}
                value={paramBrightness}
                onChange={(e) => {
                  setHasCustomBrightness(true);
                  setParamBrightness(Number(e.target.value));
                }}
                className="w-24"
              />
              <span className="w-8 font-mono text-slate-200">
                {Math.round((paramBrightness / 63) * 100)}%
              </span>
            </span>
            <span className="flex items-center gap-1.5 text-slate-400">
              Speed:
              <input
                type="range"
                min={1}
                max={7}
                value={paramSpeed}
                onChange={(e) => {
                  setHasCustomSpeed(true);
                  setParamSpeed(Number(e.target.value));
                }}
                className="w-20"
              />
              <span className="font-mono text-slate-200">{paramSpeed}/7</span>
            </span>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="studio-panel flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Search className="h-8 w-8 text-slate-600" />
          <div>
            <h3 className="text-sm font-bold text-white">No matching effects found</h3>
            <p className="mt-1 text-xs text-slate-400">
              Try clearing your search query or switching execution/category filters.
            </p>
          </div>
          <button type="button" onClick={resetFilters} className="studio-btn text-xs">
            <RotateCcw className="h-3.5 w-3.5 text-accent" /> Reset Filters
          </button>
        </div>
      ) : (
        /* Effects Cards Grid */
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-4 content-start">
          {filtered.map((item) => {
            const isFav = preferences.favoriteEffects.includes(item.id);
            const isSelected = selectedId === item.id;
            const swatchColors = item.palette ?? ['#00E5FF', '#A855F7', '#FF007F', '#22C55E'];
            const animateThumb =
              !preferences.reducedMotion && item.execution !== 'per_key_static';

            return (
              <div
                key={item.id}
                className={`studio-panel group flex flex-col justify-between overflow-hidden transition ${
                  isSelected ? 'border-accent/70 ring-1 ring-accent/40' : 'hover:border-slate-700'
                }`}
              >
                {/* Live Animated Mini Keyboard Thumbnail */}
                <div className="relative bg-[#070a10] px-2 pt-8 pb-1.5">
                  <div className="absolute left-2.5 top-2 z-10">
                    <ExecutionBadge execution={item.execution} />
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavoriteEffect(item.id)}
                    className="absolute right-2.5 top-1.5 z-10 rounded-lg bg-obsidian-950/80 p-1 text-slate-300 backdrop-blur hover:text-amber-300"
                    title={isFav ? 'Remove Favourite' : 'Favourite Effect'}
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-300 text-amber-300' : ''}`} />
                  </button>
                  <MiniKeyboardPreview
                    mode={item.mode ?? 'wave'}
                    brightness={paramBrightness}
                    speed={item.speed ?? paramSpeed}
                    direction={item.direction ?? 0}
                    colorSlot={item.colorSlot ?? 'rainbow'}
                    palette={item.palette ?? DEFAULT_PALETTE_HEX}
                    designName={item.execution === 'per_key_static' ? item.design : undefined}
                    animationPreset={item.execution === 'local_simulated' ? item.animationPreset : undefined}
                    reducedMotion={!animateThumb && item.execution !== 'per_key_static'}
                    height={82}
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">{item.name}</h3>
                      <span className="text-[10px] font-medium text-slate-500">{item.category}</span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.description}</p>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="flex gap-1">
                      {swatchColors.slice(0, 5).map((hx, i) => (
                        <span
                          key={`${hx}_${i}`}
                          className="h-3.5 w-3.5 rounded-full border border-white/20"
                          style={{ backgroundColor: hx }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => stageEffect(item)}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                          isSelected
                            ? 'bg-accent text-obsidian-950'
                            : 'border border-slate-700 bg-obsidian-800 text-slate-100 hover:border-accent/60'
                        }`}
                      >
                        {item.execution === 'local_simulated' ? (
                          'Open in Studio'
                        ) : isSelected ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-3.5 w-3.5" /> Staged
                          </span>
                        ) : (
                          'Stage'
                        )}
                      </button>
                      {item.execution !== 'local_simulated' && (
                        <button
                          type="button"
                          onClick={() => void applyEffect(item)}
                          title="Stage effect and apply immediately to connected keyboard"
                          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                        >
                          Apply
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
