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
} from '../effects/generators';

export const AnimationStudioPage: React.FC = () => {
  const { animations, saveAnimationProject, updateStaged, notify } = useStudio();

  const [project, setProject] = useState<AnimationProjectData>(() =>
    animations[0] ? { ...animations[0] } : createProjectFromPreset('Cyberpunk', 8, 280)
  );
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [paintColor, setPaintColor] = useState('#00E5FF');
  const [liveColors, setLiveColors] = useState<Record<string, string>>(
    () => project.frames[0]?.colors ?? {}
  );

  const elapsedRef = useRef(0);

  // Sync preview when not playing
  useEffect(() => {
    if (!isPlaying) {
      setLiveColors(project.frames[activeFrameIdx]?.colors ?? {});
    }
  }, [project, activeFrameIdx, isPlaying]);

  // Smooth local requestAnimationFrame playback (strictly zero USB writes)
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

  const handleLoadPreset = (presetName: string) => {
    setIsPlaying(false);
    elapsedRef.current = 0;
    const next = createProjectFromPreset(presetName, 8, 280, project.direction);
    setProject(next);
    setActiveFrameIdx(0);
  };

  const handlePaintFrameKey = (keyId: string, hex: string) => {
    if (isPlaying) setIsPlaying(false);
    setProject((prev) => {
      const frames = prev.frames.map((f, i) =>
        i === activeFrameIdx ? { ...f, colors: { ...f.colors, [keyId]: hex } } : f
      );
      return { ...prev, frames };
    });
  };

  const addFrame = () => {
    setIsPlaying(false);
    const nextFrames = [...project.frames];
    nextFrames.splice(activeFrameIdx + 1, 0, {
      id: createFrameId(),
      colors: {},
      durationMs: 300,
    });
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

  const deleteFrame = () => {
    setIsPlaying(false);
    if (project.frames.length <= 1) {
      setProject({
        ...project,
        frames: [{ id: createFrameId(), colors: {}, durationMs: 300 }],
      });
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
    [nextFrames[activeFrameIdx], nextFrames[target]] = [
      nextFrames[target],
      nextFrames[activeFrameIdx],
    ];
    setProject({ ...project, frames: nextFrames });
    setActiveFrameIdx(target);
  };

  const updateFrameDuration = (durationMs: number) => {
    const clamped = Math.max(50, Math.min(5000, durationMs));
    setProject((prev) => ({
      ...prev,
      frames: prev.frames.map((f, i) => (i === activeFrameIdx ? { ...f, durationMs: clamped } : f)),
    }));
  };

  const stageCurrentFrameForHardware = () => {
    updateStaged({
      mode: 'per_key',
      perKey: { ...liveColors },
      activeThemeName: `${project.name} (Frame ${activeFrameIdx + 1})`,
    });
    notify(
      `Staged Frame #${activeFrameIdx + 1} as Per-Key Static. Click Apply in top bar to write safely.`,
      'info'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={project.name}
            onChange={(e) => setProject({ ...project, name: e.target.value })}
            className="studio-input w-48 font-semibold"
            placeholder="Animation name"
          />
          <select
            value={ANIMATION_PRESET_NAMES.includes(project.name) ? project.name : ''}
            onChange={(e) => e.target.value && handleLoadPreset(e.target.value)}
            className="studio-input text-xs"
          >
            <option value="">Load Animation Preset...</option>
            {ANIMATION_PRESET_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-950 px-2.5 py-1.5 text-xs">
            <span className="text-slate-400">Paint</span>
            <input
              type="color"
              value={paintColor}
              onChange={(e) => setPaintColor(e.target.value.toUpperCase())}
              className="h-4 w-6 cursor-pointer bg-transparent"
            />
          </label>
          <button
            type="button"
            onClick={() => void saveAnimationProject(project)}
            className="studio-btn text-xs"
          >
            <Save className="h-3.5 w-3.5 text-accent" /> Save Project
          </button>
          <button
            type="button"
            onClick={stageCurrentFrameForHardware}
            className="studio-btn-accent py-1.5 text-xs"
            title="Animation preview runs locally with 0 USB writes. Stage a single frame for hardware Per-Key upload."
          >
            <Send className="h-3.5 w-3.5" /> Stage Frame to HW
          </button>
        </div>
      </div>

      {/* Interactive Keyboard Preview */}
      <KeyboardCanvas
        keyColors={liveColors}
        interactionMode="paint"
        activeColor={paintColor}
        onPaintKey={handlePaintFrameKey}
      />

      {/* Playback & Settings Bar */}
      <div className="studio-panel grid grid-cols-1 gap-4 p-4 lg:grid-cols-12">
        {/* Playback controls */}
        <div className="flex flex-wrap items-center gap-2 lg:col-span-5">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="studio-btn-accent px-4 py-2 text-xs"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isPlaying ? 'Pause' : 'Play Preview'}</span>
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
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
          <button
            type="button"
            onClick={() => setProject({ ...project, loop: !project.loop })}
            className={`studio-btn py-2 text-xs ${
              project.loop ? 'border-accent/50 bg-accent/15 text-accent' : ''
            }`}
          >
            <Repeat className="h-3.5 w-3.5" /> Loop
          </button>
          <button
            type="button"
            onClick={() => setProject({ ...project, interpolate: !project.interpolate })}
            className={`studio-btn py-2 text-xs ${
              project.interpolate ? 'border-accent/50 bg-accent/15 text-accent' : ''
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Smooth Blend
          </button>
        </div>

        {/* Speed, Easing, Direction, Frame Duration */}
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
              onChange={(e) =>
                setProject({ ...project, speedMultiplier: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-slate-400">Frame Duration (ms)</label>
            <input
              type="number"
              min={50}
              max={5000}
              step={50}
              value={activeFrame?.durationMs ?? 300}
              onChange={(e) => updateFrameDuration(Number(e.target.value))}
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
            <label className="mb-1 block text-[11px] text-slate-400">Preset Direction</label>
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

      {/* Frame Timeline */}
      <div className="studio-panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-white">
            Timeline ({project.frames.length} Frames) — Zero USB writes during preview
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={addFrame} className="studio-btn py-1 text-xs">
              <Plus className="h-3.5 w-3.5 text-accent" /> Add
            </button>
            <button type="button" onClick={duplicateFrame} className="studio-btn py-1 text-xs">
              <Copy className="h-3.5 w-3.5" /> Duplicate
            </button>
            <button type="button" onClick={() => moveFrame(-1)} className="studio-btn py-1 text-xs">
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => moveFrame(1)} className="studio-btn py-1 text-xs">
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={deleteFrame} className="studio-btn py-1 text-xs text-rose-300">
              <Trash2 className="h-3.5 w-3.5" /> Delete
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

      {/* Saved Animations in IndexedDB */}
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
