/**
 * LED index mapping manager for Cosmic Byte Firefly CB-GK-37.
 * Maintains a strict separation between:
 * - Physical key identifier (e.g. 'ESC', 'W', 'SPACE')
 * - Visual keyboard position (in keyboard/layout.ts)
 * - Hardware LED index (0..127)
 * Never silently guesses uncalibrated LED indices.
 */

import { GK37_KEYS } from '../keyboard/layout';

export interface LedMappingData {
  version: number;
  calibrated: Record<string, number>;
  source?: 'manual' | 'guided_sweep' | 'template_unverified' | 'imported';
}

/**
 * Standard Holtek HT68FB560 / SONiX-style 87-key TKL reference matrix template.
 * NEVER applied automatically — only loaded when the user explicitly opts in
 * inside the Calibration Wizard and verifies indices with hardware Test Pulse.
 */
export const STANDARD_HOLTEK_TKL_TEMPLATE: Record<string, number> = {
  // Row 0 (Function + PrtSc/ScrLk/Pause)
  ESC: 0, F1: 2, F2: 3, F3: 4, F4: 5, F5: 6, F6: 7, F7: 8, F8: 9,
  F9: 10, F10: 11, F11: 12, F12: 13, PRTSC: 14, SCRLK: 15, PAUSE: 16,
  // Row 1 (Number row + Ins/Home/PgUp)
  GRAVE: 21, '1': 22, '2': 23, '3': 24, '4': 25, '5': 26, '6': 27, '7': 28,
  '8': 29, '9': 30, '0': 31, MINUS: 32, EQUAL: 33, BKSP: 34,
  INS: 35, HOME: 36, PGUP: 37,
  // Row 2 (QWERTY + Del/End/PgDn)
  TAB: 42, Q: 43, W: 44, E: 45, R: 46, T: 47, Y: 48, U: 49, I: 50,
  O: 51, P: 52, LBRACK: 53, RBRACK: 54, BSLASH: 55,
  DEL: 56, END: 57, PGDN: 58,
  // Row 3 (Home row)
  CAPS: 63, A: 64, S: 65, D: 66, F: 67, G: 68, H: 69, J: 70, K: 71,
  L: 72, SEMI: 73, QUOTE: 74, ENTER: 76,
  // Row 4 (Shift row + Up)
  LSHIFT: 84, Z: 86, X: 87, C: 88, V: 89, B: 90, N: 91, M: 92,
  COMMA: 93, DOT: 94, SLASH: 95, RSHIFT: 97, UP: 99,
  // Row 5 (Bottom row + Left/Down/Right)
  LCTRL: 105, LWIN: 106, LALT: 107, SPACE: 110, RALT: 114, FN: 115,
  MENU: 116, RCTRL: 117, LEFT: 119, DOWN: 120, RIGHT: 121,
};

export class LedMappingManager {
  private calibratedMap: Record<string, number> = {};
  public source: LedMappingData['source'] = 'manual';
  private onSave?: (data: LedMappingData) => Promise<void> | void;

  constructor(
    initial?: Record<string, number>,
    onSave?: (data: LedMappingData) => Promise<void> | void
  ) {
    if (initial) {
      this.calibratedMap = { ...initial };
    }
    this.onSave = onSave;
  }

  public loadFromData(data: LedMappingData | Record<string, number> | null | undefined): void {
    if (!data) return;
    const isWrapped =
      typeof data === 'object' && 'calibrated' in data && typeof data.calibrated === 'object';
    const sourceMap = isWrapped
      ? (data as LedMappingData).calibrated
      : (data as Record<string, number>);

    if (isWrapped && (data as LedMappingData).source) {
      this.source = (data as LedMappingData).source;
    }

    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(sourceMap)) {
      const idx = Number(v);
      if (Number.isInteger(idx) && idx >= 0 && idx < 128) {
        next[k] = idx;
      }
    }
    this.calibratedMap = next;
  }

  public toData(): LedMappingData {
    return {
      version: 1,
      calibrated: { ...this.calibratedMap },
      source: this.source,
    };
  }

  private persist(): void {
    if (this.onSave) {
      void Promise.resolve(this.onSave(this.toData())).catch(() => {});
    }
  }

  public isCalibrated(keyId: string): boolean {
    return Object.prototype.hasOwnProperty.call(this.calibratedMap, keyId);
  }

  public getLedIndex(keyId: string): number | null {
    return this.isCalibrated(keyId) ? this.calibratedMap[keyId] : null;
  }

  public setLedIndex(keyId: string, ledIndex: number, source?: LedMappingData['source']): void {
    const idx = Math.trunc(ledIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) {
      throw new Error(`LED index must be 0..127, got ${ledIndex}`);
    }
    this.calibratedMap[keyId] = idx;
    if (source) this.source = source;
    this.persist();
  }

  public applyTemplate(template: Record<string, number>): void {
    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(template)) {
      const idx = Math.trunc(v);
      if (Number.isInteger(idx) && idx >= 0 && idx < 128) {
        next[k] = idx;
      }
    }
    this.calibratedMap = next;
    this.source = 'template_unverified';
    this.persist();
  }

  public clearKey(keyId: string): void {
    if (this.isCalibrated(keyId)) {
      delete this.calibratedMap[keyId];
      this.persist();
    }
  }

  public resetAll(): void {
    this.calibratedMap = {};
    this.source = 'manual';
    this.persist();
  }

  public getAll(): Record<string, number> {
    return { ...this.calibratedMap };
  }

  public calibratedCount(): number {
    return Object.keys(this.calibratedMap).length;
  }

  public getUncalibratedKeys(): string[] {
    return GK37_KEYS.map((k) => k.keyId).filter((id) => !this.isCalibrated(id));
  }

  /** Detect duplicate LED indices assigned to more than one physical key. */
  public findCollisions(): Array<{ ledIndex: number; keys: string[] }> {
    const byIdx = new Map<number, string[]>();
    for (const [keyId, ledIdx] of Object.entries(this.calibratedMap)) {
      const list = byIdx.get(ledIdx) ?? [];
      list.push(keyId);
      byIdx.set(ledIdx, list);
    }
    const collisions: Array<{ ledIndex: number; keys: string[] }> = [];
    for (const [ledIndex, keys] of byIdx.entries()) {
      if (keys.length > 1) {
        collisions.push({ ledIndex, keys });
      }
    }
    return collisions;
  }

  /**
   * Map visual per-key hex colours to hardware LED indices (0..127).
   * Uncalibrated keys are strictly excluded and returned in `uncalibratedKeys`.
   */
  public mapKeyColorsToLeds(keyColors: Record<string, string>): {
    ledHexMap: Record<number, string>;
    uncalibratedKeys: string[];
  } {
    const ledHexMap: Record<number, string> = {};
    const uncalibratedKeys: string[] = [];

    for (const [keyId, hex] of Object.entries(keyColors)) {
      const idx = this.getLedIndex(keyId);
      if (idx === null) {
        uncalibratedKeys.push(keyId);
      } else {
        ledHexMap[idx] = hex;
      }
    }

    return { ledHexMap, uncalibratedKeys };
  }
}
