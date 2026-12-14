/**
 * Curated colour presets, accent themes, and Effects Library catalog.
 * Explicitly separates Firmware-Supported effects (native MCU 0x08 & static per-key 0x12/0x33)
 * from Locally Simulated animation previews.
 */

import type { ColorSlotName, ModeName } from '../hardware/protocol';

export interface QuickColorPreset {
  name: string;
  hex: string;
  mode: ModeName;
  colorSlot: ColorSlotName;
}

export const QUICK_COLOR_PRESETS: QuickColorPreset[] = [
  { name: 'Arctic Blue', hex: '#38BDF8', mode: 'static', colorSlot: 'custom' },
  { name: 'Neon Purple', hex: '#A855F7', mode: 'static', colorSlot: 'custom' },
  { name: 'Blood Red', hex: '#EF4444', mode: 'static', colorSlot: 'custom' },
  { name: 'Toxic Green', hex: '#22C55E', mode: 'static', colorSlot: 'custom' },
  { name: 'Cyber Cyan', hex: '#00E5FF', mode: 'static', colorSlot: 'custom' },
  { name: 'Sunset Orange', hex: '#F97316', mode: 'static', colorSlot: 'custom' },
  { name: 'Pink Paradise', hex: '#EC4899', mode: 'static', colorSlot: 'custom' },
  { name: 'Pure White', hex: '#FFFFFF', mode: 'static', colorSlot: 'custom' },
  { name: 'Rainbow', hex: '#00E5FF', mode: 'wave', colorSlot: 'rainbow' },
];

export const ACCENT_PRESETS: Record<string, string> = {
  Cyan: '#00E5FF',
  Purple: '#A855F7',
  Red: '#EF4444',
  Green: '#22C55E',
  Yellow: '#FACC15',
  Orange: '#F97316',
  Pink: '#EC4899',
};

export const DEFAULT_PALETTE_HEX: string[] = [
  '#FF0000',
  '#00FF00',
  '#FFFF00',
  '#0000FF',
  '#00FFFF',
  '#FF00FF',
  '#00E5FF',
];

export type EffectExecutionType = 'firmware_native' | 'per_key_static' | 'local_simulated';
export type EffectCategory = 'Static' | 'Dynamic' | 'Gaming Themes' | 'Simulated Animations';

export interface EffectCatalogItem {
  id: string;
  name: string;
  category: EffectCategory;
  execution: EffectExecutionType;
  mode?: ModeName;
  colorSlot?: ColorSlotName;
  speed?: number;
  brightness?: number;
  direction?: number;
  palette?: string[];
  design?: string;
  animationPreset?: string;
  description: string;
}

export const EFFECTS_CATALOG: EffectCatalogItem[] = [
  // Static
  {
    id: 'solid',
    name: 'Solid Colour',
    category: 'Static',
    execution: 'firmware_native',
    mode: 'static',
    colorSlot: 'custom',
    speed: 4,
    brightness: 63,
    direction: 0,
    palette: DEFAULT_PALETTE_HEX,
    description: 'Uniform solid colour across all 87 keys rendered natively by the GK-37 MCU.',
  },
  {
    id: 'dual_split',
    name: 'Fire & Ice Split',
    category: 'Static',
    execution: 'per_key_static',
    design: 'Fire & Ice Split',
    brightness: 63,
    description: 'Ice-blue left half transitioning into blazing crimson right half (0x12 per-key upload).',
  },
  {
    id: 'multi_rainbow',
    name: 'Multi-Colour Spectrum',
    category: 'Static',
    execution: 'per_key_static',
    design: 'Rainbow Horizontal',
    brightness: 63,
    description: 'Full horizontal rainbow gradient frozen across every key (0x12 per-key upload).',
  },
  {
    id: 'synthwave_grad',
    name: 'Synthwave Horizon',
    category: 'Static',
    execution: 'per_key_static',
    design: 'Synthwave Horizon',
    brightness: 63,
    description: 'Vertical cyan-to-magenta-to-amber sunset gradient (0x12 per-key upload).',
  },

  // Dynamic Hardware-Native
  {
    id: 'rainbow_wave',
    name: 'Rainbow Wave',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'wave',
    colorSlot: 'rainbow',
    speed: 5,
    brightness: 63,
    direction: 0,
    palette: ['#FF0000', '#FF8800', '#FFFF00', '#00FF00', '#00FFFF', '#0044FF', '#FF00FF'],
    description: 'Smooth horizontal rainbow wave running natively on the GK-37 firmware.',
  },
  {
    id: 'breathing',
    name: 'Breathing',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'breathe',
    colorSlot: 'custom',
    speed: 3,
    brightness: 56,
    direction: 0,
    palette: DEFAULT_PALETTE_HEX,
    description: 'Gentle organic pulsing glow controlled directly by hardware firmware.',
  },
  {
    id: 'spectrum_cycle',
    name: 'Spectrum Neon',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'neon',
    colorSlot: 'rainbow',
    speed: 4,
    brightness: 60,
    direction: 0,
    palette: DEFAULT_PALETTE_HEX,
    description: 'Full-board spectrum colour cycling across the 7-slot hardware palette.',
  },
  {
    id: 'wave_diagonal',
    name: 'Diagonal Colour Wave',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'wave_diagonal',
    colorSlot: 'rainbow',
    speed: 6,
    brightness: 63,
    direction: 0,
    palette: ['#00E5FF', '#7C4DFF', '#FF007F', '#FF9100', '#00E676', '#2979FF', '#FFFFFF'],
    description: 'High-energy diagonal light wave across the key matrix (firmware native).',
  },
  {
    id: 'colour_fade',
    name: 'Colour Fade',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'fade',
    colorSlot: 'rainbow',
    speed: 4,
    brightness: 54,
    direction: 0,
    palette: DEFAULT_PALETTE_HEX,
    description: 'Soft cross-fading transitions through all 7 hardware palette slots.',
  },
  {
    id: 'ripple',
    name: 'Ripple Shockwave',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'ripple',
    colorSlot: 'rainbow',
    speed: 6,
    brightness: 63,
    direction: 0,
    palette: ['#00E5FF', '#7C4DFF', '#E040FB', '#18FFFF', '#651FFF', '#FF4081', '#FFFFFF'],
    description: 'Outward light ripples radiating from every physical keystroke.',
  },
  {
    id: 'laser_comet',
    name: 'Laser / Comet',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'laser',
    colorSlot: 'rainbow',
    speed: 7,
    brightness: 63,
    direction: 0,
    palette: ['#FF1744', '#00E5FF', '#D500F9', '#00E676', '#FFEA00', '#FF9100', '#FFFFFF'],
    description: 'Horizontal laser beams shooting outward from pressed keys.',
  },
  {
    id: 'raindrop',
    name: 'Raindrop',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'raindrop',
    colorSlot: 'rainbow',
    speed: 5,
    brightness: 60,
    direction: 0,
    palette: ['#00E5FF', '#38BDF8', '#818CF8', '#A855F7', '#00E676', '#2979FF', '#FFFFFF'],
    description: 'Sparkling droplets falling across the keyboard matrix (firmware native).',
  },
  {
    id: 'little_stars',
    name: 'Little Stars',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'little_stars',
    colorSlot: 'rainbow',
    speed: 5,
    brightness: 60,
    direction: 0,
    palette: ['#E040FB', '#40C4FF', '#FFD740', '#7C4DFF', '#FF4081', '#18FFFF', '#FFFFFF'],
    description: 'Twinkling constellation of illuminated keys across the board.',
  },
  {
    id: 'reactive',
    name: 'Reactive Pulse',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'reactive',
    colorSlot: 'rainbow',
    speed: 6,
    brightness: 63,
    direction: 0,
    palette: DEFAULT_PALETTE_HEX,
    description: 'Keys illuminate instantly on press and fade smoothly.',
  },
  {
    id: 'vortex',
    name: 'Vortex Swirl',
    category: 'Dynamic',
    execution: 'firmware_native',
    mode: 'swirl',
    colorSlot: 'rainbow',
    speed: 7,
    brightness: 63,
    direction: 0,
    palette: ['#FF0000', '#FF8800', '#FFFF00', '#00FF00', '#00FFFF', '#0044FF', '#FF00FF'],
    description: 'Rotational spiral vortex across the board (firmware native, direction locked to 0).',
  },

  // Gaming Themes (Firmware-Native 7-slot palettes + Per-Key Static)
  {
    id: 'theme_cyberpunk',
    name: 'Cyberpunk 2077',
    category: 'Gaming Themes',
    execution: 'firmware_native',
    mode: 'wave_diagonal',
    colorSlot: 'rainbow',
    speed: 7,
    brightness: 63,
    direction: 0,
    palette: ['#FF007F', '#00F0FF', '#FCE803', '#A855F7', '#00E5FF', '#FF2A85', '#FFFFFF'],
    description: 'Neon cyan, hot pink, and yellow diagonal wave using custom 7-slot HW palette.',
  },
  {
    id: 'theme_matrix',
    name: 'Matrix Digital Rain',
    category: 'Gaming Themes',
    execution: 'firmware_native',
    mode: 'raindrop',
    colorSlot: 'rainbow',
    speed: 6,
    brightness: 63,
    direction: 0,
    palette: ['#00FF41', '#008F11', '#39FF14', '#00C853', '#69F0AE', '#00E676', '#CCFF90'],
    description: 'Cascading emerald hacker rain using custom 7-slot hardware palette.',
  },
  {
    id: 'theme_fire',
    name: 'Inferno Fire Vortex',
    category: 'Gaming Themes',
    execution: 'firmware_native',
    mode: 'swirl',
    colorSlot: 'rainbow',
    speed: 7,
    brightness: 63,
    direction: 0,
    palette: ['#FF0000', '#FF3D00', '#FF6D00', '#FFAB00', '#FFD600', '#D50000', '#FFF3E0'],
    description: 'Blazing crimson, orange, and molten gold swirl (7-slot HW palette).',
  },
  {
    id: 'theme_ocean',
    name: 'Ocean Abyss Wave',
    category: 'Gaming Themes',
    execution: 'firmware_native',
    mode: 'wave',
    colorSlot: 'rainbow',
    speed: 4,
    brightness: 56,
    direction: 0,
    palette: ['#001F54', '#034078', '#0077B6', '#00B4D8', '#48CAE4', '#90E0EF', '#00E5FF'],
    description: 'Bioluminescent deep-sea horizontal wave (7-slot HW palette).',
  },
  {
    id: 'theme_aurora',
    name: 'Arctic Aurora',
    category: 'Gaming Themes',
    execution: 'firmware_native',
    mode: 'wave',
    colorSlot: 'rainbow',
    speed: 4,
    brightness: 58,
    direction: 0,
    palette: ['#00E5FF', '#00E676', '#1DE9B6', '#2979FF', '#651FFF', '#00B0FF', '#B9F6CA'],
    description: 'Northern lights teal, emerald, and indigo drift (7-slot HW palette).',
  },
  {
    id: 'theme_fps',
    name: 'FPS Tactical WASD',
    category: 'Gaming Themes',
    execution: 'per_key_static',
    design: 'FPS Tactical (WASD)',
    brightness: 63,
    description: 'Highlights WASD in crimson, utility keys in amber, and movement mods in cyan.',
  },

  // Locally Simulated Frame Animations (explicitly distinguished from firmware effects)
  {
    id: 'sim_plasma',
    name: 'Plasma Wave (Studio Sim)',
    category: 'Simulated Animations',
    execution: 'local_simulated',
    animationPreset: 'Plasma',
    description: 'Multi-frame plasma interference preview in Animation Studio. Export single frame to hardware via Per-Key Static.',
  },
  {
    id: 'sim_galaxy',
    name: 'Galaxy Nebula Drift (Studio Sim)',
    category: 'Simulated Animations',
    execution: 'local_simulated',
    animationPreset: 'Galaxy',
    description: 'Smooth interpolated nebula animation previewed locally without USB flash wear.',
  },
  {
    id: 'sim_heartbeat',
    name: 'Radial Heartbeat (Studio Sim)',
    category: 'Simulated Animations',
    execution: 'local_simulated',
    animationPreset: 'Heartbeat',
    description: 'Radial crimson shockwave animation rendered locally in Animation Studio.',
  },
];
