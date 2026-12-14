import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  Repeat,
  Plus,
  Copy,
  Trash2,
  ChevronLeft,
  ChevronRight,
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
import {
  AnimationProjectData,
  createFrameId,
  createProjectFromPreset,
  sampleAnimationAtTime,
} from '../effects/animationEngine';
import {
  ANIMATION_PRESET_NAMES,
  AnimationDirection,
  EasingCurve,
  lerpHex,
} from '../effects/generators';
import { GK37_KEYS } from '../keyboard/layout';
import { extractTopPalette } from '../utils/colorTools';

export const AnimationStudioPage: React.FC = () => {
  const { animations, saveAnimationProject, updateStaged, preferences, notify } = useStudio();

  const [project, setProject] = useState<AnimationProjectData>(() =>
    animations[0] ? { ...animations[0] } : createProjectFromPreset('Cyberpunk', 8, 280)
  );
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [onionSkin, setOnionSkin] = useState(true);
  const [paintColor, setPaintColor] = useState('#00E5FF');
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

  const handleLoadPreset = (presetName: string) => {
    setIsPlaying(false);
    elapsedRef.current = 0;
    setProject(createProjectFromPreset(presetName, 8, 280, project.direction));
    setActiveFrameIdx(0);
  };

  const handlePaintFrameKey = (keyId: string, hex: string) => {
    if (isPlaying) setIsPlaying(false);
    setProject((prev) => ({
      ...prev,
      frames: prev.frames.map((f, i) =>
        i === activeFrameIdx ? { ...f, colors: { ...f.colors, [keyId]: hex } } : f
      ),
    }));
  };

  const addFrame = () => {
    setIsPlaying(false);
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, { id: createFrameId(), colors: {}, durationMs: 300 });
    setProject({ ...project, frames: nextFrames });
    setActiveFrameIdx(activeFrameIdx + 1);
  };

  const duplicateFrame = () => {
    setIsPlaying(false);
    const cur = project.frames[activeFrameIdx];
    if (!cur) return;
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, {
      id: createFrameId(),
      colors: { ...cur.colors },
      durationMs: cur.durationMs,
    });
    setProject({ ...project, frames: nextFrames });
    setActiveFrameIdx(activeFrameIdx + 1);
  };

  /** Insert 2 smoothly tweened frames between the current frame and the next frame. */
  const insertTweenFrames = () => {
    if (project.frames.length < 2) {
      notify('Add at least 2 frames before generating tween transitions.', 'info');
      return;
    }
    setIsPlaying(false);
    const f1 = project.frames[activeFrameIdx];
    const f2 = project.frames[(activeFrameIdx + 1) % project.frames.length];
    const generated = [0.33, 0.67].map((t) => {
      const colors: Record<string, string> = {};
      for (const k of GK37_KEYS) {
        colors[k.keyId] = lerpHex(f1.colors[k.keyId] ?? '#141926', f2.colors[k.keyId] ?? '#141926', t);
      }
      return { id: createFrameId(), colors, durationMs: Math.round((f1.durationMs + f2.durationMs) / 2) };
    });
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, ...generated);
    setProject({ ...project, frames: nextFrames });
    notify('Inserted 2 smoothly interpolated tween frames.', 'success');
  };

  const reverseFrames = () => {
    setIsPlaying(false);
    setProject({ ...project, frames: [...project.frames].reverse() });
    setActiveFrameIdx(0);
    notify('Reversed frame order.', 'info');
  };

  const buildPingPong = () => {
    if (project.frames.length < 2) return;
    setIsPlaying(false);
    const mirror = project.frames
      .slice(1, -1)
      .reverse()
      .map((f) => ({ id: createFrameId(), colors: { ...f.colors }, durationMs: f.durationMs }));
    setProject({ ...project, frames: [...project.frames, ...mirror] });
    notify(`Appended ${mirror.length} mirrored frames for Ping-Pong bounce loop.`, 'success');
  };

  const applyDurationToAll = () => {
    const dur = activeFrame?.durationMs ?? 300;
    setProject({
      ...project,
      frames: project.frames.map((f) => ({ ...f, durationMs: dur })),
    });
    notify(`Applied ${dur}ms duration to all ${project.frames.length} frames.`, 'info');
  };

  const exportAnimationJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.firefly-anim.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported animation project JSON.', 'success');
  };

  const handleImportAnim = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AnimationProjectData;
      if (!Array.isArray(parsed.frames) || parsed.frames.length === 0) {
        throw new Error('Invalid animation JSON.');
      }
      setProject({ ...parsed, id: `anim_${Date.now().toString(36)}` });
      setActiveFrameIdx(0);
      notify(`Imported animation "${parsed.name}".`, 'success');
    } catch {
      notify('Invalid FireflyCtrl animation JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const convertToHardwarePalette = () => {
    const top7 = extractTopPalette(liveColors);
    updateStaged({
      mode: 'wave',
      colorSlot: 'rainbow',
      palette: top7,
      activeThemeName: `${project.name} (HW Wave)`,
    });
    notify(
      'Extracted top 7 colours into a Hardware-Native Wave effect (runs on keyboard MCU with 0 USB streaming)!',
      'success'
    );
  };

  const deleteFrame = () => {
    setIsPlaying(false);
    if (project.frames.length <= 1) {
      setProject({ ...project, frames: [{ id: createFrameId(), colors: {}, durationMs: 300 }] });
      setActiveFrameIdx(0);
      return;
    }
    const nextFrames = project.frames.filter((_, i) => i !== activeFrameIdx);
    setProject({ ...project, frames: nextFrames });
    setActiveFrameIdx(Math.min(activeFrameIdx, nextFrames.length - 1));
  };

  const moveFrame = (delta: number) => {
    const target = activeFrameIdx + delta;
    if (target < 0 || target >= project.frames.length) return;
    const nextFrames = [...project.frames];
    [nextFrames[activeFrameIdx], nextFrames[target]] = [nextFrames[target], nextFrames[activeFrameIdx]];
    setProject({ ...project, frames: nextFrames });
    setActiveFrameIdx(target);
  };

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={project.name}
            onChange={(e) => setProject({ ...project, name: e.target.value })}
            className="studio-input w-44 font-semibold"
            placeholder="Animation name"
          />
          <select
            value={ANIMATION_PRESET_NAMES.includes(project.name) ? project.name : ''}
            onChange={(e) => e.target.value && handleLoadPreset(e.target.value)}
            className="studio-input text-xs"
          >
            <option value="">Load Preset...</option>
            {ANIMATION_PRESET_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-950 px-2.5 py-1.5 text-xs">
            <input
              type="color"
              value={paintColor}
              onChange={(e) => setPaintColor(e.target.value.toUpperCase())}
              className="h-4 w-5 cursor-pointer bg-transparent"
            />
          </label>
          <button type="button" onClick={() => void saveAnimationProject(project)} className="studio-btn py-1.5 text-xs">
            <Save className="h-3.5 w-3.5 text-accent" /> Save
          </button>
          <button type="button" onClick={exportAnimationJson} className="studio-btn py-1.5 text-xs" title="Export Animation JSON">
            <Download className="h-3.5 w-3.5" />
          </button>
          <input ref={importRef} type="file" accept=".json" onChange={(e) => void handleImportAnim(e)} className="hidden" />
          <button type="button" onClick={() => importRef.current?.click()} className="studio-btn py-1.5 text-xs" title="Import Animation JSON">
            <Upload className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={convertToHardwarePalette}
            className="studio-btn border-emerald-500/40 bg-emerald-500/10 py-1.5 text-xs text-emerald-200"
            title="Extract top 7 colours into a Firmware-Native Wave effect"
          >
            <Cpu className="h-3.5 w-3.5" /> To HW Wave
          </button>
          <button
            type="button"
            onClick={() => {
              updateStaged({
                mode: 'per_key',
                perKey: { ...liveColors },
                activeThemeName: `${project.name} (Frame ${activeFrameIdx + 1})`,
              });
              notify(`Staged Frame #${activeFrameIdx + 1} as Per-Key Static.`, 'info');
            }}
            className="studio-btn-accent py-1.5 text-xs"
          >
            <Send className="h-3.5 w-3.5" /> Stage Frame
          </button>
        </div>
      </div>

      {/* Interactive Preview with Onion Skinning */}
      <KeyboardCanvas
        keyColors={liveColors}
        onionSkinColors={prevFrameColors}
        interactionMode="paint"
        activeColor={paintColor}
        onPaintKey={handlePaintFrameKey}
        highContrast={preferences.highContrastLegends}
      />

      {/* Playback & Settings */}
      <div className="studio-panel grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        <div className="flex flex-wrap items-center gap-1.5 lg:col-span-5">
          <button type="button" onClick={() => setIsPlaying((p) => !p)} className="studio-btn-accent px-3.5 py-2 text-xs">
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              elapsedRef.current = 0;
              setActiveFrameIdx(0);
            }}
            className="studio-btn py-2 text-xs"
          >
            <Square className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setProject({ ...project, loop: !project.loop })}
            className={`studio-btn py-2 text-xs ${project.loop ? 'border-accent/50 bg-accent/15 text-accent' : ''}`}
          >
            <Repeat className="h-3.5 w-3.5" /> Loop
          </button>
          <button
            type="button"
            onClick={() => setProject({ ...project, interpolate: !project.interpolate })}
            className={`studio-btn py-2 text-xs ${project.interpolate ? 'border-accent/50 bg-accent/15 text-accent' : ''}`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Blend
          </button>
          <button
            type="button"
            onClick={() => setOnionSkin((v) => !v)}
            title="Show ghost overlay of previous frame while painting"
            className={`studio-btn py-2 text-xs ${onionSkin ? 'border-accent/50 bg-accent/15 text-accent' : ''}`}
          >
            <Layers className="h-3.5 w-3.5" /> Onion
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
          <div>
            <div className="mb-1 flex justify-between text-[11px] text-slate-400">
              <span>Speed</span>
              <span className="font-mono">{project.speedMultiplier.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={3.0}
              step={0.1}
              value={project.speedMultiplier}
              onChange={(e) => setProject({ ...project, speedMultiplier: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
              <span>Duration (ms)</span>
              <button type="button" onClick={applyDurationToAll} className="text-[10px] text-accent hover:underline">
                All
              </button>
            </div>
            <input
              type="number"
              min={50}
              max={5000}
              step={50}
              value={activeFrame?.durationMs ?? 300}
              onChange={(e) => {
                const clamped = Math.max(50, Math.min(5000, Number(e.target.value) || 50));
                setProject((prev) => ({
                  ...prev,
                  frames: prev.frames.map((f, i) => (i === activeFrameIdx ? { ...f, durationMs: clamped } : f)),
                }));
              }}
              className="studio-input w-full font-mono text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Easing</label>
            <select
              value={project.easing}
              onChange={(e) => setProject({ ...project, easing: e.target.value as EasingCurve })}
              className="studio-input w-full text-xs"
            >
              <option value="linear">Linear</option>
              <option value="ease_in">Ease In</option>
              <option value="ease_out">Ease Out</option>
              <option value="ease_in_out">Ease In-Out</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Direction</label>
            <select
              value={project.direction}
              onChange={(e) => {
                const dir = e.target.value as AnimationDirection;
                if (ANIMATION_PRESET_NAMES.includes(project.name)) {
                  const rebuilt = createProjectFromPreset(project.name, project.frames.length, activeFrame?.durationMs ?? 280, dir);
                  setProject({ ...rebuilt, id: project.id, easing: project.easing, speedMultiplier: project.speedMultiplier, loop: project.loop, interpolate: project.interpolate });
                } else {
                  setProject({ ...project, direction: dir });
                }
              }}
              className="studio-input w-full text-xs"
            >
              <option value="left_to_right">Left → Right</option>
              <option value="right_to_left">Right → Left</option>
              <option value="top_to_bottom">Top → Bottom</option>
              <option value="bottom_to_top">Bottom → Top</option>
              <option value="radial">Radial</option>
            </select>
          </div>
        </div>
      </div>

      {/* Frame Timeline with Tween / Reverse / Ping-Pong */}
      <div className="studio-panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-white">
            Timeline ({project.frames.length} Frames) — 0 USB writes during preview
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={addFrame} className="studio-btn py-1 text-xs">
              <Plus className="h-3.5 w-3.5 text-accent" /> Add
            </button>
            <button type="button" onClick={duplicateFrame} className="studio-btn py-1 text-xs">
              <Copy className="h-3.5 w-3.5" /> Dup
            </button>
            <button type="button" onClick={insertTweenFrames} className="studio-btn py-1 text-xs" title="Insert 2 smoothly interpolated frames">
              <GitMerge className="h-3.5 w-3.5 text-accent" /> Auto-Tween
            </button>
            <button type="button" onClick={reverseFrames} className="studio-btn py-1 text-xs" title="Reverse frame order">
              <ArrowLeftRight className="h-3.5 w-3.5" /> Reverse
            </button>
            <button type="button" onClick={buildPingPong} className="studio-btn py-1 text-xs" title="Append mirrored bounce frames">
              Ping-Pong
            </button>
            <button type="button" onClick={() => moveFrame(-1)} className="studio-btn px-2 py-1">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => moveFrame(1)} className="studio-btn px-2 py-1">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={deleteFrame} className="studio-btn py-1 text-xs text-rose-300">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {project.frames.map((frame, idx) => {
            const sampleKeys = ['ESC', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', 'ENTER'];
            return (
              <button
                key={frame.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveFrameIdx(idx);
                }}
                className={`flex w-28 flex-shrink-0 flex-col gap-1.5 rounded-xl border p-2 text-left transition ${
                  idx === activeFrameIdx
                    ? 'border-accent bg-accent/15 shadow-glow'
                    : 'border-slate-800 bg-obsidian-950 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold text-white">F{idx + 1}</span>
                  <span className="font-mono text-slate-400">{frame.durationMs}ms</span>
                </div>
                <div className="grid grid-cols-6 gap-0.5 rounded bg-obsidian-900 p-1">
                  {sampleKeys.map((kid) => (
                    <span
                      key={kid}
                      className="h-2.5 rounded-[2px]"
                      style={{ backgroundColor: frame.colors[kid] || '#1e293b' }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {animations.length > 0 && (
        <div className="studio-panel p-4">
          <div className="mb-2 text-xs font-bold text-white">Saved Animation Projects (IndexedDB)</div>
          <div className="flex flex-wrap gap-2">
            {animations.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  elapsedRef.current = 0;
                  setProject(a);
                  setActiveFrameIdx(0);
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs transition ${
                  a.id === project.id
                    ? 'border-accent bg-accent/15 text-white'
                    : 'border-slate-800 bg-obsidian-950 text-slate-300 hover:border-slate-600'
                }`}
              >
                {a.name} ({a.frames.length}f)
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
