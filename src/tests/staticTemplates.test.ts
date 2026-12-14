import { describe, expect, it } from 'vitest';
import {
  STATIC_CATEGORIES,
  STATIC_TEMPLATES,
  getDominantColorFamily,
} from '../effects/staticTemplates';
import { GK37_KEYS } from '../keyboard/layout';
import { LedMappingManager, STANDARD_HOLTEK_TKL_TEMPLATE } from '../hardware/ledMapping';
import { SimulatedFireflyDevice } from '../hardware/simulatedDevice';
import { FireflyController } from '../hardware/controller';
import { FlashWriteManager } from '../hardware/writeManager';
import { hexToRgb8, RGBTuple } from '../hardware/protocol';

describe('Static Studio Template Engine (v2.3.0)', () => {
  it('contains all 50 unique static templates across all 5 categories', () => {
    expect(STATIC_TEMPLATES.length).toBe(50);
    const ids = new Set(STATIC_TEMPLATES.map((t) => t.id));
    const names = new Set(STATIC_TEMPLATES.map((t) => t.name));
    expect(ids.size).toBe(50);
    expect(names.size).toBe(50);

    for (const cat of STATIC_CATEGORIES) {
      const count = STATIC_TEMPLATES.filter((t) => t.category === cat).length;
      expect(count).toBeGreaterThanOrEqual(8);
    }
  });

  it('assigns valid #RRGGBB colors to all 87 GK-37 keys for every template', () => {
    const validHex = /^#[0-9A-F]{6}$/;
    for (const tpl of STATIC_TEMPLATES) {
      const map = tpl.build(tpl.palette, tpl.defaultDirection);
      expect(Object.keys(map).length).toBe(GK37_KEYS.length);
      for (const key of GK37_KEYS) {
        expect(map[key.keyId]).toMatch(validHex);
      }
    }
  });

  it('dynamically updates keys when replacing primary/secondary/accent palette slots', () => {
    const wasd = STATIC_TEMPLATES.find((t) => t.id === 'adv_wasd_highlight')!;
    const orig = wasd.build(wasd.palette);
    const custom = wasd.build(['#FF00FF', '#112233', '#00FF00']);
    expect(orig.W).toBe('#00E5FF');
    expect(custom.W).toBe('#FF00FF');
    expect(custom.ESC).toBe('#00FF00');
  });

  it('changes spatial key output when gradient direction changes', () => {
    const grad = STATIC_TEMPLATES.find((t) => t.id === 'grad_cyan_purple')!;
    const horiz = grad.build(grad.palette, 'horizontal');
    const vert = grad.build(grad.palette, 'vertical');
    // Top-right key (PAUSE) vs bottom-left key (LCTRL) differ between horizontal and vertical gradients
    expect(horiz.PAUSE).not.toBe(vert.PAUSE);
  });

  it('maps cleanly through LedMappingManager and applies to SimulatedFireflyDevice with FlashGuard', async () => {
    const mapper = new LedMappingManager(STANDARD_HOLTEK_TKL_TEMPLATE);
    const tpl = STATIC_TEMPLATES.find((t) => t.id === 'gam_cyberpunk')!;
    const perKeyHex = tpl.build(tpl.palette);

    const { resolved, skippedKeys } = mapper.resolveHardwareMap(perKeyHex);
    expect(skippedKeys.length).toBe(0);
    expect(Object.keys(resolved).length).toBe(87);

    const rgbMap: Record<number, RGBTuple> = {};
    for (const [idx, hx] of Object.entries(resolved)) {
      rgbMap[Number(idx)] = hexToRgb8(hx);
    }

    const sim = new SimulatedFireflyDevice();
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 60 });
    const ctrl = new FireflyController({ transport: sim, writeManager: wm });
    await ctrl.connect();

    const first = await ctrl.uploadPerKey(rgbMap, 63, false, false, 'standard');
    expect(first.written).toBe(true);
  });

  it('classifies dominant color families accurately for gallery filtering', () => {
    expect(getDominantColorFamily('#FFFFFF')).toBe('White');
    expect(getDominantColorFamily('#1E293B')).toBe('Dark');
    expect(getDominantColorFamily('#00E5FF')).toBe('Cyan');
    expect(getDominantColorFamily('#A855F7')).toBe('Purple');
    expect(getDominantColorFamily('#EF4444')).toBe('Red');
  });
});
