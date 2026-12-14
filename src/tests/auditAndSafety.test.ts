import { describe, expect, it } from 'vitest';
import { FireflyController } from '../hardware/controller';
import { FlashWearLimitError, FlashWriteManager } from '../hardware/writeManager';
import { SimulatedFireflyDevice } from '../hardware/simulatedDevice';
import type { FireflyTransport } from '../hardware/simulatedDevice';
import { hexToHsv, hsvToHex, hsvToRgb, isValidHex, rgbToHsv } from '../utils/colorTools';
import { DEFAULT_PREFERENCES, STORAGE_SCHEMA_VERSION, migrateProfile, sanitizePreferences } from '../storage/db';
import { MODES } from '../hardware/protocol';

function createMockPhysicalTransport(): FireflyTransport {
  let connected = true;
  return {
    isSimulated: false,
    isConnected: () => connected,
    connect: async () => {
      connected = true;
    },
    reconnect: async () => connected,
    disconnect: async () => {
      connected = false;
    },
    getUsbInfo: () => ({
      vendorId: 0x04d9,
      productId: 0xa1cd,
      productName: 'Mock Physical GK-37',
      controlInterface: 2,
      statusInterface: 1,
      simulated: false,
    }),
    sendFeatureReport: async () => {},
    receiveFeatureReport: async () => new Uint8Array([0x80, 0x01, 0x04, 0, 0, 0, 0, 0]),
    sendOutputReport: async () => {},
    readStatusReport: async () => null,
  };
}

describe('v2.4.0 Master Audit — Color, Storage & FlashGuard Safety', () => {
  it('converts RGB <-> HSV accurately and validates HEX strings', () => {
    expect(rgbToHsv(255, 0, 0)).toEqual([0, 100, 100]);
    expect(rgbToHsv(0, 255, 0)).toEqual([120, 100, 100]);
    expect(rgbToHsv(0, 0, 255)).toEqual([240, 100, 100]);
    expect(rgbToHsv(0, 229, 255)[0]).toBeGreaterThanOrEqual(185);
    expect(hsvToRgb(180, 100, 100)).toEqual([0, 255, 255]);
    expect(hsvToHex(300, 100, 100)).toBe('#FF00FF');
    expect(hexToHsv('#FFFFFF')).toEqual([0, 0, 100]);
    expect(isValidHex('#00E5FF')).toBe(true);
    expect(isValidHex('#GG0000')).toBe(false);
    expect(isValidHex('00E5FF')).toBe(false);
  });

  it('strictly enforces FlashGuard cooldown and hourly cap on physical transport while keeping Simulator wear-free', async () => {
    const wm = new FlashWriteManager({ minIntervalSec: 2.0, maxWritesPerHour: 60 });
    const physCtrl = new FireflyController({
      transport: createMockPhysicalTransport(),
      writeManager: wm,
    });

    // First physical write succeeds and increments flash write counter
    const r1 = await physCtrl.setEffect({ mode: MODES.wave, brightness: 56, speed: 4 });
    expect(r1.written).toBe(true);
    expect(wm.getWritesLastHour()).toBe(1);

    // Identical state is deduplicated (0 extra writes)
    const r2 = await physCtrl.setEffect({ mode: MODES.wave, brightness: 56, speed: 4 });
    expect(r2.written).toBe(false);
    expect(wm.getWritesLastHour()).toBe(1);

    // Different state within 2.0s cooldown is strictly blocked on physical transport
    await expect(
      physCtrl.setEffect({ mode: MODES.breathe, brightness: 56, speed: 4 })
    ).rejects.toThrow(FlashWearLimitError);

    // Simulator mode allows immediate preview/apply with 0 physical flash wear
    const sim = new SimulatedFireflyDevice();
    await sim.connect();
    const simCtrl = new FireflyController({ transport: sim, writeManager: wm });
    const rSim = await simCtrl.setEffect({ mode: MODES.neon, brightness: 60, speed: 5 });
    expect(rSim.written).toBe(true);
    expect(wm.getWritesLastHour()).toBe(1); // unchanged!
  });

  it('sanitizes malformed or legacy preferences without wiping valid user data', () => {
    const legacyRaw = {
      accentHex: 'not-a-hex',
      surfaceTheme: 'invalid_theme',
      defaultNav: 'static',
      uiDensity: 'compact',
      defaultBrightness: 999,
      flashGuardBypass: true, // legacy field must be stripped
      recentColors: ['#00e5ff', 'bad', '#ff007f'],
    };

    const clean = sanitizePreferences(legacyRaw);
    expect(clean.schemaVersion).toBe(STORAGE_SCHEMA_VERSION);
    expect(clean.accentHex).toBe(DEFAULT_PREFERENCES.accentHex);
    expect(clean.surfaceTheme).toBe('obsidian');
    expect(clean.defaultNav).toBe('static');
    expect(clean.uiDensity).toBe('compact');
    expect(clean.defaultBrightness).toBe(63);
    expect(clean.recentColors).toEqual(['#00E5FF', '#FF007F']);
    expect('flashGuardBypass' in clean).toBe(false);
  });

  it('sanitizes malformed profile color fields gracefully on migration', () => {
    const migrated = migrateProfile({
      name: 'Corrupted Test',
      brightness: -10,
      speed: 99,
      customHex: 'invalid',
      palette: ['#112233', 'bad', '#445566', '#778899', '#AABBCC', '#DDEEFF', '#000000'],
      perKey: { KeyA: '#00ff00', KeyB: 'not-hex' },
    });

    expect(migrated.brightness).toBe(0);
    expect(migrated.speed).toBe(7);
    expect(migrated.customHex).toBe('#00E5FF');
    expect(migrated.palette[0]).toBe('#112233');
    expect(migrated.palette[1]).toMatch(/^#[0-9A-F]{6}$/);
    expect(migrated.perKey).toEqual({ KeyA: '#00FF00' });
  });
});
