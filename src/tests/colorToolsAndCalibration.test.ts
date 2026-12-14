import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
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

  it('extracts 7 dominant non-black colors from a per-key map', () => {
    const palette = extractTopPalette({
      W: '#FF007F',
      A: '#FF007F',
      S: '#00E5FF',
      D: '#000000',
    });
    expect(palette).toHaveLength(7);
    expect(palette[0]).toBe('#FF007F');
    expect(palette[1]).toBe('#00E5FF');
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
