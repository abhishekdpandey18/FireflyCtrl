import React, { useMemo, useState } from 'react';
import { Star, Cpu, MonitorPlay, Layers, SlidersHorizontal, Check } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import {
  DEFAULT_PALETTE_HEX,
  EFFECTS_CATALOG,
  EffectCatalogItem,
  EffectCategory,
} from '../effects/presets';
import { generatePerKeyDesign } from '../effects/generators';

const CATEGORIES: Array<'All' | 'Favourites' | EffectCategory> = [
  'All',
  'Favourites',
  'Static',
  'Dynamic',
  'Gaming Themes',
  'Simulated Animations',
];

function ExecutionBadge({ execution }: { execution: EffectCatalogItem['execution'] }) {
  if (execution === 'firmware_native') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
        <Cpu className="h-3 w-3" /> Firmware Native
      </span>
    );
  }
  if (execution === 'per_key_static') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
        <Layers className="h-3 w-3" /> Per-Key Static
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
      <MonitorPlay className="h-3 w-3" /> Local Simulation
    </span>
  );
}

export const EffectsLibraryPage: React.FC = () => {
  const {
    staged,
    updateStaged,
    preferences,
    toggleFavoriteEffect,
    setNav,
    notify,
  } = useStudio();

  const [category, setCategory] = useState<'All' | 'Favourites' | EffectCategory>('All');
  const [selectedId, setSelectedId] = useState<string>(EFFECTS_CATALOG[0].id);
  const [paramBrightness, setParamBrightness] = useState(staged.brightness);
  const [paramSpeed, setParamSpeed] = useState(staged.speed);

  const filtered = useMemo(() => {
    return EFFECTS_CATALOG.filter((item) => {
      if (category === 'All') return true;
      if (category === 'Favourites') return preferences.favoriteEffects.includes(item.id);
      return item.category === category;
    });
  }, [category, preferences.favoriteEffects]);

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

    if (item.execution === 'per_key_static' && item.design) {
      updateStaged({
        mode: 'per_key',
        brightness: paramBrightness,
        perKey: generatePerKeyDesign(item.design),
        activeThemeName: item.name,
      });
      notify(`Staged Per-Key Static "${item.name}". Click Apply to write to keyboard.`, 'info');
      return;
    }

    updateStaged({
      mode: item.mode ?? 'wave',
      colorSlot: item.colorSlot ?? 'rainbow',
      brightness: paramBrightness,
      speed: paramSpeed,
      direction: item.direction ?? 0,
      palette: item.palette ? [...item.palette] : [...DEFAULT_PALETTE_HEX],
      activeThemeName: item.name,
    });
    notify(`Staged Firmware-Native "${item.name}". Click Apply to write to keyboard.`, 'info');
  };

  return (
    <div className="space-y-5">
      {/* Category Filter & Adjustable Parameters */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-4 p-4">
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
              onChange={(e) => setParamBrightness(Number(e.target.value))}
              className="w-24"
            />
            <span className="w-8 font-mono text-slate-200">{Math.round((paramBrightness / 63) * 100)}%</span>
          </span>
          <span className="flex items-center gap-1.5 text-slate-400">
            Speed:
            <input
              type="range"
              min={1}
              max={7}
              value={paramSpeed}
              onChange={(e) => setParamSpeed(Number(e.target.value))}
              className="w-20"
            />
            <span className="font-mono text-slate-200">{paramSpeed}/7</span>
          </span>
        </div>
      </div>

      {/* Effects Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => {
          const isFav = preferences.favoriteEffects.includes(item.id);
          const isSelected = selectedId === item.id;
          const swatchColors = item.palette ?? ['#00E5FF', '#A855F7', '#FF007F', '#22C55E'];

          return (
            <div
              key={item.id}
              className={`studio-panel flex flex-col justify-between overflow-hidden transition ${
                isSelected ? 'border-accent/70 ring-1 ring-accent/40' : 'hover:border-slate-700'
              }`}
            >
              {/* Visual Thumbnail Strip */}
              <div
                className="relative h-20 w-full"
                style={{
                  background: `linear-gradient(115deg, ${swatchColors.join(', ')})`,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian-900 via-obsidian-900/30 to-transparent" />
                <div className="absolute left-3 top-3">
                  <ExecutionBadge execution={item.execution} />
                </div>
                <button
                  type="button"
                  onClick={() => toggleFavoriteEffect(item.id)}
                  className="absolute right-3 top-3 rounded-lg bg-obsidian-950/70 p-1.5 text-slate-300 backdrop-blur hover:text-amber-300"
                  title={isFav ? 'Remove Favourite' : 'Favourite Effect'}
                >
                  <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-300 text-amber-300' : ''}`} />
                </button>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-bold text-white">{item.name}</h3>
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
                  <button
                    type="button"
                    onClick={() => stageEffect(item)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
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
                      'Stage Effect'
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
