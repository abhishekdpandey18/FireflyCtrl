/**
 * Frame-based Animation Engine for FireflyCtrl Web Animation Studio.
 * Completely independent of USB hardware — supports smooth interpolated
 * playback, frame durations, easing curves, direction, looping, and JSON export.
 */

import { GK37_KEYS } from '../keyboard/layout';
import {
  AnimationDirection,
  EasingCurve,
  applyEasing,
  generateAnimationFrames,
  lerpHex,
} from './generators';

export interface AnimationFrameData {
  id: string;
  colors: Record<string, string>;
  durationMs: number;
}

export interface AnimationProjectData {
  id: string;
  version: number;
  name: string;
  loop: boolean;
  speedMultiplier: number;
  easing: EasingCurve;
  direction: AnimationDirection;
  interpolate: boolean;
  frames: AnimationFrameData[];
  updatedAt: number;
}

export function createFrameId(): string {
  return `frame_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyProject(name = 'Untitled Animation'): AnimationProjectData {
  return {
    id: `anim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    version: 1,
    name,
    loop: true,
    speedMultiplier: 1.0,
    easing: 'ease_in_out',
    direction: 'left_to_right',
    interpolate: true,
    frames: [{ id: createFrameId(), colors: {}, durationMs: 350 }],
    updatedAt: Date.now(),
  };
}

export function createProjectFromPreset(
  presetName: string,
  numFrames = 8,
  durationMs = 300,
  direction: AnimationDirection = 'left_to_right'
): AnimationProjectData {
  const rawFrames = generateAnimationFrames(presetName, numFrames, direction);
  return {
    id: `anim_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    version: 1,
    name: presetName,
    loop: true,
    speedMultiplier: 1.0,
    easing: 'ease_in_out',
    direction,
    interpolate: true,
    frames: rawFrames.map((colors) => ({
      id: createFrameId(),
      colors,
      durationMs,
    })),
    updatedAt: Date.now(),
  };
}

export function sampleAnimationAtTime(
  project: AnimationProjectData,
  elapsedMs: number
): { frameIndex: number; colors: Record<string, string>; progress: number } {
  const { frames, speedMultiplier, loop, interpolate, easing } = project;
  if (!frames.length) {
    return { frameIndex: 0, colors: {}, progress: 0 };
  }

  const spd = Math.max(0.1, speedMultiplier || 1);
  const durations = frames.map((f) => Math.max(50, f.durationMs / spd));
  const total = durations.reduce((sum, d) => sum + d, 0);

  if (total <= 0) {
    return { frameIndex: 0, colors: { ...frames[0].colors }, progress: 0 };
  }

  const t = loop ? ((elapsedMs % total) + total) % total : Math.min(Math.max(0, elapsedMs), total - 0.001);
  let acc = 0;
  let idx = 0;
  let localT = 0;

  for (let i = 0; i < durations.length; i++) {
    const dur = durations[i];
    if (t < acc + dur || i === durations.length - 1) {
      idx = i;
      localT = dur > 0 ? (t - acc) / dur : 0;
      break;
    }
    acc += dur;
  }

  const curColors = frames[idx].colors;
  if (!interpolate || frames.length === 1) {
    return { frameIndex: idx, colors: { ...curColors }, progress: t / total };
  }

  const nextIdx = loop ? (idx + 1) % frames.length : Math.min(idx + 1, frames.length - 1);
  const nextColors = frames[nextIdx].colors;
  const eased = applyEasing(localT, easing);

  const blended: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    const c1 = curColors[k.keyId] ?? '#141926';
    const c2 = nextColors[k.keyId] ?? '#141926';
    blended[k.keyId] = lerpHex(c1, c2, eased);
  }

  return { frameIndex: idx, colors: blended, progress: t / total };
}
