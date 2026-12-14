import { describe, expect, it } from 'vitest';
import { createProjectFromPreset, sampleAnimationAtTime } from '../effects/animationEngine';
import { applyEasing, generatePerKeyDesign, PER_KEY_DESIGNS } from '../effects/generators';

describe('Animation Engine & Per-Key Generators', () => {
  it('generates all 60 per-key designs with 87 keys each', () => {
    expect(PER_KEY_DESIGNS.length).toBe(60);
    for (const name of PER_KEY_DESIGNS) {
      const map = generatePerKeyDesign(name);
      expect(Object.keys(map).length).toBe(87);
    }
  });

  it('samples multi-frame preset smoothly with looping and easing', () => {
    const proj = createProjectFromPreset('Cyberpunk', 6, 200);
    expect(proj.frames.length).toBe(6);

    const s0 = sampleAnimationAtTime(proj, 0);
    expect(s0.frameIndex).toBe(0);
    expect(Object.keys(s0.colors).length).toBe(87);

    const sMid = sampleAnimationAtTime(proj, 500);
    expect(sMid.frameIndex).toBe(2);

    // Looping wraps back after 1200ms
    const sLoop = sampleAnimationAtTime(proj, 1250);
    expect(sLoop.frameIndex).toBe(0);

    expect(applyEasing(0.5, 'ease_in_out')).toBeCloseTo(0.5, 4);
    expect(applyEasing(0.5, 'ease_in')).toBeCloseTo(0.25, 4);
  });
});

import { ANIMATION_PRESET_NAMES, PRESET_TO_FIRMWARE_MODE } from '../effects/generators';

describe('Expanded 22 Animation Presets & Firmware Mode Mapping', () => {
  it('generates frames for all 22 presets and maps each to a verified firmware mode', () => {
    expect(ANIMATION_PRESET_NAMES.length).toBeGreaterThanOrEqual(22);
    for (const name of ANIMATION_PRESET_NAMES) {
      const proj = createProjectFromPreset(name, 4, 200);
      expect(proj.frames).toHaveLength(4);
      expect(Object.keys(proj.frames[0].colors).length).toBe(87);
      expect(PRESET_TO_FIRMWARE_MODE[name]).toBeDefined();
    }
  });
});
