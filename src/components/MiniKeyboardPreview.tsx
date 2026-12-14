import React, { useEffect, useMemo, useRef } from 'react';
import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS } from '../keyboard/layout';
import { renderHardwareEffectFrame } from '../effects/effectEngine';
import { generateAnimationFrames, generatePerKeyDesign } from '../effects/generators';
import type { ColorSlotName, ModeName } from '../hardware/protocol';

// Shared throttled animation clock (~18fps) so 15+ mini keyboards animate smoothly with minimal CPU
type ClockListener = (elapsedSec: number) => void;
const clockListeners = new Set<ClockListener>();
let clockRaf = 0;
let clockStart = 0;
let lastEmit = 0;

function startSharedClock() {
  if (clockRaf) return;
  clockStart = performance.now();
  lastEmit = 0;
  const tick = (now: number) => {
    if (clockListeners.size === 0) {
      clockRaf = 0;
      return;
    }
    if (!document.hidden && now - lastEmit >= 55) {
      lastEmit = now;
      const elapsed = (now - clockStart) / 1000;
      clockListeners.forEach((fn) => fn(elapsed));
    }
    clockRaf = requestAnimationFrame(tick);
  };
  clockRaf = requestAnimationFrame(tick);
}

function subscribeSharedClock(fn: ClockListener): () => void {
  clockListeners.add(fn);
  startSharedClock();
  return () => {
    clockListeners.delete(fn);
  };
}

// Cache pre-rendered procedural animation frames & per-key designs for thumbnails
const animFrameCache = new Map<string, Record<string, string>[]>();
const perKeyDesignCache = new Map<string, Record<string, string>>();

function getCachedAnimationFrames(presetName: string): Record<string, string>[] {
  let frames = animFrameCache.get(presetName);
  if (!frames) {
    frames = generateAnimationFrames(presetName, 16, 'left_to_right');
    animFrameCache.set(presetName, frames);
  }
  return frames;
}

function getCachedPerKeyDesign(designName: string): Record<string, string> {
  let map = perKeyDesignCache.get(designName);
  if (!map) {
    map = generatePerKeyDesign(designName);
    perKeyDesignCache.set(designName, map);
  }
  return map;
}

export interface MiniKeyboardPreviewProps {
  mode: ModeName;
  brightness?: number;
  speed?: number;
  direction?: number;
  colorSlot?: ColorSlotName;
  palette?: string[];
  perKey?: Record<string, string>;
  designName?: string;
  animationPreset?: string;
  reducedMotion?: boolean;
  height?: number;
  className?: string;
}

const LOGICAL_W = 300;
const LOGICAL_H = 104;
const PAD_X = 7;
const PAD_Y = 7;
const SCALE_X = (LOGICAL_W - PAD_X * 2) / BOARD_WIDTH_U;
const SCALE_Y = (LOGICAL_H - PAD_Y * 2) / BOARD_HEIGHT_U;
const SCALE = Math.min(SCALE_X, SCALE_Y);
const OFFSET_X = (LOGICAL_W - BOARD_WIDTH_U * SCALE) / 2;
const OFFSET_Y = (LOGICAL_H - BOARD_HEIGHT_U * SCALE) / 2;

function drawBoard(ctx: CanvasRenderingContext2D, keyColors: Record<string, string>) {
  ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

  // Dark matte chassis
  ctx.fillStyle = '#090c13';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(1, 1, LOGICAL_W - 2, LOGICAL_H - 2, 7);
  ctx.fill();
  ctx.stroke();

  // Inner plate recess
  ctx.fillStyle = '#05070b';
  ctx.beginPath();
  ctx.roundRect(OFFSET_X - 2.5, OFFSET_Y - 2.5, BOARD_WIDTH_U * SCALE + 5, BOARD_HEIGHT_U * SCALE + 5, 4);
  ctx.fill();

  for (const k of GK37_KEYS) {
    const x = OFFSET_X + k.x * SCALE + 0.8;
    const y = OFFSET_Y + k.y * SCALE + 0.8;
    const w = Math.max(2, k.w * SCALE - 1.6);
    const h = Math.max(2, k.h * SCALE - 1.6);
    const col = keyColors[k.keyId] || '#1e293b';

    // Keycap base
    ctx.fillStyle = '#111622';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 2);
    ctx.fill();

    // Keycap LED fill
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.roundRect(x + 0.6, y + 0.6, Math.max(1, w - 1.2), Math.max(1, h - 1.2), 1.5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

export const MiniKeyboardPreview: React.FC<MiniKeyboardPreviewProps> = React.memo(({
  mode,
  brightness = 56,
  speed = 4,
  direction = 0,
  colorSlot = 'rainbow',
  palette = ['#00E5FF', '#A855F7', '#FF007F', '#22C55E', '#F97316', '#38BDF8', '#FFFFFF'],
  perKey,
  designName,
  animationPreset,
  reducedMotion = false,
  height = 84,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const staticDesign = useMemo(
    () => (designName ? getCachedPerKeyDesign(designName) : null),
    [designName]
  );

  const animFrames = useMemo(
    () => (animationPreset ? getCachedAnimationFrames(animationPreset) : null),
    [animationPreset]
  );

  const isAnimated =
    !reducedMotion &&
    (Boolean(animFrames) || (mode !== 'static' && mode !== 'per_key' && !staticDesign));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const renderAt = (elapsed: number) => {
      if (animFrames && animFrames.length > 0) {
        const fps = 4 + speed * 1.4;
        const idx = Math.floor(elapsed * fps) % animFrames.length;
        drawBoard(ctx, animFrames[idx]);
        return;
      }

      if (staticDesign) {
        drawBoard(ctx, staticDesign);
        return;
      }

      const phase = elapsed * (0.45 + speed * 0.45);
      const colors = renderHardwareEffectFrame({
        modeName: mode,
        phase,
        brightness: Math.max(24, brightness),
        direction,
        colorSlot,
        paletteHex: palette,
        perKeyColors: perKey ?? {},
      });
      drawBoard(ctx, colors);
    };

    renderAt(0.35);

    if (!isAnimated) return;
    return subscribeSharedClock(renderAt);
  }, [
    animFrames,
    staticDesign,
    mode,
    brightness,
    speed,
    direction,
    colorSlot,
    palette,
    perKey,
    isAnimated,
  ]);

  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-hidden rounded-lg bg-[#070a10] p-1 ${className}`}
      style={{ height: `${height}px` }}
    >
      <canvas
        ref={canvasRef}
        className="h-full w-auto max-w-full object-contain"
        style={{ aspectRatio: `${LOGICAL_W} / ${LOGICAL_H}` }}
      />
    </div>
  );
});
MiniKeyboardPreview.displayName = 'MiniKeyboardPreview';
