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

/** Modes whose hardware animation supports a left/right direction flag (`DD`). */
export const DIRECTIONAL_MODE_IDS: ReadonlySet<number> = new Set<number>([
  MODES.wave,
  MODES.wave_diagonal,
  MODES.laser,
  MODES.raindrop,
]);

export function resolveModeDirection(mode: number, direction: number): 0 | 1 {
  const m = Math.trunc(mode) & 0xff;
  if (!DIRECTIONAL_MODE_IDS.has(m)) return 0;
  return direction ? 1 : 0;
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

export type HardwareOperationKind = 'read_probe' | 'volatile_hid' | 'persistent_flash';

/**
 * Registry of HID command opcodes independently verified on CB-GK-37 firmware
 * to update volatile RAM only without touching MCU flash.
 * Currently empty: none of 0x08, 0x30, or 0x12 are verified volatile-only,
 * so all lighting write commands are conservatively treated as persistent flash writes.
 */
export const VERIFIED_VOLATILE_COMMANDS: ReadonlySet<number> = new Set<number>();

export function isVerifiedVolatileCommand(commandId: number): boolean {
  return VERIFIED_VOLATILE_COMMANDS.has(commandId & 0xff);
}

export interface EffectHardwareSpec {
  mode: number;
  brightness?: number;
  speed?: number;
  direction?: number;
  colorSlot?: number;
  customRgb8?: RGBTuple | null;
  paletteRgb8?: RGBTuple[] | null;
}

/**
 * Normalize an effect command into the exact quantized 6-bit HID state
 * transmitted by 0x30 + 0x08 so identical hardware states deduplicate cleanly.
 */
export function normalizeEffectStatePayload(spec: EffectHardwareSpec): Record<string, unknown> {
  const mode = Math.trunc(spec.mode) & 0xff;
  const brightness = clamp(Math.trunc(spec.brightness ?? 48), 0, 63);
  const speed = clamp(Math.trunc(spec.speed ?? 4), 1, 7);
  const direction = resolveModeDirection(mode, spec.direction ?? 0);
  const colorSlot = clamp(Math.trunc(spec.colorSlot ?? 7), 0, 7);

  const customRgb6: RGBTuple = spec.customRgb8
    ? rgb8ToRgb6(...spec.customRgb8)
    : [63, 63, 63];

  const effectiveSlotsRgb6: RGBTuple[] =
    spec.paletteRgb8 && spec.paletteRgb8.length === 7
      ? spec.paletteRgb8.map((rgb) => rgb8ToRgb6(...rgb))
      : DEFAULT_COLOR_SLOTS.map((slot, idx) => (idx === 6 ? customRgb6 : ([...slot] as RGBTuple)));

  return {
    type: 'effect',
    mode,
    brightness,
    speed,
    direction,
    color_slot: colorSlot,
    palette_rgb6: effectiveSlotsRgb6,
  };
}

/**
 * Normalize a per-key static map into the exact quantized 6-bit HID state
 * transmitted by 0x12 pages + 0x08 (0x33), omitting unlit/zero LEDs.
 */
export function normalizePerKeyStatePayload(
  ledColorsRgb8: Record<number, RGBTuple>,
  brightness = 63
): Record<string, unknown> {
  const normalizedLeds: Record<string, RGBTuple> = {};
  for (const [k, v] of Object.entries(ledColorsRgb8)) {
    const idx = Number(k);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) continue;
    const [r6, g6, b6] = rgb8ToRgb6(v[0], v[1], v[2]);
    if (r6 > 0 || g6 > 0 || b6 > 0) {
      normalizedLeds[String(idx)] = [r6, g6, b6];
    }
  }

  return {
    type: 'per_key',
    brightness: clamp(Math.trunc(brightness), 0, 63),
    leds: normalizedLeds,
  };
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
