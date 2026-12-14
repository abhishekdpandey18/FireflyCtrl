/**
 * Local preview rendering engine for hardware-native and per-key effects.
 * Strictly zero USB writes — runs locally at 30–60fps for smooth visual feedback.
 */

import { ColorSlotName, ModeName, hexToRgb8, rgb8ToHex } from '../hardware/protocol';
import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS } from '../keyboard/layout';
import { multiStop } from './generators';

const DEFAULT_FALLBACK_PALETTE = [
  '#FF0000',
  '#00FF00',
  '#FFFF00',
  '#0000FF',
  '#00FFFF',
  '#FF00FF',
  '#00E5FF',
];

const SLOT_IDX_MAP: Record<Exclude<ColorSlotName, 'rainbow'>, number> = {
  red: 0,
  green: 1,
  yellow: 2,
  blue: 3,
  cyan: 4,
  magenta: 5,
  custom: 6,
};

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function renderHardwareEffectFrame(params: {
  modeName: ModeName;
  phase: number;
  brightness: number;
  direction: number;
  colorSlot: ColorSlotName;
  paletteHex: string[];
  perKeyColors: Record<string, string>;
}): Record<string, string> {
  const { modeName, phase, brightness, direction, colorSlot, paletteHex, perKeyColors } = params;
  const scale = Math.max(0, Math.min(1, brightness / 63));
  if (scale <= 0.01) {
    const off: Record<string, string> = {};
    for (const k of GK37_KEYS) off[k.keyId] = '#141926';
    return off;
  }

  if (modeName === 'per_key') {
    const out: Record<string, string> = {};
    for (const k of GK37_KEYS) {
      const hx = perKeyColors[k.keyId];
      if (hx) {
        const [r, g, b] = hexToRgb8(hx);
        out[k.keyId] = rgb8ToHex(r * scale, g * scale, b * scale);
      } else {
        out[k.keyId] = '#141926';
      }
    }
    return out;
  }

  const pal = paletteHex.length === 7 ? paletteHex : DEFAULT_FALLBACK_PALETTE;
  const singleHex = colorSlot !== 'rainbow' ? pal[SLOT_IDX_MAP[colorSlot] ?? 6] : null;
  const p = phase * (direction === 0 ? 1 : -1);
  const out: Record<string, string> = {};

  for (const k of GK37_KEYS) {
    const nx = (k.x + k.w * 0.5) / BOARD_WIDTH_U;
    const ny = (k.y + k.h * 0.5) / BOARD_HEIGHT_U;
    let localScale = scale;
    let hx: string;

    if (singleHex && modeName === 'static') {
      hx = singleHex;
    } else if (modeName === 'breathe') {
      localScale *= 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(p * 1.4));
      hx = singleHex ?? multiStop(pal, positiveMod(p * 0.1, 1));
    } else if (modeName === 'swirl') {
      const ang = positiveMod(Math.atan2(ny - 0.5, nx - 0.5) / (2 * Math.PI) + 0.5 - p * 0.25, 1);
      hx = singleHex ?? multiStop(pal, ang);
    } else if (
      modeName === 'wave' ||
      modeName === 'wave_diagonal' ||
      modeName === 'neon' ||
      modeName === 'fade'
    ) {
      const t = positiveMod(nx + (modeName === 'wave_diagonal' ? ny * 0.45 : 0) - p * 0.22, 1);
      hx = singleHex ?? multiStop(pal, t);
    } else if (modeName === 'raindrop' || modeName === 'little_stars') {
      const v = 0.5 + 0.5 * Math.sin(nx * 23 + ny * 17 + p * 1.3);
      localScale *= 0.2 + 0.8 * v * v;
      hx = singleHex ?? multiStop(pal, positiveMod(nx + p * 0.2, 1));
    } else if (modeName === 'ripple' || modeName === 'laser' || modeName === 'reactive') {
      const d = Math.abs(Math.hypot(nx - 0.5, ny - 0.5) - positiveMod(p * 0.3, 0.8));
      const glow = Math.max(0.25, 1 - d * 2.5);
      localScale *= glow;
      hx = singleHex ?? multiStop(pal, positiveMod(nx * 0.6 + p * 0.2, 1));
    } else {
      hx = singleHex ?? multiStop(pal, nx);
    }

    const [r, g, b] = hexToRgb8(hx);
    out[k.keyId] = rgb8ToHex(r * localScale, g * localScale, b * localScale);
  }

  return out;
}
