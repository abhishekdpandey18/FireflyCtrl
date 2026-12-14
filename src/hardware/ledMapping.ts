/**
 * LED index mapping & smart auto-calibration manager for Cosmic Byte Firefly CB-GK-37.
 * Maintains a strict separation between:
 * - Physical key identifier (e.g. 'ESC', 'W', 'SPACE')
 * - Visual keyboard position (in keyboard/layout.ts)
 * - Hardware LED index (0..127)
 * - Verification status ('verified' vs 'predicted/template')
 * Never silently guesses uncalibrated LED indices without explicit user action.
 */

import { GK37_KEYS } from '../keyboard/layout';

export interface LedMappingData {
  version: number;
  calibrated: Record<string, number>;
  verifiedKeys?: string[];
  blankIndices?: number[];
  source?: 'manual' | 'guided_sweep' | 'smart_predict' | 'template_unverified' | 'imported';
}

export interface CalibrationStats {
  totalKeys: number;
  mappedCount: number;
  verifiedCount: number;
  predictedCount: number;
  unmappedCount: number;
  blankCount: number;
  collisionCount: number;
  percentComplete: number;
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
  private verifiedSet: Set<string> = new Set();
  private blankSet: Set<number> = new Set();
  public source: LedMappingData['source'] = 'manual';
  private onSave?: (data: LedMappingData) => Promise<void> | void;

  constructor(
    initial?: Record<string, number>,
    onSave?: (data: LedMappingData) => Promise<void> | void
  ) {
    if (initial) {
      this.calibratedMap = { ...initial };
      Object.keys(initial).forEach((k) => this.verifiedSet.add(k));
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

    this.verifiedSet = new Set();
    if (isWrapped && Array.isArray((data as LedMappingData).verifiedKeys)) {
      for (const k of (data as LedMappingData).verifiedKeys!) {
        if (Object.prototype.hasOwnProperty.call(next, k)) {
          this.verifiedSet.add(k);
        }
      }
    } else if (this.source !== 'template_unverified') {
      Object.keys(next).forEach((k) => this.verifiedSet.add(k));
    }

    this.blankSet = new Set();
    if (isWrapped && Array.isArray((data as LedMappingData).blankIndices)) {
      for (const b of (data as LedMappingData).blankIndices!) {
        const idx = Number(b);
        if (Number.isInteger(idx) && idx >= 0 && idx < 128) {
          this.blankSet.add(idx);
        }
      }
    }
  }

  public toData(): LedMappingData {
    return {
      version: 1,
      calibrated: { ...this.calibratedMap },
      verifiedKeys: Array.from(this.verifiedSet),
      blankIndices: Array.from(this.blankSet).sort((a, b) => a - b),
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

  public isVerified(keyId: string): boolean {
    return this.isCalibrated(keyId) && this.verifiedSet.has(keyId);
  }

  public getVerifiedKeys(): string[] {
    return Array.from(this.verifiedSet);
  }

  public getBlankIndices(): number[] {
    return Array.from(this.blankSet).sort((a, b) => a - b);
  }

  public markBlankIndex(ledIndex: number, isBlank = true): void {
    const idx = Math.trunc(ledIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) return;
    if (isBlank) this.blankSet.add(idx);
    else this.blankSet.delete(idx);
    this.persist();
  }

  public getLedIndex(keyId: string): number | null {
    return this.isCalibrated(keyId) ? this.calibratedMap[keyId] : null;
  }

  public findKeyByLedIndex(ledIndex: number): string | null {
    for (const [k, v] of Object.entries(this.calibratedMap)) {
      if (v === ledIndex) return k;
    }
    return null;
  }

  public setLedIndex(
    keyId: string,
    ledIndex: number,
    source?: LedMappingData['source'],
    verified = true
  ): void {
    const idx = Math.trunc(ledIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) {
      throw new Error(`LED index must be 0..127, got ${ledIndex}`);
    }
    this.calibratedMap[keyId] = idx;
    this.blankSet.delete(idx);
    if (verified) this.verifiedSet.add(keyId);
    else this.verifiedSet.delete(keyId);
    if (source) this.source = source;
    this.persist();
  }

  public markKeyVerified(keyId: string): void {
    if (this.isCalibrated(keyId)) {
      this.verifiedSet.add(keyId);
      this.persist();
    }
  }

  /**
   * Smart Row-Stride Auto-Calibrate:
   * Given at least 1 calibrated anchor key in a row (ideally 2 to infer exact stride),
   * predicts the LED indices of all remaining uncalibrated keys in that row as unverified predictions.
   * Returns the number of newly predicted keys.
   */
  public predictRowKeys(rowIndex: number): number {
    const rowKeys = GK37_KEYS.filter((k) => k.row === rowIndex).sort((a, b) => a.x - b.x);
    const anchors: Array<{ pos: number; led: number }> = [];
    rowKeys.forEach((k, pos) => {
      if (this.isCalibrated(k.keyId)) {
        anchors.push({ pos, led: this.calibratedMap[k.keyId] });
      }
    });
    if (anchors.length === 0) return 0;

    // Infer stride from closest adjacent anchors or default to +1
    let stride = 1;
    if (anchors.length >= 2) {
      const a0 = anchors[0];
      const a1 = anchors[anchors.length - 1];
      const dPos = a1.pos - a0.pos;
      const dLed = a1.led - a0.led;
      if (dPos > 0 && dLed !== 0) {
        const candidate = Math.round(dLed / dPos);
        if (candidate >= 1 && candidate <= 3) {
          stride = candidate;
        }
      }
    }

    const usedIndices = new Set(Object.values(this.calibratedMap));
    let predicted = 0;

    for (let pos = 0; pos < rowKeys.length; pos++) {
      const key = rowKeys[pos];
      if (this.isCalibrated(key.keyId)) continue;

      // Find nearest anchor in this row
      let nearest = anchors[0];
      let bestDist = Math.abs(pos - nearest.pos);
      for (const a of anchors) {
        const d = Math.abs(pos - a.pos);
        if (d < bestDist) {
          bestDist = d;
          nearest = a;
        }
      }

      const candidateLed = nearest.led + (pos - nearest.pos) * stride;
      if (
        candidateLed >= 0 &&
        candidateLed < 128 &&
        !this.blankSet.has(candidateLed) &&
        !usedIndices.has(candidateLed)
      ) {
        this.calibratedMap[key.keyId] = candidateLed;
        this.verifiedSet.delete(key.keyId); // explicitly marked unverified until pulsed
        usedIndices.add(candidateLed);
        predicted++;
      }
    }

    if (predicted > 0) {
      this.source = 'smart_predict';
      this.persist();
    }
    return predicted;
  }

  /** Run smart row-stride prediction across all 6 rows that have at least 1 anchor key. */
  public predictAllUncalibratedRows(): number {
    let total = 0;
    for (let r = 0; r <= 5; r++) {
      total += this.predictRowKeys(r);
    }
    return total;
  }

  /** Resolve duplicate LED index collisions by keeping the first verified key (or first key) and unmapping duplicates. */
  public resolveCollisions(): number {
    const collisions = this.findCollisions();
    let cleared = 0;
    for (const col of collisions) {
      // Keep the first verified key if present, otherwise keep the first key
      const sorted = [...col.keys].sort((a, b) => {
        const va = this.verifiedSet.has(a) ? 0 : 1;
        const vb = this.verifiedSet.has(b) ? 0 : 1;
        return va - vb;
      });
      for (let i = 1; i < sorted.length; i++) {
        delete this.calibratedMap[sorted[i]];
        this.verifiedSet.delete(sorted[i]);
        cleared++;
      }
    }
    if (cleared > 0) this.persist();
    return cleared;
  }

  /** Clear only unverified / predicted keys while keeping manually verified keys intact. */
  public clearUnverified(): number {
    let removed = 0;
    for (const keyId of Object.keys(this.calibratedMap)) {
      if (!this.verifiedSet.has(keyId)) {
        delete this.calibratedMap[keyId];
        removed++;
      }
    }
    if (removed > 0) this.persist();
    return removed;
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
    this.verifiedSet.clear(); // template starts unverified until user pulses/confirms
    this.source = 'template_unverified';
    this.persist();
  }

  public clearKey(keyId: string): void {
    if (this.isCalibrated(keyId)) {
      delete this.calibratedMap[keyId];
      this.verifiedSet.delete(keyId);
      this.persist();
    }
  }

  public resetAll(): void {
    this.calibratedMap = {};
    this.verifiedSet.clear();
    this.blankSet.clear();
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

  public findCollisions(): Array<{ ledIndex: number; keys: string[] }> {
    const byIdx = new Map<number, string[]>();
    for (const [k, idx] of Object.entries(this.calibratedMap)) {
      const list = byIdx.get(idx) ?? [];
      list.push(k);
      byIdx.set(idx, list);
    }
    const collisions: Array<{ ledIndex: number; keys: string[] }> = [];
    for (const [ledIndex, keys] of byIdx.entries()) {
      if (keys.length > 1) {
        collisions.push({ ledIndex, keys });
      }
    }
    return collisions.sort((a, b) => a.ledIndex - b.ledIndex);
  }

  public getStats(): CalibrationStats {
    const totalKeys = GK37_KEYS.length;
    const mappedCount = Object.keys(this.calibratedMap).length;
    const verifiedCount = Array.from(this.verifiedSet).filter((k) => this.isCalibrated(k)).length;
    const predictedCount = Math.max(0, mappedCount - verifiedCount);
    const unmappedCount = Math.max(0, totalKeys - mappedCount);
    return {
      totalKeys,
      mappedCount,
      verifiedCount,
      predictedCount,
      unmappedCount,
      blankCount: this.blankSet.size,
      collisionCount: this.findCollisions().length,
      percentComplete: Math.round((mappedCount / totalKeys) * 100),
    };
  }

  /**
   * Convert a visual keyId -> RGB map into a hardware ledIndex -> RGB map.
   * Uncalibrated keys are strictly skipped (never silently guessed).
   */
  public mapKeyColorsToLeds(perKeyHex: Record<string, string>): {
    ledHexMap: Record<number, string>;
    uncalibratedKeys: string[];
  } {
    const { resolved, skippedKeys } = this.resolveHardwareMap(perKeyHex);
    return { ledHexMap: resolved, uncalibratedKeys: skippedKeys };
  }

  public resolveHardwareMap<T>(keyMap: Record<string, T>): {
    resolved: Record<number, T>;
    skippedKeys: string[];
  } {
    const resolved: Record<number, T> = {};
    const skippedKeys: string[] = [];
    for (const [keyId, val] of Object.entries(keyMap)) {
      const idx = this.getLedIndex(keyId);
      if (idx === null) {
        skippedKeys.push(keyId);
      } else {
        resolved[idx] = val;
      }
    }
    return { resolved, skippedKeys };
  }
}
