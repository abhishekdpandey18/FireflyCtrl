/**
 * Mathematical 87-key TKL per-key art & animation frame generators.
 * Uses exact GK-37 physical coordinates from keyboard/layout.ts.
 */

import { ModeName, hexToRgb8, rgb8ToHex } from '../hardware/protocol';
import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS, KeyDef } from '../keyboard/layout';

export type EasingCurve = 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out';
export type AnimationDirection = 'left_to_right' | 'right_to_left' | 'top_to_bottom' | 'bottom_to_top' | 'radial';

export function lerpHex(c1: string, c2: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb8(c1);
  const [r2, g2, b2] = hexToRgb8(c2);
  return rgb8ToHex(
    r1 + (r2 - r1) * clamped,
    g1 + (g2 - g1) * clamped,
    b1 + (b2 - b1) * clamped
  );
}

export function multiStop(stops: string[], t: number): string {
  if (stops.length === 0) return '#00E5FF';
  if (stops.length === 1) return stops[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  return lerpHex(stops[idx], stops[idx + 1], scaled - idx);
}

export function applyEasing(t: number, curve: EasingCurve = 'linear'): number {
  const clamped = Math.max(0, Math.min(1, t));
  switch (curve) {
    case 'ease_in':
      return clamped * clamped;
    case 'ease_out':
      return 1 - (1 - clamped) * (1 - clamped);
    case 'ease_in_out':
      return 0.5 * (1 - Math.cos(Math.PI * clamped));
    default:
      return clamped;
  }
}

function norm(k: KeyDef): [number, number] {
  return [(k.x + k.w * 0.5) / BOARD_WIDTH_U, (k.y + k.h * 0.5) / BOARD_HEIGHT_U];
}

function inHeart(x: number, y: number, cx = 0.44, cy = 0.56, sx = 3.2, sy = 2.6): boolean {
  const nx = (x - cx) * sx;
  const ny = -(y - cy) * sy;
  return (nx * nx + ny * ny - 1) ** 3 - nx * nx * ny ** 3 <= 0;
}

export function applyGradientToKeys(
  stops: string[],
  angleDeg = 0,
  keyIds?: string[]
): Record<string, string> {
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const filter = keyIds ? new Set(keyIds) : null;
  const out: Record<string, string> = {};

  for (const k of GK37_KEYS) {
    if (filter && !filter.has(k.keyId)) continue;
    const [x, y] = norm(k);
    const proj = (x - 0.5) * dx + (y - 0.5) * dy + 0.5;
    out[k.keyId] = multiStop(stops, proj);
  }
  return out;
}

export const PER_KEY_DESIGNS: string[] = [
  'Neon Heart',
  'Double Heart Pulse',
  'Synthwave Horizon',
  'Aurora Borealis',
  'Galaxy Nebula',
  'Fire & Ice Split',
  'Vaporwave Miami',
  'Sunset Overdrive',
  'Sakura Blossom',
  'Cyberpunk 2077',
  'Kali Hacker Matrix',
  'Rainbow Diagonal',
  'Rainbow Horizontal',
  'Rainbow Vertical',
  'Plasma Core',
  'Electric Storm',
  'Lava Cracks',
  'Arctic Frost',
  'Ocean Abyss',
  'Forest Canopy',
  'Toxic Biohazard',
  'Blood Moon',
  'Cotton Candy',
  'Gold & Obsidian',
  'Neon Checkerboard',
  'Retro 80s Grid',
  'FPS Tactical (WASD)',
  'CS2 / Valorant Pro',
  'MOBA (QWER + DF)',
  'Vim & Terminal Dev',
  'SOC / Blue Team',
  'Dracula Theme',
  'Nord Frost',
  'Tokyo Night',
  'Catppuccin Mocha',
  'All White Studio',
  'Crimson Ember',
  'Emerald Pulse',
  'Royal Amethyst',
  'Solar Flare',
  'Midnight Indigo',
  'Neon Lime',
  'Magenta Storm',
  'Cobalt Ice',
  'Amber Gold',
  'Cherry Blossom',
  'Acid Rain',
  'Obsidian Cyan',
  'Volcanic Ash',
  'Mint Breeze',
  'Ultraviolet',
  'Coral Reef',
  'Titanium Steel',
  'Razer Chroma',
  'HyperX Red',
  'Corsair Yellow',
  'Synth Grid',
  'Matrix Rain',
  'Pastel Peach',
  'Dual Neon Split',
];

export function generatePerKeyDesign(name: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    const kid = k.keyId;
    const [x, y] = norm(k);
    switch (name) {
      case 'Neon Heart':
        out[kid] = inHeart(x, y) ? '#FF1744' : '#12081F';
        break;
      case 'Double Heart Pulse':
        out[kid] =
          inHeart(x, y, 0.3, 0.56, 4.8, 3.2) || inHeart(x, y, 0.68, 0.56, 4.8, 3.2)
            ? '#FF2A85'
            : '#0B162C';
        break;
      case 'Synthwave Horizon':
        out[kid] = multiStop(['#00E5FF', '#7C4DFF', '#FF007F', '#FF9100'], y);
        break;
      case 'Aurora Borealis':
        out[kid] = multiStop(
          ['#001F54', '#00E5FF', '#00E676', '#7C4DFF'],
          0.5 + 0.5 * Math.sin(x * Math.PI * 2.2 + y * 2.0)
        );
        break;
      case 'Galaxy Nebula':
        out[kid] = multiStop(
          ['#FFFFFF', '#E040FB', '#651FFF', '#00B0FF', '#0A0E2A'],
          Math.hypot(x - 0.5, y - 0.5) * 1.6
        );
        break;
      case 'Fire & Ice Split':
        out[kid] = multiStop(['#00E5FF', '#2979FF', '#FFFFFF', '#FF6D00', '#FF0000'], x);
        break;
      case 'Vaporwave Miami':
        out[kid] = multiStop(['#00F5D4', '#9B5DE5', '#F15BB5', '#FEE440'], (x + y) / 2);
        break;
      case 'Sunset Overdrive':
        out[kid] = multiStop(['#2B1055', '#9D174D', '#F97316', '#FACC15'], y);
        break;
      case 'Sakura Blossom':
        out[kid] = multiStop(
          ['#FCE7F3', '#F9A8D4', '#F472B6', '#DB2777'],
          0.5 + 0.5 * Math.cos(x * 7.0 + y * 4.0)
        );
        break;
      case 'Cyberpunk 2077':
        if (['W', 'A', 'S', 'D'].includes(kid) || k.group === 'arrow') out[kid] = '#FCE803';
        else if (k.group === 'modifier') out[kid] = '#FF007F';
        else out[kid] = lerpHex('#00E5FF', '#7C4DFF', x);
        break;
      case 'Kali Hacker Matrix':
        if (['ESC', 'ENTER', 'SPACE'].includes(kid) || k.group === 'arrow') out[kid] = '#00E5FF';
        else
          out[kid] = multiStop(
            ['#003B00', '#008F11', '#00FF41', '#B9F6CA'],
            (Math.sin(x * 14.0) * 0.5 + 0.5) * (1.0 - y * 0.35)
          );
        break;
      case 'Rainbow Diagonal':
        out[kid] = multiStop(
          ['#FF0000', '#FFAA00', '#00FF44', '#00E5FF', '#5500FF', '#FF00AA'],
          (x * 0.7 + y * 0.3) % 1
        );
        break;
      case 'Rainbow Horizontal':
        out[kid] = multiStop(
          ['#FF0000', '#FF9900', '#FFFF00', '#00FF44', '#00E5FF', '#651FFF', '#FF00AA'],
          x
        );
        break;
      case 'Rainbow Vertical':
        out[kid] = multiStop(['#FF0055', '#FF9900', '#FFFF00', '#00E676', '#00E5FF', '#7C4DFF'], y);
        break;
      case 'Plasma Core':
        out[kid] = multiStop(
          ['#FFFFFF', '#00E5FF', '#7C4DFF', '#FF007F', '#1A0529'],
          Math.hypot((x - 0.5) * 1.4, (y - 0.5) * 1.2)
        );
        break;
      case 'Electric Storm':
        out[kid] =
          Math.abs(y - (0.5 + 0.25 * Math.sin(x * 12.0))) < 0.14
            ? '#E0F7FA'
            : multiStop(['#0A192F', '#1E3A8A', '#0284C7'], y);
        break;
      case 'Lava Cracks':
        out[kid] =
          Math.abs(Math.sin(x * 11.0 + y * 6.0)) > 0.78
            ? '#FFAB00'
            : multiStop(['#450A0A', '#991B1B', '#DC2626'], y);
        break;
      case 'Arctic Frost':
        out[kid] = multiStop(['#E0F2FE', '#7DD3FC', '#0284C7', '#1E3A8A'], x * 0.4 + y * 0.6);
        break;
      case 'Ocean Abyss':
        out[kid] = multiStop(['#00E5FF', '#0096C7', '#023E8A', '#03045E'], y);
        break;
      case 'Forest Canopy':
        out[kid] = multiStop(['#A3E635', '#22C55E', '#15803D', '#14532D'], x * 0.3 + y * 0.7);
        break;
      case 'Toxic Biohazard':
        out[kid] =
          k.group === 'modifier' || k.group === 'arrow'
            ? '#76FF03'
            : multiStop(['#1A0033', '#6A00F4', '#39FF14'], x);
        break;
      case 'Blood Moon':
        out[kid] = multiStop(
          ['#FF1744', '#B71C1C', '#4A0404', '#140507'],
          Math.hypot(x - 0.5, y - 0.45) * 1.5
        );
        break;
      case 'Cotton Candy':
        out[kid] = multiStop(['#38BDF8', '#A78BFA', '#F472B6', '#FBCFE8'], x);
        break;
      case 'Gold & Obsidian':
        out[kid] =
          k.group === 'modifier' || k.group === 'function' || k.group === 'arrow'
            ? '#FACC15'
            : '#1F2937';
        break;
      case 'Neon Checkerboard':
        out[kid] = (Math.floor(x * 16) + Math.floor(y * 6)) % 2 === 0 ? '#00E5FF' : '#FF007F';
        break;
      case 'Retro 80s Grid':
        out[kid] =
          k.group === 'modifier' || k.group === 'function'
            ? '#00E5FF'
            : k.group === 'number'
            ? '#FF007F'
            : '#3B0764';
        break;
      case 'FPS Tactical (WASD)':
        if (['W', 'A', 'S', 'D'].includes(kid)) out[kid] = '#FF1744';
        else if (['1', '2', '3', '4', 'Q', 'E', 'R', 'F', 'G'].includes(kid)) out[kid] = '#FFAB00';
        else if (['SPACE', 'LSHIFT', 'LCTRL', 'ESC'].includes(kid)) out[kid] = '#00E5FF';
        else out[kid] = '#1E293B';
        break;
      case 'CS2 / Valorant Pro':
        if (['W', 'A', 'S', 'D'].includes(kid)) out[kid] = '#00E5FF';
        else if (['Q', 'E', 'C', 'X', 'Z', 'R', 'F', 'B', '4'].includes(kid)) out[kid] = '#FF2A85';
        else if (['1', '2', '3', '5'].includes(kid)) out[kid] = '#FACC15';
        else if (['LSHIFT', 'LCTRL', 'SPACE', 'TAB'].includes(kid)) out[kid] = '#22C55E';
        else out[kid] = '#0F172A';
        break;
      case 'MOBA (QWER + DF)':
        if (['Q', 'W', 'E', 'R'].includes(kid)) out[kid] = '#00E5FF';
        else if (['D', 'F'].includes(kid)) out[kid] = '#FFAB00';
        else if (['1', '2', '3', '4', '5', '6', 'B', 'A', 'S'].includes(kid)) out[kid] = '#A855F7';
        else out[kid] = '#111827';
        break;
      case 'Vim & Terminal Dev':
        if (['H', 'J', 'K', 'L', 'ESC'].includes(kid)) out[kid] = '#00FF41';
        else if (['I', 'A', 'O', 'V', 'Y', 'P', 'U', 'D', 'W', 'B'].includes(kid))
          out[kid] = '#00E5FF';
        else if (k.group === 'modifier') out[kid] = '#A855F7';
        else out[kid] = '#1E293B';
        break;
      case 'SOC / Blue Team':
        if (k.group === 'function') out[kid] = '#00E5FF';
        else if (k.group === 'modifier' || k.group === 'arrow') out[kid] = '#3B82F6';
        else if (k.group === 'number') out[kid] = '#38BDF8';
        else out[kid] = '#0C4A6E';
        break;
      case 'Dracula Theme':
        out[kid] =
          k.group === 'modifier'
            ? '#FF79C6'
            : k.group === 'function'
            ? '#50FA7B'
            : k.group === 'arrow'
            ? '#FFB86C'
            : '#BD93F9';
        break;
      case 'Nord Frost':
        out[kid] =
          k.group === 'modifier' ? '#88C0D0' : k.group === 'function' ? '#81A1C1' : '#5E81AC';
        break;
      case 'Tokyo Night':
        out[kid] =
          k.group === 'modifier' ? '#F7768E' : k.group === 'function' ? '#7AA2F7' : '#BB9AF7';
        break;
      case 'Catppuccin Mocha':
        out[kid] = multiStop(['#F5C2E7', '#CBA6F7', '#89B4FA', '#94E2D5'], x);
        break;
      case 'All White Studio':
        out[kid] = '#FFFFFF';
        break;
      case 'Crimson Ember':
        out[kid] = multiStop(['#FF002B', '#FF4500', '#FF9100'], (x + (1 - y)) * 0.5);
        break;
      case 'Emerald Pulse':
        out[kid] = k.group === 'modifier' || k.group === 'arrow' ? '#00E5FF' : multiStop(['#00C853', '#00E676', '#69F0AE'], x);
        break;
      case 'Royal Amethyst':
        out[kid] = k.group === 'function' || k.group === 'arrow' ? '#F59E0B' : multiStop(['#6D28D9', '#9333EA', '#C026D3'], x);
        break;
      case 'Solar Flare':
        out[kid] = multiStop(['#FF1744', '#FF6D00', '#FFD600', '#FF6D00'], Math.hypot(x - 0.5, y - 0.5) * 1.4);
        break;
      case 'Midnight Indigo':
        out[kid] = k.group === 'modifier' ? '#00E5FF' : multiStop(['#1D4ED8', '#4F46E5', '#7C3AED'], x);
        break;
      case 'Neon Lime':
        out[kid] = k.group === 'modifier' || k.group === 'function' ? '#00E5FF' : '#76FF03';
        break;
      case 'Magenta Storm':
        out[kid] = multiStop(['#FF007F', '#D500F9', '#651FFF'], (x * 0.7 + y * 0.3));
        break;
      case 'Cobalt Ice':
        out[kid] = multiStop(['#0052FF', '#00B0FF', '#00E5FF', '#B2EBF2'], x);
        break;
      case 'Amber Gold':
        out[kid] = k.group === 'modifier' || k.group === 'arrow' ? '#FF3D00' : multiStop(['#FF8F00', '#FFB300', '#FFD54F'], x);
        break;
      case 'Cherry Blossom':
        out[kid] = k.group === 'modifier' ? '#FF1744' : multiStop(['#FF4081', '#FF80AB', '#FFE4EC'], y);
        break;
      case 'Acid Rain':
        out[kid] = (k.row + Math.round(k.x)) % 2 === 0 ? '#76FF03' : '#00E5FF';
        break;
      case 'Obsidian Cyan':
        out[kid] = k.group === 'alpha' ? '#00E5FF' : k.group === 'arrow' ? '#FF007F' : '#2563EB';
        break;
      case 'Volcanic Ash':
        out[kid] = k.row >= 4 ? '#FF3D00' : k.row >= 2 ? '#FF6D00' : '#FFB300';
        break;
      case 'Mint Breeze':
        out[kid] = multiStop(['#00BFA5', '#1DE9B6', '#00E5FF'], (x + y) * 0.5);
        break;
      case 'Ultraviolet':
        out[kid] = multiStop(['#311B92', '#6200EA', '#AA00FF', '#FF00AA'], x);
        break;
      case 'Coral Reef':
        out[kid] = multiStop(['#FF5252', '#FF7043', '#00BFA5', '#00E5FF'], x);
        break;
      case 'Titanium Steel':
        out[kid] = k.group === 'modifier' ? '#38BDF8' : k.group === 'function' ? '#94A3B8' : '#E2E8F0';
        break;
      case 'Razer Chroma':
        out[kid] = k.group === 'alpha' ? '#00FF00' : multiStop(['#00FF00', '#00E5FF', '#7C3AED'], x);
        break;
      case 'HyperX Red':
        out[kid] = ['W', 'A', 'S', 'D', 'ESC', 'UP', 'DOWN', 'LEFT', 'RIGHT'].includes(kid) ? '#FFFFFF' : '#FF0022';
        break;
      case 'Corsair Yellow':
        out[kid] = ['W', 'A', 'S', 'D', 'SPACE'].includes(kid) ? '#00E5FF' : k.group === 'modifier' ? '#FF6D00' : '#FFD600';
        break;
      case 'Synth Grid':
        out[kid] = k.row % 2 === 0 ? '#FF007F' : '#00F0FF';
        break;
      case 'Matrix Rain':
        out[kid] = multiStop(['#004D00', '#00C853', '#00FF41', '#B9F6CA'], (x * 3 + y) % 1);
        break;
      case 'Pastel Peach':
        out[kid] = multiStop(['#FF6B6B', '#FFA07A', '#FFD93D'], x);
        break;
      case 'Dual Neon Split':
        out[kid] = x < 0.5 ? '#FF0055' : '#00E5FF';
        break;
      default:
        out[kid] = '#00E5FF';
    }
  }
  return out;
}

export const ANIMATION_PRESET_PALETTES: Record<string, string[]> = {
  'Rainbow Flow': ['#FF0000', '#FF8800', '#FFFF00', '#00FF44', '#00E5FF', '#651FFF', '#FF00AA'],
  Matrix: ['#001A00', '#008F11', '#00FF41', '#B9F6CA', '#008F11', '#001A00'],
  Cyberpunk: ['#FF007F', '#7C4DFF', '#00F0FF', '#FCE803', '#FF007F'],
  Aurora: ['#001F54', '#00E5FF', '#00E676', '#7C4DFF', '#001F54'],
  'Neon Pulse': ['#0A0E1A', '#00E5FF', '#A855F7', '#EC4899', '#00E5FF', '#0A0E1A'],
  Fire: ['#330000', '#B71C1C', '#FF3D00', '#FFAB00', '#FFF176'],
  Ocean: ['#03045E', '#023E8A', '#0077B6', '#00B4D8', '#90E0EF'],
  Galaxy: ['#0A0E2A', '#651FFF', '#E040FB', '#00E5FF', '#FFFFFF'],
  'Colour Chase': ['#FF0000', '#00FF00', '#0000FF', '#FF00FF', '#00FFFF'],
  Plasma: ['#FF007F', '#00E5FF', '#A855F7', '#00E676'],
  'Breathing Gradient': ['#00E5FF', '#7C4DFF', '#FF007F'],
  Heartbeat: ['#1A050A', '#B71C1C', '#FF1744', '#FF8A80'],
  Sunset: ['#2B1055', '#9D174D', '#F97316', '#FACC15', '#2B1055'],
  'Scanner (KITT)': ['#120205', '#450A0A', '#DC2626', '#FF1744', '#FFFFFF'],
  'Meteor Shower': ['#050B18', '#0C4A6E', '#00E5FF', '#E0F7FA', '#FFFFFF'],
  'Audio Equalizer': ['#0B1020', '#22C55E', '#FACC15', '#F97316', '#FF1744'],
  'Radar Sweep': ['#02140B', '#065F46', '#10B981', '#34D399', '#A7F3D0'],
  'Lava Lamp': ['#1C0508', '#7F1D1D', '#EA580C', '#FACC15', '#FEF08A'],
  'Synthwave Grid': ['#1A0533', '#6D28D9', '#EC4899', '#00E5FF', '#FCE803'],
  'Toxic Storm': ['#0F051D', '#4C1D95', '#84CC16', '#39FF14', '#ECFCCB'],
  'Frost Ripple': ['#082F49', '#0284C7', '#38BDF8', '#BAE6FD', '#FFFFFF'],
  'Binary Rain': ['#02131D', '#0369A1', '#00E5FF', '#00FF88', '#D1FAE5'],
};

/** Closest verified CB-GK-37 Holtek firmware-native mode for each animation preset (zero USB streaming). */
export const PRESET_TO_FIRMWARE_MODE: Record<string, ModeName> = {
  'Rainbow Flow': 'wave',
  Matrix: 'raindrop',
  Cyberpunk: 'wave_diagonal',
  Aurora: 'neon',
  'Neon Pulse': 'breathe',
  Fire: 'fade',
  Ocean: 'wave',
  Galaxy: 'little_stars',
  'Colour Chase': 'wave',
  Plasma: 'swirl',
  'Breathing Gradient': 'breathe',
  Heartbeat: 'ripple',
  Sunset: 'wave_diagonal',
  'Scanner (KITT)': 'laser',
  'Meteor Shower': 'raindrop',
  'Audio Equalizer': 'reactive',
  'Radar Sweep': 'swirl',
  'Lava Lamp': 'fade',
  'Synthwave Grid': 'wave_diagonal',
  'Toxic Storm': 'little_stars',
  'Frost Ripple': 'ripple',
  'Binary Rain': 'raindrop',
};

export const ANIMATION_PRESET_NAMES = Object.keys(ANIMATION_PRESET_PALETTES);

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function generateAnimationFrames(
  presetName: string,
  numFrames = 8,
  direction: AnimationDirection = 'left_to_right'
): Record<string, string>[] {
  const stops = ANIMATION_PRESET_PALETTES[presetName] ?? ANIMATION_PRESET_PALETTES['Rainbow Flow'];
  const frames: Record<string, string>[] = [];

  for (let f = 0; f < numFrames; f++) {
    const phase = f / Math.max(1, numFrames);
    const frame: Record<string, string> = {};

    for (const k of GK37_KEYS) {
      const [x, y] = norm(k);
      let coord: number;
      switch (direction) {
        case 'right_to_left':
          coord = 1 - x + y * 0.15;
          break;
        case 'top_to_bottom':
          coord = y + x * 0.12;
          break;
        case 'bottom_to_top':
          coord = 1 - y + x * 0.12;
          break;
        case 'radial':
          coord = Math.hypot(x - 0.5, y - 0.5) * 1.5;
          break;
        default:
          coord = x + y * 0.2;
      }

      if (presetName === 'Heartbeat') {
        const d = Math.abs(Math.hypot(x - 0.5, y - 0.5) * 1.4 - phase);
        frame[k.keyId] = multiStop(stops, Math.max(0, 1 - d * 2.2));
      } else if (presetName === 'Matrix') {
        const t = positiveMod(y - phase + Math.sin(x * 17) * 0.25, 1);
        frame[k.keyId] = multiStop(stops, t);
      } else if (presetName === 'Neon Pulse' || presetName === 'Breathing Gradient') {
        const pulse = 0.5 + 0.5 * Math.sin(phase * 2 * Math.PI + coord * 1.4);
        frame[k.keyId] = multiStop(stops, pulse);
      } else if (presetName === 'Plasma' || presetName === 'Lava Lamp') {
        const v =
          0.5 +
          0.25 * Math.sin(x * 6 + phase * Math.PI * 2) +
          0.25 * Math.cos(y * 5 - phase * Math.PI * 2);
        frame[k.keyId] = multiStop(stops, v);
      } else if (presetName === 'Scanner (KITT)') {
        const beamX = 0.5 + 0.48 * Math.sin(phase * Math.PI * 2);
        const dist = Math.abs(x - beamX);
        frame[k.keyId] = multiStop(stops, Math.max(0, 1 - dist * 4.2));
      } else if (presetName === 'Meteor Shower') {
        const diag = positiveMod(x * 0.8 + y * 0.6 - phase * 1.5, 1);
        const tail = Math.pow(Math.max(0, 1 - Math.abs(diag - 0.5) * 4.5), 1.6);
        frame[k.keyId] = multiStop(stops, tail);
      } else if (presetName === 'Audio Equalizer') {
        const colHeight = 0.25 + 0.7 * (0.5 + 0.5 * Math.sin(x * 18 + phase * Math.PI * 2));
        const fromBottom = 1 - y;
        frame[k.keyId] = fromBottom <= colHeight ? multiStop(stops, fromBottom / Math.max(0.1, colHeight)) : stops[0];
      } else if (presetName === 'Radar Sweep') {
        const ang = (Math.atan2(y - 0.5, x - 0.5) / (Math.PI * 2) + 1) % 1;
        const delta = positiveMod(phase - ang, 1);
        frame[k.keyId] = multiStop(stops, Math.max(0, 1 - delta * 2.8));
      } else if (presetName === 'Frost Ripple') {
        const ring = positiveMod(Math.hypot(x - 0.5, y - 0.5) * 1.8 - phase, 1);
        frame[k.keyId] = multiStop(stops, Math.max(0, 1 - Math.abs(ring - 0.25) * 3.5));
      } else if (presetName === 'Binary Rain') {
        const drop = positiveMod(y - phase * 1.4 + Math.cos(x * 29) * 0.35, 1);
        frame[k.keyId] = multiStop(stops, drop > 0.65 ? (drop - 0.65) / 0.35 : drop * 0.3);
      } else if (presetName === 'Toxic Storm') {
        const bolt = Math.abs(y - (0.5 + 0.32 * Math.sin(x * 13 + phase * Math.PI * 2)));
        frame[k.keyId] = multiStop(stops, Math.max(0, 1 - bolt * 4.0));
      } else if (presetName === 'Synthwave Grid') {
        const grid = 0.5 + 0.5 * Math.sin((x * 10 + phase * Math.PI * 2)) * Math.cos(y * 8);
        frame[k.keyId] = multiStop(stops, grid);
      } else {
        const t = positiveMod(coord - phase, 1);
        frame[k.keyId] = multiStop(stops, t);
      }
    }
    frames.push(frame);
  }

  return frames;
}
