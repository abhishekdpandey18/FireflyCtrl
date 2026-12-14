import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  ensureVibrantPalette,
  extractTopPalette,
  findMirroredKeyId,
  flipPerKeyMap,
  floodFillSameColor,
  generateHarmonyPalette,
  invertPerKeyColors,
  scalePerKeyBrightness,
  shiftPerKeyMap,
} from '../utils/colorTools';
import {
  LedMappingManager,
  STANDARD_HOLTEK_TKL_TEMPLATE,
} from '../hardware/ledMapping';
import { fireflyDb } from '../storage/db';

describe('Color Tools & Matrix Transforms', () => {
  it('generates 7-color harmonious palettes for all 5 harmony types', () => {
    const kinds = [
      'complementary',
      'analogous',
      'triadic',
      'split_complementary',
      'monochromatic',
    ] as const;

    for (const kind of kinds) {
      const palette = generateHarmonyPalette('#00E5FF', kind);
      expect(palette).toHaveLength(7);
      for (const hex of palette) {
        expect(hex).toMatch(/^#[0-9A-F]{6}$/);
      }
    }
  });

  it('extracts 7 dominant vibrant non-dark colors and restores monochrome palettes', () => {
    const palette = extractTopPalette({
      W: '#FF007F',
      A: '#FF007F',
      S: '#00E5FF',
      D: '#000000',
      Q: '#050B18',
      E: '#0A0E2A',
    });
    expect(palette).toHaveLength(7);
    expect(palette[0]).toBe('#FF007F');
    expect(palette[1]).toBe('#00E5FF');
    expect(palette).not.toContain('#050B18');
    expect(palette).not.toContain('#0A0E2A');

    const restored = ensureVibrantPalette(Array(7).fill('#FFFFFF'));
    expect(new Set(restored).size).toBeGreaterThanOrEqual(3);
    expect(restored[6]).toBe('#FFFFFF');
  });

  it('mirrors keys symmetrically across the GK-37 layout and flips horizontally/vertically', () => {
    expect(findMirroredKeyId('ESC')).toBe('PAUSE');
    const flippedH = flipPerKeyMap({ ESC: '#FF0000' }, 'horizontal');
    expect(flippedH.PAUSE).toBe('#FF0000');

    const flippedV = flipPerKeyMap({ ESC: '#00FF00' }, 'vertical');
    expect(flippedV.LCTRL).toBe('#00FF00');
  });

  it('shifts, inverts, scales brightness, and flood-fills per-key maps', () => {
    const shifted = shiftPerKeyMap({ Q: '#00E5FF' }, 1, 0);
    expect(shifted.W).toBe('#00E5FF');

    const inverted = invertPerKeyColors({ W: '#FF0000' });
    expect(inverted.W).toBe('#00FFFF');

    const dimmed = scalePerKeyBrightness({ W: '#FFFFFF' }, 0.5);
    expect(dimmed.W).toBe('#808080');

    const filled = floodFillSameColor({ W: '#FF0000', A: '#FF0000', S: '#00FF00' }, 'W', '#0000FF');
    expect(filled.W).toBe('#0000FF');
    expect(filled.A).toBe('#0000FF');
    expect(filled.S).toBe('#00FF00');
  });
});

describe('Guided LED Calibration & Collision Detection', () => {
  it('detects duplicate LED index collisions accurately', () => {
    const mgr = new LedMappingManager();
    mgr.setLedIndex('W', 44, 'guided_sweep');
    mgr.setLedIndex('A', 44, 'guided_sweep');
    mgr.setLedIndex('S', 65, 'guided_sweep');

    const collisions = mgr.findCollisions();
    expect(collisions).toHaveLength(1);
    expect(collisions[0].ledIndex).toBe(44);
    expect(collisions[0].keys).toEqual(['W', 'A']);
  });

  it('applies explicit opt-in Holtek TKL template with all 87 keys mapped and zero collisions', () => {
    const mgr = new LedMappingManager();
    expect(mgr.calibratedCount()).toBe(0);

    mgr.applyTemplate(STANDARD_HOLTEK_TKL_TEMPLATE);
    expect(mgr.source).toBe('template_unverified');
    expect(mgr.calibratedCount()).toBe(87);
    expect(mgr.findCollisions()).toHaveLength(0);
    expect(mgr.getUncalibratedKeys()).toHaveLength(0);
  });
});

describe('Full Workspace Backup & Restore (IndexedDB)', () => {
  it('exports and restores full workspace state cleanly', async () => {
    const backup = await fireflyDb.exportFullBackup();
    expect(backup.schema).toBe('fireflyctrl-web-backup');
    expect(backup.version).toBe(1);
    expect(Array.isArray(backup.profiles)).toBe(true);
    expect(backup.preferences.uiDensity).toBeDefined();

    backup.preferences.uiDensity = 'compact';
    backup.preferences.highContrastLegends = true;
    await fireflyDb.importFullBackup(backup);

    const restoredPrefs = await fireflyDb.getPreferences();
    expect(restoredPrefs.uiDensity).toBe('compact');
    expect(restoredPrefs.highContrastLegends).toBe(true);
  });
});

import {
  fillUnpaintedKeys,
  generateSmartRandomPalette,
  getContrastTextColor,
  rgb8To6BitPreview,
  sanitizeHex,
} from '../utils/colorTools';

describe('Smart Row-Stride Auto-Calibration & Reliability Utilities', () => {
  it('auto-predicts remaining keys in a row from 2 anchor keys and marks them unverified', () => {
    const mgr = new LedMappingManager();
    mgr.setLedIndex('Q', 43, 'guided_sweep', true);
    mgr.setLedIndex('W', 44, 'guided_sweep', true);
    const predicted = mgr.predictRowKeys(2); // QWERTY row
    expect(predicted).toBeGreaterThanOrEqual(10);
    expect(mgr.getLedIndex('E')).toBe(45);
    expect(mgr.isVerified('Q')).toBe(true);
    expect(mgr.isVerified('E')).toBe(false);

    mgr.markKeyVerified('E');
    expect(mgr.isVerified('E')).toBe(true);

    const cleared = mgr.clearUnverified();
    expect(cleared).toBeGreaterThanOrEqual(9);
    expect(mgr.getLedIndex('E')).toBe(45);
    expect(mgr.getLedIndex('R')).toBeNull();
  });

  it('auto-resolves duplicate LED index collisions while preserving verified keys', () => {
    const mgr = new LedMappingManager();
    mgr.setLedIndex('W', 44, 'guided_sweep', true);
    mgr.setLedIndex('E', 44, 'manual', false);
    expect(mgr.findCollisions()).toHaveLength(1);
    const resolved = mgr.resolveCollisions();
    expect(resolved).toBe(1);
    expect(mgr.findCollisions()).toHaveLength(0);
    expect(mgr.getLedIndex('W')).toBe(44);
    expect(mgr.getLedIndex('E')).toBeNull();
  });

  it('sanitizes hex strings, computes contrast & 6-bit HW RGB, fills unpainted keys, and generates smart palettes', () => {
    expect(sanitizeHex(' #0ff ')).toBe('#00FFFF');
    expect(sanitizeHex('invalid', '#123456')).toBe('#123456');
    expect(getContrastTextColor('#FFFFFF')).toBe('#07090F');
    expect(getContrastTextColor('#0A0E1A')).toBe('#FFFFFF');
    expect(rgb8To6BitPreview('#FF8000')).toEqual({ r8: 255, g8: 128, b8: 0, r6: 63, g6: 32, b6: 0 });

    const filled = fillUnpaintedKeys({ W: '#FF0000' }, '#00E5FF');
    expect(filled.W).toBe('#FF0000');
    expect(filled.A).toBe('#00E5FF');

    const rnd = generateSmartRandomPalette();
    expect(rnd.palette).toHaveLength(7);
  });
});

import { APP_FULL_TITLE, APP_NAME, APP_VERSION } from '../version';
import { adjustPerKeySaturation, shiftPerKeyHue } from '../utils/colorTools';

describe('FireflyCtrl Web v2.0.0 Versioning & Hue/Saturation Matrix Tools', () => {
  it('maintains consistent v2.0.0 app identity metadata', () => {
    expect(APP_NAME).toBe('FireflyCtrl Web');
    expect(APP_VERSION).toBe('2.1.0');
    expect(APP_FULL_TITLE).toBe('FireflyCtrl Web v2.1.0');
  });

  it('shifts hue and adjusts saturation cleanly on per-key layouts', () => {
    const shifted = shiftPerKeyHue({ W: '#FF0000' }, 120);
    expect(shifted.W).toBe('#00FF00');

    const muted = adjustPerKeySaturation({ W: '#FF0000' }, 0);
    expect(muted.W).toBe('#808080');
  });
});
