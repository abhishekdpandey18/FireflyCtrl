/**
 * Color harmony, gradient presets, per-key matrix transforms,
 * DOM KeyboardEvent.code -> GK-37 keyId mapping, and SVG-to-PNG export utilities.
 */

import { hexToRgb8, rgb8ToHex } from '../hardware/protocol';
import { BOARD_WIDTH_U, GK37_KEYS, GK37_KEY_MAP } from '../keyboard/layout';

export type HarmonyKind =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split_complementary'
  | 'monochromatic';

export interface GradientPreset {
  name: string;
  stops: [string, string, string];
  angle: number;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
  { name: 'Cyberpunk', stops: ['#00E5FF', '#A855F7', '#FF007F'], angle: 0 },
  { name: 'Sunset', stops: ['#2B1055', '#F97316', '#FACC15'], angle: 90 },
  { name: 'Aurora', stops: ['#001F54', '#00E5FF', '#00E676'], angle: 30 },
  { name: 'Miami Vice', stops: ['#00F5D4', '#9B5DE5', '#F15BB5'], angle: 45 },
  { name: 'Inferno', stops: ['#7F1D1D', '#EF4444', '#FACC15'], angle: 0 },
  { name: 'Ocean Abyss', stops: ['#03045E', '#0077B6', '#48CAE4'], angle: 90 },
  { name: 'Toxic Bio', stops: ['#1A0033', '#7C3AED', '#39FF14'], angle: 15 },
  { name: 'Sakura', stops: ['#FCE7F3', '#F472B6', '#BE185D'], angle: 0 },
  { name: 'Fire & Ice', stops: ['#00E5FF', '#FFFFFF', '#FF1744'], angle: 0 },
  { name: 'Gold & Obsidian', stops: ['#111827', '#B45309', '#FACC15'], angle: 45 },
];


export function isValidHex(hex: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(hex.trim());
}

/** Convert 8-bit RGB (0..255) to HSV (h: 0..360, s: 0..100, v: 0..100). */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = Math.max(0, Math.min(255, r)) / 255;
  const gn = Math.max(0, Math.min(255, g)) / 255;
  const bn = Math.max(0, Math.min(255, b)) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return [h, s, v];
}

/** Convert HSV (h: 0..360, s: 0..100, v: 0..100) to 8-bit RGB (0..255). */
export function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;
  let r = 0, g = 0, b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

export function hexToHsv(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb8(hex);
  return rgbToHsv(r, g, b);
}

export function hsvToHex(h: number, s: number, v: number): string {
  return rgb8ToHex(...hsvToRgb(h, s, v));
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** Generate a 7-color harmonious palette from a single base HEX colour. */
export function generateHarmonyPalette(baseHex: string, kind: HarmonyKind): string[] {
  const [r, g, b] = hexToRgb8(baseHex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const sat = Math.max(0.45, s);
  const lit = Math.max(0.3, Math.min(0.68, l));

  const mk = (dh: number, ds = sat, dl = lit) => rgb8ToHex(...hslToRgb(h + dh, ds, dl));

  switch (kind) {
    case 'complementary':
      return [mk(0), mk(10, sat, 0.42), mk(180), mk(170, sat, 0.62), mk(190), mk(0, sat * 0.6, 0.72), baseHex.toUpperCase()];
    case 'analogous':
      return [mk(-45), mk(-30), mk(-15), mk(0), mk(15), mk(30), baseHex.toUpperCase()];
    case 'triadic':
      return [mk(0), mk(120), mk(240), mk(60, sat, 0.58), mk(180, sat, 0.58), mk(300, sat, 0.58), baseHex.toUpperCase()];
    case 'split_complementary':
      return [mk(0), mk(150), mk(210), mk(150, sat, 0.65), mk(210, sat, 0.65), mk(0, sat * 0.7, 0.7), baseHex.toUpperCase()];
    case 'monochromatic':
      return [
        mk(0, sat, 0.22),
        mk(0, sat, 0.34),
        mk(0, sat, 0.46),
        mk(0, sat, 0.56),
        mk(0, sat, 0.68),
        mk(0, sat * 0.85, 0.8),
        baseHex.toUpperCase(),
      ];
  }
}

const VIBRANT_FALLBACK_PALETTE = [
  '#FF004C',
  '#FF7A00',
  '#FFE600',
  '#00E676',
  '#00E5FF',
  '#7C3AED',
  '#FF00AA',
];

function isDarkColor(hex: string): boolean {
  try {
    const [r, g, b] = hexToRgb8(hex);
    return Math.max(r, g, b) < 42;
  } catch {
    return true;
  }
}

/** Ensure a 7-slot palette has distinct, vibrant colours (never all-black or all-identical single colour). */
export function ensureVibrantPalette(palette: string[]): string[] {
  const cleaned = (palette || [])
    .map((h) => sanitizeHex(h, '#00E5FF'))
    .filter((h) => !isDarkColor(h));
  const unique = Array.from(new Set(cleaned));
  if (unique.length <= 1) {
    const base = unique[0] ?? '#00E5FF';
    return [...VIBRANT_FALLBACK_PALETTE.slice(0, 6), base];
  }
  const out: string[] = [];
  for (let i = 0; i < 7; i++) {
    out.push(unique[i] ?? VIBRANT_FALLBACK_PALETTE[i]);
  }
  return out;
}

/** Extract 7 dominant vibrant distinct colours from a per-key map (filtering out dark background keys). */
export function extractTopPalette(perKey: Record<string, string>, fallback = '#00E5FF'): string[] {
  const counts = new Map<string, number>();
  for (const hex of Object.values(perKey)) {
    const up = sanitizeHex(hex, fallback);
    if (isDarkColor(up)) continue;
    counts.set(up, (counts.get(up) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  if (sorted.length === 0) return [...VIBRANT_FALLBACK_PALETTE];
  const result = sorted.slice(0, 7);
  while (result.length < 7) {
    result.push(result[result.length % sorted.length] ?? fallback);
  }
  return result;
}

/** Find the horizontally mirrored keyId across the GK-37 center line for Symmetry Paint. */
export function findMirroredKeyId(keyId: string): string | null {
  const k = GK37_KEY_MAP[keyId];
  if (!k) return null;
  const centerX = k.x + k.w * 0.5;
  const targetX = BOARD_WIDTH_U - centerX;
  let best: string | null = null;
  let bestDist = Infinity;

  for (const cand of GK37_KEYS) {
    if (cand.row !== k.row) continue;
    const cx = cand.x + cand.w * 0.5;
    const dist = Math.abs(cx - targetX);
    if (dist < bestDist) {
      bestDist = dist;
      best = cand.keyId;
    }
  }
  return best && best !== keyId ? best : null;
}

/** Flip a per-key colour map horizontally (Left <-> Right) or vertically (Top <-> Bottom). */
export function flipPerKeyMap(
  perKey: Record<string, string>,
  axis: 'horizontal' | 'vertical'
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    if (axis === 'horizontal') {
      const mirror = findMirroredKeyId(k.keyId) ?? k.keyId;
      if (perKey[mirror]) out[k.keyId] = perKey[mirror];
    } else {
      const targetRow = 5 - k.row;
      const cx = k.x + k.w * 0.5;
      let best = k.keyId;
      let bestDist = Infinity;
      for (const cand of GK37_KEYS) {
        if (cand.row !== targetRow) continue;
        const d = Math.abs(cand.x + cand.w * 0.5 - cx);
        if (d < bestDist) {
          bestDist = d;
          best = cand.keyId;
        }
      }
      if (perKey[best]) out[k.keyId] = perKey[best];
    }
  }
  return out;
}

/** Shift/nudge a per-key colour map by (dx, dy) in key-units. */
export function shiftPerKeyMap(
  perKey: Record<string, string>,
  dx: number,
  dy: number
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    const sx = k.x + k.w * 0.5 - dx;
    const sy = k.y + k.h * 0.5 - dy;
    let best: string | null = null;
    let bestDist = Infinity;
    for (const cand of GK37_KEYS) {
      const d = Math.hypot(cand.x + cand.w * 0.5 - sx, cand.y + cand.h * 0.5 - sy);
      if (d < bestDist) {
        bestDist = d;
        best = cand.keyId;
      }
    }
    if (best && bestDist < 1.2 && perKey[best]) {
      out[k.keyId] = perKey[best];
    }
  }
  return out;
}

/** Invert all colours in a per-key map. */
export function invertPerKeyColors(perKey: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(perKey)) {
    try {
      const [r, g, b] = hexToRgb8(hex);
      out[k] = rgb8ToHex(255 - r, 255 - g, 255 - b);
    } catch {
      out[k] = hex;
    }
  }
  return out;
}

/** Scale brightness of all keys in a per-key map (factor e.g. 0.8 or 1.2). */
export function scalePerKeyBrightness(
  perKey: Record<string, string>,
  factor: number
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(perKey)) {
    try {
      const [r, g, b] = hexToRgb8(hex);
      out[k] = rgb8ToHex(r * factor, g * factor, b * factor);
    } catch {
      out[k] = hex;
    }
  }
  return out;
}

/** Flood-fill all keys currently matching the target key's colour (or blank) with fillHex. */
export function floodFillSameColor(
  perKey: Record<string, string>,
  startKeyId: string,
  fillHex: string
): Record<string, string> {
  const targetColor = (perKey[startKeyId] ?? '').toUpperCase();
  const next = { ...perKey };
  for (const k of GK37_KEYS) {
    const cur = (perKey[k.keyId] ?? '').toUpperCase();
    if (cur === targetColor) {
      next[k.keyId] = fillHex;
    }
  }
  return next;
}

/** Gaming & ergonomic quick-selection presets. */
export const QUICK_KEY_ZONES: Record<string, string[]> = {
  WASD: ['W', 'A', 'S', 'D'],
  'MOBA (QWER+DF)': ['Q', 'W', 'E', 'R', 'D', 'F'],
  'FPS Core': ['W', 'A', 'S', 'D', '1', '2', '3', '4', 'Q', 'E', 'R', 'F', 'G', 'LSHIFT', 'LCTRL', 'SPACE'],
  'Vim Nav': ['H', 'J', 'K', 'L', 'ESC', 'I', 'A', 'V', 'Y', 'P', 'U', 'D'],
  Perimeter: [
    'ESC', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
    'PRTSC', 'SCRLK', 'PAUSE', 'GRAVE', 'TAB', 'CAPS', 'LSHIFT', 'LCTRL', 'LWIN',
    'LALT', 'SPACE', 'RALT', 'FN', 'MENU', 'RCTRL', 'LEFT', 'DOWN', 'RIGHT',
    'PGUP', 'PGDN', 'ENTER', 'RSHIFT',
  ],
};

/** Map standard browser KeyboardEvent.code to our GK-37 keyId for Live Keypress Tester & Auto-Calibrate! */
export const DOM_CODE_TO_GK37: Record<string, string> = {
  Escape: 'ESC',
  F1: 'F1', F2: 'F2', F3: 'F3', F4: 'F4', F5: 'F5', F6: 'F6',
  F7: 'F7', F8: 'F8', F9: 'F9', F10: 'F10', F11: 'F11', F12: 'F12',
  PrintScreen: 'PRTSC', ScrollLock: 'SCRLK', Pause: 'PAUSE',
  Backquote: 'GRAVE',
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
  Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0',
  Minus: 'MINUS', Equal: 'EQUAL', Backspace: 'BKSP',
  Insert: 'INS', Home: 'HOME', PageUp: 'PGUP',
  Tab: 'TAB',
  KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R', KeyT: 'T',
  KeyY: 'Y', KeyU: 'U', KeyI: 'I', KeyO: 'O', KeyP: 'P',
  BracketLeft: 'LBRACK', BracketRight: 'RBRACK', Backslash: 'BSLASH',
  Delete: 'DEL', End: 'END', PageDown: 'PGDN',
  CapsLock: 'CAPS',
  KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyF: 'F', KeyG: 'G',
  KeyH: 'H', KeyJ: 'J', KeyK: 'K', KeyL: 'L',
  Semicolon: 'SEMI', Quote: 'QUOTE', Enter: 'ENTER',
  ShiftLeft: 'LSHIFT',
  KeyZ: 'Z', KeyX: 'X', KeyC: 'C', KeyV: 'V', KeyB: 'B',
  KeyN: 'N', KeyM: 'M', Comma: 'COMMA', Period: 'DOT', Slash: 'SLASH',
  ShiftRight: 'RSHIFT',
  ArrowUp: 'UP', ArrowLeft: 'LEFT', ArrowDown: 'DOWN', ArrowRight: 'RIGHT',
  ControlLeft: 'LCTRL', MetaLeft: 'LWIN', AltLeft: 'LALT', Space: 'SPACE',
  AltRight: 'RALT', ContextMenu: 'MENU', ControlRight: 'RCTRL',
};

/** Export an SVG element as a crisp 2x PNG download. */
export async function exportSvgToPng(svgElement: SVGSVGElement, filename = 'firefly-gk37-layout.png'): Promise<void> {
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgElement);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = (svgElement.viewBox.baseVal.width || 1070) * scale;
      canvas.height = (svgElement.viewBox.baseVal.height || 398) * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable.'));
        return;
      }
      ctx.fillStyle = '#07090f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = filename;
      a.click();
      resolve();
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}


/** Safely normalize any user-pasted HEX string (#RGB, RRGGBB, #RRGGBB) with fallback. */
export function sanitizeHex(raw: string, fallback = '#00E5FF'): string {
  const cleaned = raw.trim().replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  if (/^[0-9A-F]{3}$/.test(cleaned)) {
    return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`;
  }
  return fallback;
}

/** Return '#07090F' or '#FFFFFF' for maximum legibility over a given swatch HEX. */
export function getContrastTextColor(hex: string): '#07090F' | '#FFFFFF' {
  try {
    const [r, g, b] = hexToRgb8(sanitizeHex(hex));
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.6 ? '#07090F' : '#FFFFFF';
  } catch {
    return '#FFFFFF';
  }
}

/** Color temperature presets for clean desk/productivity lighting. */
export const COLOR_TEMP_PRESETS: Array<{ label: string; kelvin: string; hex: string }> = [
  { label: 'Warm', kelvin: '2700K', hex: '#FFB35C' },
  { label: 'Soft', kelvin: '4000K', hex: '#FFD9A8' },
  { label: 'Daylight', kelvin: '5500K', hex: '#FFF5E8' },
  { label: 'Cool', kelvin: '6500K', hex: '#DCEEFF' },
];

/** Generate a cohesive, visually pleasing random 7-slot palette (never muddy noise). */
export function generateSmartRandomPalette(): { baseHex: string; harmony: HarmonyKind; palette: string[] } {
  const hue = Math.floor(Math.random() * 360);
  const baseHex = rgb8ToHex(...hslToRgb(hue, 0.85, 0.54));
  const kinds: HarmonyKind[] = ['analogous', 'triadic', 'split_complementary', 'complementary'];
  const harmony = kinds[Math.floor(Math.random() * kinds.length)];
  return { baseHex, harmony, palette: generateHarmonyPalette(baseHex, harmony) };
}

/** Preview exact 6-bit Holtek RGB quantization (0..63 per channel). */
export function rgb8To6BitPreview(hex: string): { r8: number; g8: number; b8: number; r6: number; g6: number; b6: number } {
  const [r8, g8, b8] = hexToRgb8(sanitizeHex(hex));
  return {
    r8,
    g8,
    b8,
    r6: Math.round((r8 / 255) * 63),
    g6: Math.round((g8 / 255) * 63),
    b6: Math.round((b8 / 255) * 63),
  };
}

/** Fill only unpainted / dark keys without overwriting existing custom accent keys. */
export function fillUnpaintedKeys(perKey: Record<string, string>, fillHex: string): Record<string, string> {
  const next = { ...perKey };
  const safe = sanitizeHex(fillHex);
  for (const k of GK37_KEYS) {
    const cur = (next[k.keyId] ?? '').toUpperCase();
    if (!cur || cur === '#000000' || cur === '#141926' || cur === '#182032') {
      next[k.keyId] = safe;
    }
  }
  return next;
}


/** Rotate the hue of all painted keys in a per-key map by deltaDeg (-180..180). */
export function shiftPerKeyHue(perKey: Record<string, string>, deltaDeg: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(perKey)) {
    try {
      const [r, g, b] = hexToRgb8(sanitizeHex(hex));
      const [h, s, l] = rgbToHsl(r, g, b);
      out[k] = rgb8ToHex(...hslToRgb(h + deltaDeg, s, l));
    } catch {
      out[k] = hex;
    }
  }
  return out;
}

/** Adjust saturation of all painted keys in a per-key map (factor e.g. 0.75 or 1.25). */
export function adjustPerKeySaturation(perKey: Record<string, string>, factor: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, hex] of Object.entries(perKey)) {
    try {
      const [r, g, b] = hexToRgb8(sanitizeHex(hex));
      const [h, s, l] = rgbToHsl(r, g, b);
      out[k] = rgb8ToHex(...hslToRgb(h, Math.max(0, Math.min(1, s * factor)), l));
    } catch {
      out[k] = hex;
    }
  }
  return out;
}
