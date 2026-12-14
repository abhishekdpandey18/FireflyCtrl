import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  Repeat,
  Plus,
  Copy,
  Trash2,
  Save,
  Send,
  Sparkles,
  Layers,
  ArrowLeftRight,
  GitMerge,
  Download,
  Upload,
  Cpu,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas } from '../components/KeyboardCanvas';
import { ResizablePreviewShell } from '../components/ResizablePreviewShell';
import {
  AnimationProjectData,
  createFrameId,
  createProjectFromPreset,
  sampleAnimationAtTime,
} from '../effects/animationEngine';
import {
  ANIMATION_PRESET_NAMES,
  ANIMATION_PRESET_PALETTES,
  AnimationDirection,
  EasingCurve,
  PRESET_TO_FIRMWARE_MODE,
  lerpHex,
} from '../effects/generators';
import { GK37_KEYS } from '../keyboard/layout';
import { MODE_LABELS, ModeName } from '../hardware/protocol';
import { ensureVibrantPalette, extractTopPalette } from '../utils/colorTools';
import { DEFAULT_PALETTE_HEX } from '../effects/presets';

const FIRMWARE_ANIMATION_MODES: ModeName[] = [
  'wave',
  'wave_diagonal',
  'breathe',
  'fade',
  'reactive',
  'little_stars',
  'laser',
  'neon',
  'raindrop',
  'ripple',
  'swirl',
  'static',
];

export const AnimationStudioPage: React.FC = () => {
  const { animations, saveAnimationProject, staged, updateStaged, selectHardwareMode, preferences, notify } = useStudio();

  const [project, setProject] = useState<AnimationProjectData>(() =>
    animations[0] ? { ...animations[0] } : createProjectFromPreset('Cyberpunk', 8, 260)
  );
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [onionSkin, setOnionSkin] = useState(true);
  const [paintColor, setPaintColor] = useState('#00E5FF');
  const [presetSearch, setPresetSearch] = useState('');
  const [presetFrameCount, setPresetFrameCount] = useState(8);
  const [liveColors, setLiveColors] = useState<Record<string, string>>(
    () => project.frames[0]?.colors ?? {}
  );

  const elapsedRef = useRef(0);
  const importRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isPlaying) {
      setLiveColors(project.frames[activeFrameIdx]?.colors ?? {});
    }
  }, [project, activeFrameIdx, isPlaying]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();

    const loopTick = (now: number) => {
      const dt = now - last;
      last = now;
      if (document.hidden) { raf = requestAnimationFrame(loopTick); return; }
      elapsedRef.current += dt;
      const sampled = sampleAnimationAtTime(project, elapsedRef.current);
      setLiveColors(sampled.colors);
      setActiveFrameIdx(sampled.frameIndex);

      const totalMs = project.frames.reduce(
        (sum, f) => sum + Math.max(50, f.durationMs / Math.max(0.1, project.speedMultiplier)),
        0
      );
      if (!project.loop && elapsedRef.current >= totalMs) {
        setIsPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loopTick);
    };

    raf = requestAnimationFrame(loopTick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, project]);

  const activeFrame = project.frames[activeFrameIdx] ?? project.frames[0];
  const prevFrameColors =
    onionSkin && !isPlaying && activeFrameIdx > 0
      ? project.frames[activeFrameIdx - 1]?.colors ?? null
      : null;

  const paintKeyOnFrame = (keyId: string, hex: string) => {
    if (isPlaying) return;
    setProject((prev) => {
      const frames = prev.frames.map((f, idx) =>
        idx === activeFrameIdx ? { ...f, colors: { ...f.colors, [keyId]: hex } } : f
      );
      return { ...prev, frames, updatedAt: Date.now() };
    });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if (e.key === 'ArrowLeft' && !isPlaying) {
        setActiveFrameIdx((i) => (i - 1 + project.frames.length) % project.frames.length);
      } else if (e.key === 'ArrowRight' && !isPlaying) {
        setActiveFrameIdx((i) => (i + 1) % project.frames.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isPlaying, project.frames.length]);

  const totalLoopMs = project.frames.reduce(
    (sum, f) => sum + Math.max(50, f.durationMs / Math.max(0.1, project.speedMultiplier)),
    0
  );

  const buildPresetHwPalette = (presetName: string, frameColors?: Record<string, string>): string[] => {
    const stops = ANIMATION_PRESET_PALETTES[presetName];
    if (stops && stops.length > 0) {
      const synthetic: Record<string, string> = {};
      stops.forEach((hx, i) => {
        synthetic[String(i)] = hx;
      });
      const extracted = extractTopPalette(synthetic);
      if (extracted.some((c) => c !== '#00E5FF')) {
        return ensureVibrantPalette(extracted, DEFAULT_PALETTE_HEX);
      }
    }
    return ensureVibrantPalette(extractTopPalette(frameColors ?? {}), DEFAULT_PALETTE_HEX);
  };

  const loadPreset = (name: string) => {
    setIsPlaying(false);
    elapsedRef.current = 0;
    const next = createProjectFromPreset(name, presetFrameCount, 250, project.direction);
    setProject(next);
    setActiveFrameIdx(0);
    setLiveColors(next.frames[0]?.colors ?? {});

    const bestMode: ModeName = PRESET_TO_FIRMWARE_MODE[name] ?? 'wave';
    selectHardwareMode(bestMode, {
      palette: buildPresetHwPalette(name, next.frames[0]?.colors),
      colorSlot: 'rainbow',
      direction: project.direction === 'right_to_left' ? 1 : 0,
      activeThemeName: `${name} (${MODE_LABELS[bestMode]})`,
    });
  };

  const addFrame = () => {
    const newF = { id: createFrameId(), colors: {}, durationMs: activeFrame?.durationMs ?? 280 };
    setProject((p) => ({ ...p, frames: [...p.frames, newF], updatedAt: Date.now() }));
    setActiveFrameIdx(project.frames.length);
  };

  const duplicateFrame = () => {
    if (!activeFrame) return;
    const copy = { ...activeFrame, id: createFrameId(), colors: { ...activeFrame.colors } };
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, copy);
    setProject((p) => ({ ...p, frames: nextFrames, updatedAt: Date.now() }));
    setActiveFrameIdx(activeFrameIdx + 1);
  };

  const deleteFrame = () => {
    if (project.frames.length <= 1) return;
    const nextFrames = project.frames.filter((_, i) => i !== activeFrameIdx);
    setProject((p) => ({ ...p, frames: nextFrames, updatedAt: Date.now() }));
    setActiveFrameIdx(Math.max(0, activeFrameIdx - 1));
  };

  const autoTween = () => {
    if (project.frames.length < 2) return;
    const cur = project.frames[activeFrameIdx];
    const next = project.frames[(activeFrameIdx + 1) % project.frames.length];
    const mids = [0.33, 0.66].map((t) => {
      const colors: Record<string, string> = {};
      for (const k of GK37_KEYS) {
        colors[k.keyId] = lerpHex(cur.colors[k.keyId] ?? '#141926', next.colors[k.keyId] ?? '#141926', t);
      }
      return { id: createFrameId(), colors, durationMs: cur.durationMs };
    });
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, ...mids);
    setProject((p) => ({ ...p, frames: nextFrames, updatedAt: Date.now() }));
    notify('Inserted 2 smooth auto-tween frames.', 'info');
  };

  const reverseFrames = () => {
    setProject((p) => ({ ...p, frames: [...p.frames].reverse(), updatedAt: Date.now() }));
  };

  const pingPong = () => {
    if (project.frames.length < 2) return;
    const mirror = project.frames
      .slice(0, -1)
      .reverse()
      .map((f) => ({ ...f, id: createFrameId(), colors: { ...f.colors } }));
    setProject((p) => ({ ...p, frames: [...p.frames, ...mirror], updatedAt: Date.now() }));
    notify('Built Ping-Pong loop.', 'info');
  };

  const convertToHardwareFirmware = () => {
    const pal = ensureVibrantPalette(
      extractTopPalette(activeFrame?.colors ?? {}),
      buildPresetHwPalette(project.name, activeFrame?.colors)
    );
    const bestMode: ModeName = PRESET_TO_FIRMWARE_MODE[project.name] ?? 'wave';
    selectHardwareMode(bestMode, {
      palette: pal,
      colorSlot: 'rainbow',
      speed: Math.min(7, Math.max(1, Math.round(project.speedMultiplier * 4))),
      direction: project.direction === 'right_to_left' ? 1 : 0,
      activeThemeName: `${project.name} (HW ${MODE_LABELS[bestMode]})`,
    });
    notify(
      `Staged "${project.name}" as ${MODE_LABELS[bestMode]}. Click Apply to send to keyboard.`,
      'success'
    );
  };

  const stageFrameToStatic = () => {
    updateStaged({
      mode: 'per_key',
      perKey: { ...(activeFrame?.colors ?? {}) },
      activeThemeName: `${project.name} (Frame ${activeFrameIdx + 1})`,
    });
  };

  const exportAnimJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.anim.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importAnimJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AnimationProjectData;
      if (!Array.isArray(parsed.frames) || parsed.frames.length === 0) throw new Error('Invalid animation JSON');
      setProject(parsed);
      setActiveFrameIdx(0);
      notify(`Imported animation "${parsed.name}".`, 'success');
    } catch {
      notify('Invalid animation JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      {/* Pinned Resizable Keyboard Preview + Transport Bar */}
      <ResizablePreviewShell
        header={
          <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              className="studio-btn-accent px-2.5 py-1 text-[11px]"
            >
              {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                elapsedRef.current = 0;
                setActiveFrameIdx(0);
              }}
              className="studio-btn px-2 py-1 text-[11px]"
              title="Stop & Reset"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setProject((p) => ({ ...p, loop: !p.loop }))}
              className={`studio-btn px-2 py-1 text-[11px] ${project.loop ? 'border-accent text-accent' : ''}`}
              title="Loop Playback"
            >
              <Repeat className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setOnionSkin((v) => !v)}
              className={`studio-btn px-2 py-1 text-[11px] ${onionSkin ? 'border-accent text-accent' : ''}`}
              title="Onion Skin Previous Frame"
            >
              <Layers className="h-3 w-3" /> Onion
            </button>

            <span className="flex items-center gap-1 rounded-lg border border-slate-800 bg-obsidian-950 px-2 py-0.5 text-[10px] text-slate-300">
              Spd
              <input
                type="range"
                min={0.25}
                max={3}
                step={0.25}
                value={project.speedMultiplier}
                onChange={(e) => setProject((p) => ({ ...p, speedMultiplier: Number(e.target.value) }))}
                className="w-16"
              />
              <span className="font-mono text-white">{project.speedMultiplier}×</span>
            </span>

            <select
              value={project.direction}
              onChange={(e) => {
                const dir = e.target.value as AnimationDirection;
                setProject((p) => ({ ...p, direction: dir }));
              }}
              className="studio-input py-0.5 text-[10px]"
            >
              <option value="left_to_right">Left → Right</option>
              <option value="right_to_left">Right → Left</option>
              <option value="top_to_bottom">Top → Bottom</option>
              <option value="bottom_to_top">Bottom → Top</option>
              <option value="radial">Radial</option>
            </select>

            <select
              value={project.easing}
              onChange={(e) => setProject((p) => ({ ...p, easing: e.target.value as EasingCurve }))}
              className="studio-input py-0.5 text-[10px]"
            >
              <option value="linear">Linear</option>
              <option value="ease_in">Ease In</option>
              <option value="ease_out">Ease Out</option>
              <option value="ease_in_out">Ease In/Out</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="color"
              value={paintColor}
              onChange={(e) => setPaintColor(e.target.value.toUpperCase())}
              className="h-6 w-6 cursor-pointer rounded bg-transparent"
              title="Frame Paint Color"
            />
            <button
              type="button"
              onClick={convertToHardwareFirmware}
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
              title="Extracts 7 dominant colours and runs the closest verified GK-37 MCU mode (0 USB streaming)"
            >
              <Cpu className="mr-1 inline h-3 w-3" /> Send to HW MCU
            </button>
            <button
              type="button"
              onClick={stageFrameToStatic}
              className="studio-btn px-2 py-1 text-[11px]"
            >
              <Send className="h-3 w-3 text-accent" /> Stage Frame
            </button>
            <button
              type="button"
              onClick={() => void saveAnimationProject(project)}
              className="studio-btn px-2 py-1 text-[11px]"
            >
              <Save className="h-3 w-3 text-accent" /> Save
            </button>
          </div>
          </>
        }
      >
        {(heightPx) => (
          <KeyboardCanvas
            keyColors={liveColors}
            onionSkinColors={prevFrameColors}
            interactionMode="paint"
            activeColor={paintColor}
            onPaintKey={paintKeyOnFrame}
            highContrast={preferences.highContrastLegends}
            maxHeightPx={heightPx}
          />
        )}
      </ResizablePreviewShell>

      {/* Compact Horizontal Frame Timeline Strip */}
      <div className="studio-panel flex flex-shrink-0 items-center gap-2 px-3 py-2">
        <div className="flex flex-shrink-0 items-center gap-1">
          <button type="button" onClick={addFrame} className="studio-btn px-2 py-1 text-[10px]" title="Add Frame">
            <Plus className="h-3 w-3 text-accent" />
          </button>
          <button type="button" onClick={duplicateFrame} className="studio-btn px-2 py-1 text-[10px]" title="Duplicate Frame">
            <Copy className="h-3 w-3" />
          </button>
          <button type="button" onClick={autoTween} className="studio-btn px-2 py-1 text-[10px]" title="Insert 2 Auto-Tween Frames">
            <GitMerge className="h-3 w-3 text-accent" /> Tween
          </button>
          <button type="button" onClick={reverseFrames} className="studio-btn px-2 py-1 text-[10px]" title="Reverse Frames">
            <ArrowLeftRight className="h-3 w-3" />
          </button>
          <button type="button" onClick={pingPong} className="studio-btn px-2 py-1 text-[10px]" title="Ping-Pong Loop">
            PingPong
          </button>
          <button
            type="button"
            onClick={deleteFrame}
            disabled={project.frames.length <= 1}
            className="studio-btn border-rose-500/30 px-2 py-1 text-[10px] text-rose-300 disabled:opacity-35"
            title="Delete Frame"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>

        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
          {project.frames.map((fr, idx) => {
            const swatch = Object.values(fr.colors)[0] ?? '#1E293B';
            const active = idx === activeFrameIdx;
            return (
              <button
                key={fr.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveFrameIdx(idx);
                }}
                className={`flex flex-shrink-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] transition ${
                  active
                    ? 'border-accent bg-accent/15 text-white'
                    : 'border-slate-800 bg-obsidian-950 text-slate-400 hover:border-slate-600'
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: swatch }} />
                <span className="font-mono font-bold">F{idx + 1}</span>
                <span className="font-mono text-[9px] text-slate-500">{fr.durationMs}ms</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-shrink-0 items-center gap-1.5 text-[10px]">
          <input
            type="number"
            min={50}
            max={5000}
            step={50}
            value={activeFrame?.durationMs ?? 250}
            onChange={(e) => {
              const ms = Math.max(50, Number(e.target.value) || 250);
              setProject((p) => ({
                ...p,
                frames: p.frames.map((f, i) => (i === activeFrameIdx ? { ...f, durationMs: ms } : f)),
              }));
            }}
            className="studio-input w-16 py-0.5 font-mono text-[10px]"
            title="Frame Duration (ms)"
          />
          <button
            type="button"
            onClick={() => {
              const ms = activeFrame?.durationMs ?? 250;
              setProject((p) => ({ ...p, frames: p.frames.map((f) => ({ ...f, durationMs: ms })) }));
              notify(`Applied ${ms}ms to all ${project.frames.length} frames.`, 'info');
            }}
            className="studio-btn px-1.5 py-0.5 text-[9px]"
            title="Apply duration to all frames"
          >
            All
          </button>
          <span className="hidden font-mono text-[9px] text-slate-500 xl:inline">
            {(totalLoopMs / 1000).toFixed(2)}s
          </span>
          <button type="button" onClick={exportAnimJson} className="studio-btn px-1.5 py-1" title="Export Animation JSON">
            <Download className="h-3 w-3 text-accent" />
          </button>
          <input ref={importRef} type="file" accept=".json" onChange={(e) => void importAnimJson(e)} className="hidden" />
          <button type="button" onClick={() => importRef.current?.click()} className="studio-btn px-1.5 py-1" title="Import Animation JSON">
            <Upload className="h-3 w-3 text-accent" />
          </button>
        </div>
      </div>

      {/* Bottom Split: 22 Procedural Studio Animations + 12 Verified GK-37 Hardware MCU Modes */}
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5 overflow-hidden">
        {/* Left: 22 Procedural Animations */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col p-3 lg:col-span-7">
          <div className="mb-1.5 flex flex-shrink-0 items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Sparkles className="h-3.5 w-3.5 text-accent" /> Animations ({ANIMATION_PRESET_NAMES.length})
            </span>
            <div className="flex items-center gap-1.5">
              <select
                value={presetFrameCount}
                onChange={(e) => setPresetFrameCount(Number(e.target.value))}
                className="studio-input py-0.5 text-[10px]"
                title="Frames generated per preset"
              >
                {[4, 8, 12, 16].map((n) => (
                  <option key={n} value={n}>{n}f</option>
                ))}
              </select>
              <input
                type="text"
                value={presetSearch}
                onChange={(e) => setPresetSearch(e.target.value)}
                placeholder="Filter..."
                className="studio-input w-24 py-0.5 text-[10px]"
              />
            </div>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
            {ANIMATION_PRESET_NAMES.filter((n) => n.toLowerCase().includes(presetSearch.trim().toLowerCase())).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => loadPreset(preset)}
                className={`truncate rounded-lg border px-2 py-1.5 text-left text-[10px] font-semibold transition ${
                  project.name === preset
                    ? 'border-accent bg-accent/15 text-white'
                    : 'border-slate-800 bg-obsidian-950 text-slate-300 hover:border-accent/50 hover:text-white'
                }`}
                title={`${preset} → HW match: ${MODE_LABELS[PRESET_TO_FIRMWARE_MODE[preset] ?? 'wave']}`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Right: All 12 Verified GK-37 Firmware-Native MCU Animations */}
        <div className="studio-panel col-span-12 flex min-h-0 flex-col p-3 lg:col-span-5">
          <div className="mb-1.5 flex flex-shrink-0 items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Cpu className="h-3.5 w-3.5 text-emerald-400" /> Hardware Modes (12)
            </span>
            <span className="font-mono text-[10px] text-emerald-300">Runs on Chip</span>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 overflow-y-auto pr-1">
            {FIRMWARE_ANIMATION_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() =>
                  selectHardwareMode(m, {
                    colorSlot: m === 'static' ? 'custom' : 'rainbow',
                    activeThemeName: `HW ${MODE_LABELS[m]}`,
                  })
                }
                className={`rounded-lg border px-2 py-1.5 text-left text-[10px] font-semibold transition ${
                  staged.mode === m
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-obsidian-950 text-slate-300 hover:border-emerald-500/50 hover:text-white'
                }`}
              >
                {MODE_LABELS[m]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
