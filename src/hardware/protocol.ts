/**
 * Pure USB HID protocol definitions for Cosmic Byte Firefly CB-GK-37 (Holtek 04D9:A1CD).
 * Direct, byte-exact TypeScript port of the verified Python `hardware/protocol.py`.
 *
 * Verified protocol:
 * - Control interface: USB interface 2 (usage page 0xFF01)
 *   * 8-byte Feature Report (report ID 0x00)
 *   * 64-byte Output Report (report ID 0x00)
 * - Status interface: USB interface 1 (usage page 0xFF02)
 *   * 12-byte Input Report: 04 00 xx 08 MM BB SS DD CC C4 3B ff
 *
 * Do NOT invent HID report formats or undocumented commands.
 */

export const DEFAULT_VID = 0x04d9;
export const DEFAULT_PID = 0xa1cd;

export const CONTROL_USAGE_PAGE = 0xff01;
export const STATUS_USAGE_PAGE = 0xff02;
export const CONTROL_INTERFACE = 2;
export const STATUS_INTERFACE = 1;

export type RGBTuple = [number, number, number];

export const MODES = {
  static: 0x00,
  breathe: 0x01,
  fade: 0x02,
  reactive: 0x03,
  little_stars: 0x04,
  laser: 0x05,
  wave: 0x06,
  neon: 0x07,
  raindrop: 0x08,
  ripple: 0x09,
  wave_diagonal: 0x0a,
  swirl: 0x0b,
  per_key: 0x33,
} as const;

export type ModeName = keyof typeof MODES;

export const DIRECTIONAL_MODE_IDS = new Set<number>([
  MODES.wave,
  MODES.wave_diagonal,
  MODES.laser,
  MODES.raindrop,
]);

/** Only directional MCU modes accept DD=1; all others strictly receive DD=0. */
export function resolveModeDirection(mode: number, direction: number): number {
  return DIRECTIONAL_MODE_IDS.has(Math.trunc(mode)) ? (direction ? 1 : 0) : 0;
}

export type LedGammaMode = 'off' | 'standard' | 'vivid';

/**
 * Perceptual sRGB -> linear SMD RGB LED gamma & green-die compensation.
 * Physical SMD 5050/3528 LEDs are linear in PWM duty cycle and their green die
 * is noticeably brighter than red/blue, making linear 6-bit purples/oranges look
 * washed-out pastel white. Applying gamma (~2.2 or ~2.6) + slight green trim
 * restores rich, screen-accurate saturation on the GK-37 hardware.
 */
export function applyLedGammaRgb8(rgb: RGBTuple, mode: LedGammaMode = 'standard'): RGBTuple {
  if (mode === 'off') return rgb;
  const gamma = mode === 'vivid' ? 2.6 : 2.2;
  const gScale = mode === 'vivid' ? 0.80 : 0.86;
  const bScale = mode === 'vivid' ? 0.92 : 0.96;

  const mapCh = (v: number, scale: number): number => {
    const n = clamp(v, 0, 255) / 255;
    if (n <= 0) return 0;
    const out = Math.round(Math.pow(n, gamma) * 255 * scale);
    // Keep non-zero dim accents from collapsing to 0 unless truly black
    return v >= 16 && out < 5 ? 5 : clamp(out, 0, 255);
  };

  return [mapCh(rgb[0], 1.0), mapCh(rgb[1], gScale), mapCh(rgb[2], bScale)];
}

export const MODE_LABELS: Record<ModeName, string> = {
  static: 'Static',
  breathe: 'Breathing',
  fade: 'Colour Fade',
  reactive: 'Reactive',
  little_stars: 'Little Stars',
  laser: 'Laser',
  wave: 'Rainbow Wave',
  neon: 'Spectrum Neon',
  raindrop: 'Raindrop',
  ripple: 'Ripple',
  wave_diagonal: 'Diagonal Wave',
  swirl: 'Vortex Swirl',
  per_key: 'Per-Key Static',
};

export const MODE_ID_TO_NAME: Record<number, ModeName> = Object.fromEntries(
  Object.entries(MODES).map(([name, id]) => [id, name as ModeName])
) as Record<number, ModeName>;

export const DEFAULT_COLOR_SLOTS: RGBTuple[] = [
  [63, 0, 0],
  [0, 63, 0],
  [63, 63, 0],
  [0, 0, 63],
  [0, 63, 63],
  [63, 0, 63],
  [63, 63, 63],
];

export const COLOR_SLOTS = {
  red: 0,
  green: 1,
  yellow: 2,
  blue: 3,
  cyan: 4,
  magenta: 5,
  custom: 6,
  rainbow: 7,
} as const;

export type ColorSlotName = keyof typeof COLOR_SLOTS;

export const COLOR_SLOT_ID_TO_NAME: Record<number, ColorSlotName> = Object.fromEntries(
  Object.entries(COLOR_SLOTS).map(([name, id]) => [id, name as ColorSlotName])
) as Record<number, ColorSlotName>;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/** Convert 8-bit RGB (0..255) to Holtek 6-bit RGB (0..63). */
export function rgb8ToRgb6(r: number, g: number, b: number): RGBTuple {
  return [
    clamp(Math.round((Math.trunc(r) * 63) / 255), 0, 63),
    clamp(Math.round((Math.trunc(g) * 63) / 255), 0, 63),
    clamp(Math.round((Math.trunc(b) * 63) / 255), 0, 63),
  ];
}

/** Convert 6-bit RGB (0..63) back to 8-bit RGB (0..255). */
export function rgb6ToRgb8(r: number, g: number, b: number): RGBTuple {
  return [
    clamp(Math.round((Math.trunc(r) * 255) / 63), 0, 255),
    clamp(Math.round((Math.trunc(g) * 255) / 63), 0, 255),
    clamp(Math.round((Math.trunc(b) * 255) / 63), 0, 255),
  ];
}

/** Parse '#RRGGBB' or 'RRGGBB' into [R, G, B] 0..255. */
export function hexToRgb8(hexColor: string): RGBTuple {
  const s = hexColor.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(s)) {
    throw new Error(`Invalid hex colour: "${hexColor}"`);
  }
  return [
    parseInt(s.slice(0, 2), 16),
    parseInt(s.slice(2, 4), 16),
    parseInt(s.slice(4, 6), 16),
  ];
}

/** Format [R, G, B] (0..255) as uppercase '#RRGGBB'. */
export function rgb8ToHex(r: number, g: number, b: number): string {
  const rr = clamp(Math.round(r), 0, 255).toString(16).padStart(2, '0');
  const gg = clamp(Math.round(g), 0, 255).toString(16).padStart(2, '0');
  const bb = clamp(Math.round(b), 0, 255).toString(16).padStart(2, '0');
  return `#${rr}${gg}${bb}`.toUpperCase();
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

/** Build verified 8-byte feature report payload (Report ID 0x00 is passed separately in WebHID). */
export function buildFeatureCmd(
  cmd: number,
  b1 = 0,
  b2 = 0,
  b3 = 0,
  b4 = 0,
  b5 = 0x55,
  b6 = 0xaa,
  b7 = 0x00
): Uint8Array {
  return new Uint8Array([
    cmd & 0xff,
    b1 & 0xff,
    b2 & 0xff,
    b3 & 0xff,
    b4 & 0xff,
    b5 & 0xff,
    b6 & 0xff,
    b7 & 0xff,
  ]);
}

/** Build 0x08 mode feature report: 08 MM BB SS DD CC C4 3B. */
export function buildModeCmd(
  mode: number,
  brightness: number,
  speed: number,
  direction: number,
  colorSlot: number
): Uint8Array {
  const bb = clamp(Math.trunc(brightness), 0, 63);
  const ss = clamp(Math.trunc(speed), 1, 7);
  const dd = resolveModeDirection(mode, direction);
  const cc = clamp(Math.trunc(colorSlot), 0, 7);
  return new Uint8Array([0x08, Math.trunc(mode) & 0xff, bb, ss, dd, cc, 0xc4, 0x3b]);
}

/** Build 64-byte output report for command 0x30 (7 x 6-bit RGB slots). */
export function buildColorTablePacket(
  customRgb6: RGBTuple = [63, 63, 63],
  paletteRgb6?: RGBTuple[] | null
): Uint8Array {
  const buf = new Uint8Array(64);
  let slots: RGBTuple[];

  if (paletteRgb6 && paletteRgb6.length === 7) {
    slots = paletteRgb6.map(([r, g, b]) => [
      clamp(Math.trunc(r), 0, 63),
      clamp(Math.trunc(g), 0, 63),
      clamp(Math.trunc(b), 0, 63),
    ]);
  } else {
    slots = DEFAULT_COLOR_SLOTS.map((s) => [...s] as RGBTuple);
    slots[6] = [
      clamp(Math.trunc(customRgb6[0]), 0, 63),
      clamp(Math.trunc(customRgb6[1]), 0, 63),
      clamp(Math.trunc(customRgb6[2]), 0, 63),
    ];
  }

  slots.forEach(([r, g, b], idx) => {
    buf[idx * 3 + 0] = r;
    buf[idx * 3 + 1] = g;
    buf[idx * 3 + 2] = b;
  });

  return buf;
}

/** Build 4 x 128-byte pages (flags, R, G, B) for command 0x12. */
export function buildPerKeyPages(
  ledColorsRgb8: Record<number, RGBTuple>
): [Uint8Array, Uint8Array, Uint8Array, Uint8Array] {
  const page0 = new Uint8Array(128);
  const page1 = new Uint8Array(128);
  const page2 = new Uint8Array(128);
  const page3 = new Uint8Array(128);

  for (const [key, rgb] of Object.entries(ledColorsRgb8)) {
    const i = Number(key);
    if (!Number.isInteger(i) || i < 0 || i >= 128) continue;
    const [r6, g6, b6] = rgb8ToRgb6(rgb[0], rgb[1], rgb[2]);
    if (r6 > 0 || g6 > 0 || b6 > 0) {
      page0[i] = 0x10;
      page1[i] = r6;
      page2[i] = g6;
      page3[i] = b6;
    }
  }

  return [page0, page1, page2, page3];
}

export interface UsbDeviceInfo {
  vendorId: number;
  productId: number;
  productName: string;
  controlUsagePage?: number;
  statusUsagePage?: number;
  simulated: boolean;
}

export interface DeviceStatus {
  connected: boolean;
  firmwareVersion: string | null;
  mode: number | null;
  brightness: number | null;
  speed: number | null;
  direction: number | null;
  colorSlot: number | null;
  rawHello: string | null;
  rawStatus: string | null;
  usbInfo: UsbDeviceInfo | null;
}

/** Decode 0x80 Hello feature report reply (handles both 8-byte and 9-byte with leading report ID). */
export function decodeHelloReply(raw: Uint8Array): string | null {
  let reply = raw;
  if (reply.length === 9 && reply[0] === 0x00) {
    reply = reply.slice(1);
  }
  if (reply.length >= 3 && reply[0] === 0x80) {
    const fw = (reply[1] << 8) | reply[2];
    return `0x${fw.toString(16).toUpperCase().padStart(4, '0')}`;
  }
  return null;
}

/** Decode 12-byte status input report: 04 00 xx 08 MM BB SS DD CC C4 3B ff. */
export function decodeStatusReport(raw: Uint8Array, status: DeviceStatus): DeviceStatus {
  if (raw.length > 0) {
    status.rawStatus = bytesToHex(raw);
    if (raw.length >= 11 && raw[3] === 0x08) {
      status.mode = raw[4];
      status.brightness = raw[5];
      status.speed = raw[6];
      status.direction = raw[7];
      status.colorSlot = raw[8];
    }
  }
  return status;
}
