/**
 * Data-driven Static Lighting Design Template Engine for Cosmic Byte Firefly CB-GK-37.
 * Completely decoupled from UI rendering and HID hardware transport.
 * All 50 templates use verified 87-key GK-37 physical geometry (never random LED indices).
 */

import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS, KeyDef } from '../keyboard/layout';
import { multiStop } from './generators';

export type StaticTemplateCategory =
  | 'Minimal'
  | 'Gaming'
  | 'Gradients'
  | 'Aesthetic'
  | 'Advanced';

export type StaticGradientDir = 'horizontal' | 'vertical' | 'diagonal' | 'radial';

export interface StaticTemplateDef {
  id: string;
  name: string;
  category: StaticTemplateCategory;
  description: string;
  palette: string[]; // [primary, secondary, accent, ...]
  tags: string[];
  supportsDirection?: boolean;
  defaultDirection?: StaticGradientDir;
  build: (palette: string[], dir?: StaticGradientDir) => Record<string, string>;
}

const normX = (k: KeyDef) => (k.x + k.w * 0.5) / BOARD_WIDTH_U;
const normY = (k: KeyDef) => (k.y + k.h * 0.5) / BOARD_HEIGHT_U;

function gradCoord(k: KeyDef, dir: StaticGradientDir = 'horizontal'): number {
  const x = normX(k);
  const y = normY(k);
  switch (dir) {
    case 'vertical':
      return y;
    case 'diagonal':
      return Math.min(1, Math.max(0, x * 0.65 + y * 0.35));
    case 'radial':
      return Math.min(1, Math.hypot((x - 0.5) * 1.4, (y - 0.5) * 1.4));
    default:
      return x;
  }
}

function buildAll(fn: (k: KeyDef, x: number, y: number) => string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    out[k.keyId] = fn(k, normX(k), normY(k)).toUpperCase();
  }
  return out;
}

const WASD = new Set(['W', 'A', 'S', 'D']);
const ARROWS = new Set(['UP', 'DOWN', 'LEFT', 'RIGHT']);
const FPS_CORE = new Set(['W', 'A', 'S', 'D', 'Q', 'E', 'R', 'F', 'G', 'C', 'SPACE', 'LSHIFT', 'LCTRL', '1', '2', '3', '4']);
const MOBA_CORE = new Set(['Q', 'W', 'E', 'R', 'D', 'F', 'B', '1', '2', '3', '4', 'SPACE']);
const DEV_ACCENT = new Set(['ESC', 'TAB', 'LCTRL', 'LSHIFT', 'ENTER', 'BKSP', 'LBRACK', 'RBRACK', 'SEMI', 'QUOTE', 'SLASH', 'BSLASH', 'MINUS', 'EQUAL']);
const VIM_NAV = new Set(['H', 'J', 'K', 'L', 'ESC', 'I', 'V', 'SLASH', 'SEMI']);

function gradientTemplate(
  id: string,
  name: string,
  category: StaticTemplateCategory,
  description: string,
  palette: string[],
  tags: string[],
  defaultDirection: StaticGradientDir = 'horizontal'
): StaticTemplateDef {
  return {
    id,
    name,
    category,
    description,
    palette,
    tags,
    supportsDirection: true,
    defaultDirection,
    build: (pal, dir = defaultDirection) => {
      const stops = pal.length >= 2 ? pal : [pal[0] ?? '#00E5FF', '#A855F7'];
      return buildAll((k) => multiStop(stops, gradCoord(k, dir)));
    },
  };
}

export const STATIC_TEMPLATES: StaticTemplateDef[] = [
  // =========================================================================
  // A. MINIMAL DESIGNS (8)
  // =========================================================================
  {
    id: 'min_pure_white',
    name: 'Pure White',
    category: 'Minimal',
    description: 'Clean studio white across all 87 keys.',
    palette: ['#FFFFFF', '#E2E8F0', '#CBD5E1'],
    tags: ['white', 'clean', 'studio'],
    build: (p) => buildAll((k) => (k.group === 'modifier' ? p[1] ?? p[0] : p[0])),
  },
  {
    id: 'min_arctic_ice',
    name: 'Arctic Ice',
    category: 'Minimal',
    description: 'Crisp glacier white alphas with pale ice-blue modifiers.',
    palette: ['#E0F2FE', '#38BDF8', '#7DD3FC'],
    tags: ['blue', 'ice', 'clean'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.group === 'arrow'
          ? p[1]
          : k.group === 'modifier' || k.group === 'function'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'min_midnight_black',
    name: 'Midnight Black',
    category: 'Minimal',
    description: 'Stealth deep-indigo base with subtle cyan edge highlights.',
    palette: ['#1E293B', '#00E5FF', '#334155'],
    tags: ['dark', 'stealth', 'minimal'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'SPACE' || ARROWS.has(k.keyId)
          ? p[1]
          : k.group === 'modifier'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'min_soft_lavender',
    name: 'Soft Lavender',
    category: 'Minimal',
    description: 'Calm pastel lavender alphas framed by cool violet modifiers.',
    palette: ['#DDD6FE', '#A78BFA', '#C4B5FD'],
    tags: ['purple', 'pastel', 'calm'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'modifier' || k.group === 'arrow'
          ? p[1]
          : k.group === 'function'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'min_warm_amber',
    name: 'Warm Amber',
    category: 'Minimal',
    description: 'Eye-friendly tungsten amber ideal for late-night typing.',
    palette: ['#F59E0B', '#D97706', '#FDE68A'],
    tags: ['orange', 'amber', 'night'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER'
          ? p[2]
          : k.group === 'modifier'
          ? p[1]
          : p[0]
      ),
  },
  {
    id: 'min_monochrome_grey',
    name: 'Monochrome Grey',
    category: 'Minimal',
    description: 'Balanced neutral slate tones with crisp white function accents.',
    palette: ['#94A3B8', '#475569', '#F8FAFC'],
    tags: ['grey', 'neutral', 'work'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER' || ARROWS.has(k.keyId)
          ? p[2]
          : k.group === 'modifier' || k.group === 'nav'
          ? p[1]
          : p[0]
      ),
  },
  {
    id: 'min_minimal_cyan',
    name: 'Minimal Cyan',
    category: 'Minimal',
    description: 'Clean ice-white typing block with precision cyan accents.',
    palette: ['#00E5FF', '#0E7490', '#ECFEFF'],
    tags: ['cyan', 'clean', 'modern'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'modifier' || k.group === 'function'
          ? p[1]
          : k.keyId === 'ESC' || k.keyId === 'SPACE' || ARROWS.has(k.keyId)
          ? p[0]
          : p[2]
      ),
  },
  {
    id: 'min_clean_silver',
    name: 'Clean Silver',
    category: 'Minimal',
    description: 'Metallic silver-blue deck inspired by anodized aluminum boards.',
    palette: ['#CBD5E1', '#64748B', '#38BDF8'],
    tags: ['silver', 'grey', 'pro'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER'
          ? p[2]
          : k.group === 'modifier' || k.group === 'function'
          ? p[1]
          : p[0]
      ),
  },

  // =========================================================================
  // B. GAMING DESIGNS (10)
  // =========================================================================
  {
    id: 'gam_fps_tactical',
    name: 'FPS Tactical',
    category: 'Gaming',
    description: 'High-contrast crimson WASD & reload cluster over stealth blue.',
    palette: ['#EF4444', '#1E3A8A', '#FACC15'],
    tags: ['fps', 'red', 'wasd'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || k.keyId === 'ESC'
          ? p[0]
          : FPS_CORE.has(k.keyId) || ARROWS.has(k.keyId)
          ? p[2]
          : p[1]
      ),
  },
  {
    id: 'gam_valorant_red',
    name: 'Valorant Red',
    category: 'Gaming',
    description: 'Radiant scarlet abilities & movement keys with crisp white frame.',
    palette: ['#FF4655', '#0F172A', '#FFFFFF'],
    tags: ['valorant', 'red', 'esports'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || ['Q', 'E', 'C', 'X', 'ESC'].includes(k.keyId)
          ? p[0]
          : ['1', '2', '3', '4', 'R', 'F', 'B', 'SPACE', 'LSHIFT', 'LCTRL'].includes(k.keyId)
          ? p[2]
          : p[1]
      ),
  },
  {
    id: 'gam_cs_tactical_blue',
    name: 'CS Tactical Blue',
    category: 'Gaming',
    description: 'Counter-Terrorist cobalt deck with amber utility & buy keys.',
    palette: ['#2563EB', '#F59E0B', '#00E5FF'],
    tags: ['cs2', 'blue', 'fps'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || ARROWS.has(k.keyId)
          ? p[2]
          : ['B', 'E', 'G', 'R', '1', '2', '3', '4', '5'].includes(k.keyId)
          ? p[1]
          : p[0]
      ),
  },
  {
    id: 'gam_cyberpunk',
    name: 'Cyberpunk',
    category: 'Gaming',
    description: 'Night City yellow alphas slashed by electric cyan and magenta.',
    palette: ['#FCE803', '#FF007F', '#00F0FF'],
    tags: ['cyberpunk', 'yellow', 'neon'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'modifier' || k.group === 'function'
          ? p[1]
          : k.group === 'arrow' || k.group === 'nav' || WASD.has(k.keyId)
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'gam_neon_gamer',
    name: 'Neon Gamer',
    category: 'Gaming',
    description: 'Electric magenta-to-cyan deck with acid-lime movement keys.',
    palette: ['#FF00AA', '#00E5FF', '#76FF03'],
    tags: ['neon', 'pink', 'cyan'],
    build: (p) =>
      buildAll((k, x) =>
        WASD.has(k.keyId) || ARROWS.has(k.keyId) ? p[2] : multiStop([p[0], p[1]], x)
      ),
  },
  {
    id: 'gam_toxic_green',
    name: 'Toxic Green',
    category: 'Gaming',
    description: 'Radioactive lime core with dark emerald chassis & amber alerts.',
    palette: ['#22C55E', '#064E3B', '#FACC15'],
    tags: ['green', 'toxic', 'gaming'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || k.keyId === 'ESC' || k.keyId === 'SPACE'
          ? p[2]
          : k.group === 'alpha' || k.group === 'arrow'
          ? p[0]
          : p[1]
      ),
  },
  {
    id: 'gam_blood_moon',
    name: 'Blood Moon',
    category: 'Gaming',
    description: 'Deep crimson glow with ember-orange highlights and obsidian frame.',
    palette: ['#DC2626', '#450A0A', '#FF6D00'],
    tags: ['red', 'dark', 'crimson'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || WASD.has(k.keyId) || k.keyId === 'ENTER'
          ? p[2]
          : k.group === 'alpha' || k.group === 'number'
          ? p[0]
          : p[1]
      ),
  },
  {
    id: 'gam_ghost_purple',
    name: 'Ghost Purple',
    category: 'Gaming',
    description: 'Phantom ultraviolet alphas paired with icy spectral cyan keys.',
    palette: ['#7C3AED', '#2E1065', '#00E5FF'],
    tags: ['purple', 'phantom', 'gaming'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || ARROWS.has(k.keyId) || k.keyId === 'ESC'
          ? p[2]
          : k.group === 'alpha'
          ? p[0]
          : p[1]
      ),
  },
  {
    id: 'gam_gaming_arena',
    name: 'Gaming Arena',
    category: 'Gaming',
    description: 'Tournament-grade split: orange left-hand combat, blue right-hand.',
    palette: ['#FF5722', '#00B0FF', '#FFFFFF'],
    tags: ['esports', 'orange', 'blue'],
    build: (p) =>
      buildAll((k, x) =>
        WASD.has(k.keyId) || k.keyId === 'SPACE' ? p[2] : x < 0.48 ? p[0] : p[1]
      ),
  },
  {
    id: 'gam_rgb_competitive',
    name: 'RGB Competitive',
    category: 'Gaming',
    description: 'Tri-zone esports map: red WASD, cyan numbers, violet modifiers.',
    palette: ['#FF1744', '#00E5FF', '#A855F7'],
    tags: ['esports', 'rgb', 'competitive'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || k.keyId === 'ESC'
          ? p[0]
          : k.group === 'number' || k.group === 'function' || ARROWS.has(k.keyId)
          ? p[1]
          : p[2]
      ),
  },

  // =========================================================================
  // C. GRADIENT DESIGNS (10)
  // =========================================================================
  gradientTemplate(
    'grad_purple_blue',
    'Purple to Blue',
    'Gradients',
    'Smooth ultraviolet into electric sapphire sweep.',
    ['#9333EA', '#4F46E5', '#00B0FF'],
    ['purple', 'blue', 'gradient']
  ),
  gradientTemplate(
    'grad_red_orange',
    'Red to Orange',
    'Gradients',
    'Molten crimson flowing into bright solar tangerine.',
    ['#FF002B', '#FF5500', '#FFB300'],
    ['red', 'orange', 'gradient']
  ),
  gradientTemplate(
    'grad_cyan_purple',
    'Cyan to Purple',
    'Gradients',
    'Signature Firefly neon cyan blending into deep violet.',
    ['#00E5FF', '#3B82F6', '#A855F7'],
    ['cyan', 'purple', 'gradient']
  ),
  gradientTemplate(
    'grad_green_yellow',
    'Green to Yellow',
    'Gradients',
    'Fresh emerald transitioning smoothly into sunlit gold.',
    ['#00C853', '#76FF03', '#FFD600'],
    ['green', 'yellow', 'gradient']
  ),
  gradientTemplate(
    'grad_sunset',
    'Sunset Gradient',
    'Gradients',
    'Warm dusk palette from magenta twilight to golden amber.',
    ['#6D28D9', '#EC4899', '#F97316', '#FACC15'],
    ['sunset', 'orange', 'pink'],
    'diagonal'
  ),
  gradientTemplate(
    'grad_ocean',
    'Ocean Gradient',
    'Gradients',
    'Abyssal navy rising into turquoise tropical shallows.',
    ['#1D4ED8', '#0284C7', '#00E5FF', '#2DD4BF'],
    ['ocean', 'blue', 'cyan']
  ),
  gradientTemplate(
    'grad_pink_violet',
    'Pink to Violet',
    'Gradients',
    'Hot rose fading smoothly into rich royal amethyst.',
    ['#FF007F', '#D946EF', '#7C3AED'],
    ['pink', 'purple', 'gradient']
  ),
  gradientTemplate(
    'grad_arctic',
    'Arctic Gradient',
    'Gradients',
    'Frosty white-cyan fading across crisp polar sky blues.',
    ['#F0F9FF', '#38BDF8', '#0284C7', '#1E3A8A'],
    ['arctic', 'blue', 'white'],
    'vertical'
  ),
  gradientTemplate(
    'grad_rainbow',
    'Rainbow Gradient',
    'Gradients',
    'Full-spectrum static rainbow across all 87 keys.',
    ['#FF0033', '#FF7A00', '#FFE600', '#00E676', '#00E5FF', '#3B82F6', '#A855F7'],
    ['rainbow', 'rgb', 'spectrum']
  ),
  gradientTemplate(
    'grad_midnight',
    'Midnight Gradient',
    'Gradients',
    'Deep nocturnal indigo flowing into electric cobalt and violet.',
    ['#1E1B4B', '#312E81', '#4338CA', '#7C3AED'],
    ['dark', 'indigo', 'purple'],
    'diagonal'
  ),

  // =========================================================================
  // D. AESTHETIC DESIGNS (10)
  // =========================================================================
  {
    id: 'aes_sakura',
    name: 'Sakura',
    category: 'Aesthetic',
    description: 'Japanese cherry-petal pinks with soft snow-white alphas.',
    palette: ['#FF80AB', '#FFE4EC', '#FF4081'],
    tags: ['pink', 'sakura', 'pastel'],
    build: (p) =>
      buildAll((k, _x, y) =>
        k.group === 'modifier' || k.group === 'arrow'
          ? p[2]
          : multiStop([p[0], p[1]], y)
      ),
  },
  {
    id: 'aes_cotton_candy',
    name: 'Cotton Candy',
    category: 'Aesthetic',
    description: 'Dreamy pastel sky blue melting into bubble-gum pink.',
    palette: ['#38BDF8', '#F472B6', '#FDE68A'],
    tags: ['pastel', 'pink', 'blue'],
    supportsDirection: true,
    defaultDirection: 'horizontal',
    build: (p, dir = 'horizontal') =>
      buildAll((k) =>
        k.keyId === 'SPACE' || k.keyId === 'ESC'
          ? p[2]
          : multiStop([p[0], p[1]], gradCoord(k, dir))
      ),
  },
  {
    id: 'aes_dreamy_pastel',
    name: 'Dreamy Pastel',
    category: 'Aesthetic',
    description: 'Soft mint, lavender, and peach clouds across every row.',
    palette: ['#A7F3D0', '#DDD6FE', '#FBCFE8', '#FDE68A'],
    tags: ['pastel', 'soft', 'aesthetic'],
    supportsDirection: true,
    defaultDirection: 'diagonal',
    build: (p, dir = 'diagonal') => buildAll((k) => multiStop(p, gradCoord(k, dir))),
  },
  {
    id: 'aes_cherry_blossom',
    name: 'Cherry Blossom',
    category: 'Aesthetic',
    description: 'Deep rose modifiers framing delicate blush-pink keycaps.',
    palette: ['#FF4081', '#FF80AB', '#FFFFFF'],
    tags: ['pink', 'floral', 'aesthetic'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER' || k.keyId === 'SPACE'
          ? p[2]
          : k.group === 'modifier' || k.group === 'function'
          ? p[0]
          : p[1]
      ),
  },
  {
    id: 'aes_retro_wave',
    name: 'Retro Wave',
    category: 'Aesthetic',
    description: '80s arcade rows alternating electric magenta, violet, and cyan.',
    palette: ['#FF007F', '#7C3AED', '#00F0FF'],
    tags: ['retro', '80s', 'synth'],
    build: (p) =>
      buildAll((k) => (k.row <= 1 ? p[0] : k.row <= 3 ? p[1] : p[2])),
  },
  {
    id: 'aes_synthwave',
    name: 'Synthwave',
    category: 'Aesthetic',
    description: 'Outrun horizon: sunset orange top rows over neon grid cyan.',
    palette: ['#FF6D00', '#FF007F', '#00E5FF', '#6D28D9'],
    tags: ['synthwave', 'outrun', 'neon'],
    supportsDirection: true,
    defaultDirection: 'vertical',
    build: (p, dir = 'vertical') => buildAll((k) => multiStop(p, gradCoord(k, dir))),
  },
  {
    id: 'aes_galaxy',
    name: 'Galaxy',
    category: 'Aesthetic',
    description: 'Deep cosmic nebula radial core with starlight white accents.',
    palette: ['#FF00AA', '#6D28D9', '#00E5FF', '#1E1B4B'],
    tags: ['space', 'purple', 'galaxy'],
    supportsDirection: true,
    defaultDirection: 'radial',
    build: (p, dir = 'radial') =>
      buildAll((k) =>
        ['ESC', 'F5', 'Y', 'U', 'G', 'J', 'M', 'PRTSC'].includes(k.keyId)
          ? '#FFFFFF'
          : multiStop(p, gradCoord(k, dir))
      ),
  },
  {
    id: 'aes_northern_lights',
    name: 'Northern Lights',
    category: 'Aesthetic',
    description: 'Aurora borealis ribbons of emerald green, cyan, and violet.',
    palette: ['#00E676', '#00E5FF', '#7C3AED', '#0F172A'],
    tags: ['aurora', 'green', 'cyan'],
    supportsDirection: true,
    defaultDirection: 'diagonal',
    build: (p, dir = 'diagonal') => buildAll((k) => multiStop(p.slice(0, 3), gradCoord(k, dir))),
  },
  {
    id: 'aes_sunset_horizon',
    name: 'Sunset Horizon',
    category: 'Aesthetic',
    description: 'Golden sun centered on home row with twilight purple edges.',
    palette: ['#FFD600', '#FF5722', '#9333EA'],
    tags: ['sunset', 'warm', 'radial'],
    supportsDirection: true,
    defaultDirection: 'radial',
    build: (p, dir = 'radial') => buildAll((k) => multiStop(p, gradCoord(k, dir))),
  },
  {
    id: 'aes_lavender_dreams',
    name: 'Lavender Dreams',
    category: 'Aesthetic',
    description: 'Lilac alphas with sky-blue arrows and warm rose modifiers.',
    palette: ['#C084FC', '#F472B6', '#38BDF8'],
    tags: ['lavender', 'purple', 'pastel'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'arrow' || k.group === 'nav'
          ? p[2]
          : k.group === 'modifier'
          ? p[1]
          : p[0]
      ),
  },

  // =========================================================================
  // E. ADVANCED PER-KEY DESIGNS (12)
  // =========================================================================
  {
    id: 'adv_wasd_highlight',
    name: 'WASD Highlight',
    category: 'Advanced',
    description: 'Precision neon cyan WASD + arrows over calm neutral slate.',
    palette: ['#00E5FF', '#334155', '#FF007F'],
    tags: ['wasd', 'gaming', 'clean'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId) || ARROWS.has(k.keyId)
          ? p[0]
          : k.keyId === 'ESC' || k.keyId === 'SPACE'
          ? p[2]
          : p[1]
      ),
  },
  {
    id: 'adv_gaming_core',
    name: 'Gaming Core',
    category: 'Advanced',
    description: 'Color-coded FPS & MOBA cluster (WASD, QWER, 1–4, Space, Shift).',
    palette: ['#00E676', '#FF9100', '#3B82F6'],
    tags: ['moba', 'fps', 'zones'],
    build: (p) =>
      buildAll((k) =>
        WASD.has(k.keyId)
          ? p[0]
          : MOBA_CORE.has(k.keyId) || FPS_CORE.has(k.keyId)
          ? p[1]
          : p[2]
      ),
  },
  {
    id: 'adv_developer_mode',
    name: 'Developer Mode',
    category: 'Advanced',
    description: 'IDE-optimized layout highlighting brackets, Enter, Esc, and Vim nav.',
    palette: ['#38BDF8', '#F59E0B', '#A855F7'],
    tags: ['dev', 'coding', 'ide'],
    build: (p) =>
      buildAll((k) =>
        DEV_ACCENT.has(k.keyId)
          ? p[1]
          : VIM_NAV.has(k.keyId) || ARROWS.has(k.keyId)
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'adv_terminal_green',
    name: 'Terminal Green',
    category: 'Advanced',
    description: 'Classic phosphor-green terminal alphas with bright mint control keys.',
    palette: ['#00C853', '#69F0AE', '#004D40'],
    tags: ['green', 'terminal', 'coding'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER' || k.keyId === 'SPACE' || ARROWS.has(k.keyId)
          ? p[1]
          : k.group === 'modifier' || k.group === 'function'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'adv_hacker_matrix',
    name: 'Hacker Matrix',
    category: 'Advanced',
    description: 'Cascading emerald & neon-green columns inspired by digital rain.',
    palette: ['#00FF41', '#008F11', '#B9F6CA'],
    tags: ['matrix', 'green', 'hacker'],
    build: (p) =>
      buildAll((k) => {
        const col = Math.round(k.x);
        const phase = (col * 3 + k.row) % 4;
        return phase === 0 ? p[2] : phase === 1 || phase === 2 ? p[0] : p[1];
      }),
  },
  {
    id: 'adv_function_row_accent',
    name: 'Function Row Accent',
    category: 'Advanced',
    description: 'Crisp studio white board crowned with a vibrant coral F-row.',
    palette: ['#F8FAFC', '#FF4655', '#38BDF8'],
    tags: ['minimal', 'function', 'accent'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'function'
          ? p[1]
          : k.group === 'arrow'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'adv_modifier_highlight',
    name: 'Modifier Highlight',
    category: 'Advanced',
    description: 'High-visibility violet perimeter framing bright ice-cyan alphas.',
    palette: ['#00E5FF', '#A855F7', '#F472B6'],
    tags: ['modifiers', 'frame', 'dual'],
    build: (p) =>
      buildAll((k) =>
        k.group === 'modifier'
          ? p[1]
          : k.group === 'function' || k.group === 'nav' || k.group === 'arrow'
          ? p[2]
          : p[0]
      ),
  },
  {
    id: 'adv_split_colour',
    name: 'Split Colour Layout',
    category: 'Advanced',
    description: 'Bold 50/50 dual-zone split with glowing white center divider.',
    palette: ['#FF0055', '#00E5FF', '#FFFFFF'],
    tags: ['split', 'dual', 'contrast'],
    build: (p) =>
      buildAll((k, x) =>
        Math.abs(x - 0.48) < 0.045 ? p[2] : x < 0.48 ? p[0] : p[1]
      ),
  },
  {
    id: 'adv_checkerboard',
    name: 'Checkerboard',
    category: 'Advanced',
    description: 'Alternating dual-colour pixel checkerboard across every keycap.',
    palette: ['#00E5FF', '#A855F7', '#FF007F'],
    tags: ['pattern', 'checkerboard', 'geometric'],
    build: (p) =>
      buildAll((k) =>
        k.keyId === 'ESC' || k.keyId === 'ENTER'
          ? p[2]
          : (k.row + Math.round(k.x)) % 2 === 0
          ? p[0]
          : p[1]
      ),
  },
  {
    id: 'adv_diagonal_spectrum',
    name: 'Diagonal Spectrum',
    category: 'Advanced',
    description: '45° angled full-spectrum bands sweeping from Esc to Right Arrow.',
    palette: ['#FF004C', '#FF8800', '#FFE600', '#00E676', '#00E5FF', '#7C3AED'],
    tags: ['diagonal', 'rainbow', 'spectrum'],
    supportsDirection: true,
    defaultDirection: 'diagonal',
    build: (p, dir = 'diagonal') => buildAll((k) => multiStop(p, gradCoord(k, dir))),
  },
  {
    id: 'adv_rgb_zones',
    name: 'RGB Zones',
    category: 'Advanced',
    description: 'Classic 3-band hardware RGB: Red left, Green center, Blue right.',
    palette: ['#FF0033', '#00E676', '#0088FF'],
    tags: ['rgb', 'zones', 'classic'],
    build: (p) =>
      buildAll((_k, x) => (x < 0.34 ? p[0] : x < 0.67 ? p[1] : p[2])),
  },
  {
    id: 'adv_custom_rainbow_zones',
    name: 'Custom Rainbow Zones',
    category: 'Advanced',
    description: '6-zone functional color map: F-row, Numbers, Alphas, Mods, Nav, Arrows.',
    palette: ['#FF0055', '#FF8800', '#00E676', '#00E5FF', '#7C3AED', '#FF00AA'],
    tags: ['zones', 'rainbow', 'functional'],
    build: (p) =>
      buildAll((k) => {
        switch (k.group) {
          case 'function':
            return p[0] ?? '#FF0055';
          case 'number':
            return p[1] ?? '#FF8800';
          case 'alpha':
            return p[2] ?? '#00E676';
          case 'modifier':
            return p[3] ?? '#00E5FF';
          case 'nav':
            return p[4] ?? '#7C3AED';
          case 'arrow':
            return p[5] ?? '#FF00AA';
          default:
            return p[2] ?? '#00E5FF';
        }
      }),
  },
];

export const STATIC_TEMPLATE_MAP: Record<string, StaticTemplateDef> = Object.fromEntries(
  STATIC_TEMPLATES.map((t) => [t.id, t])
);

export const STATIC_CATEGORIES: StaticTemplateCategory[] = [
  'Minimal',
  'Gaming',
  'Gradients',
  'Aesthetic',
  'Advanced',
];

/** Dominant color family bucket for filtering templates by dominant color. */
export function getDominantColorFamily(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  if (max < 75) return 'Dark';
  if (sat < 0.18) return max > 180 ? 'White' : 'Dark';
  let h = 0;
  const d = max - min;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  if (h < 20 || h >= 335) return 'Red';
  if (h < 50) return 'Orange';
  if (h < 72) return 'Yellow';
  if (h < 165) return 'Green';
  if (h < 205) return 'Cyan';
  if (h < 255) return 'Blue';
  if (h < 300) return 'Purple';
  return 'Pink';
}
