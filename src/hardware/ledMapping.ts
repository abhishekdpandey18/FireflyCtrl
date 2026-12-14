/**
 * LED index mapping manager for Cosmic Byte Firefly CB-GK-37.
 * Maintains a strict separation between:
 * - Physical key identifier (e.g. 'ESC', 'W', 'SPACE')
 * - Visual keyboard position (in keyboard/layout.ts)
 * - Hardware LED index (0..127)
 * Never silently guesses uncalibrated LED indices.
 */

export interface LedMappingData {
  version: number;
  calibrated: Record<string, number>;
}

export class LedMappingManager {
  private calibratedMap: Record<string, number> = {};
  private onSave?: (data: LedMappingData) => Promise<void> | void;

  constructor(initial?: Record<string, number>, onSave?: (data: LedMappingData) => Promise<void> | void) {
    if (initial) {
      this.calibratedMap = { ...initial };
    }
    this.onSave = onSave;
  }

  public loadFromData(data: LedMappingData | Record<string, number> | null | undefined): void {
    if (!data) return;
    const source =
      typeof data === 'object' && 'calibrated' in data && typeof data.calibrated === 'object'
        ? (data.calibrated as Record<string, number>)
        : (data as Record<string, number>);

    const next: Record<string, number> = {};
    for (const [k, v] of Object.entries(source)) {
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

  public setLedIndex(keyId: string, ledIndex: number): void {
    const idx = Math.trunc(ledIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= 128) {
      throw new Error(`LED index must be 0..127, got ${ledIndex}`);
    }
    this.calibratedMap[keyId] = idx;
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
    this.persist();
  }

  public getAll(): Record<string, number> {
    return { ...this.calibratedMap };
  }

  public calibratedCount(): number {
    return Object.keys(this.calibratedMap).length;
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
