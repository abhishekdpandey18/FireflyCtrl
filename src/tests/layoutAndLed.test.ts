import { describe, expect, it } from 'vitest';
import { BOARD_HEIGHT_U, BOARD_WIDTH_U, GK37_KEYS, GK37_KEY_MAP } from '../keyboard/layout';
import { LedMappingManager } from '../hardware/ledMapping';

describe('GK-37 Physical Layout & LED Mapping Separation', () => {
  it('defines all 87 ANSI TKL keys with accurate special key widths', () => {
    expect(GK37_KEYS.length).toBe(87);
    expect(BOARD_WIDTH_U).toBe(18.25);
    expect(BOARD_HEIGHT_U).toBe(6.25);

    expect(GK37_KEY_MAP['SPACE'].w).toBe(6.25);
    expect(GK37_KEY_MAP['BKSP'].w).toBe(2.0);
    expect(GK37_KEY_MAP['TAB'].w).toBe(1.5);
    expect(GK37_KEY_MAP['CAPS'].w).toBe(1.75);
    expect(GK37_KEY_MAP['ENTER'].w).toBe(2.25);
    expect(GK37_KEY_MAP['LSHIFT'].w).toBe(2.25);
    expect(GK37_KEY_MAP['RSHIFT'].w).toBe(2.75);
  });

  it('never guesses uncalibrated LED indices and validates bounds 0..127', () => {
    const mgr = new LedMappingManager();
    expect(mgr.isCalibrated('ESC')).toBe(false);
    expect(mgr.getLedIndex('ESC')).toBeNull();

    mgr.setLedIndex('ESC', 0);
    mgr.setLedIndex('W', 25);
    expect(mgr.getLedIndex('W')).toBe(25);
    expect(() => mgr.setLedIndex('A', 200)).toThrow();

    const mapped = mgr.mapKeyColorsToLeds({
      ESC: '#FF0000',
      W: '#00FF00',
      SPACE: '#0000FF',
    });
    expect(mapped.ledHexMap).toEqual({ 0: '#FF0000', 25: '#00FF00' });
    expect(mapped.uncalibratedKeys).toEqual(['SPACE']);
  });
});
