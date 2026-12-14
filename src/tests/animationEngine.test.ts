import { describe, expect, it } from 'vitest';
import { createProjectFromPreset, sampleAnimationAtTime } from '../effects/animationEngine';
import { applyEasing, generatePerKeyDesign, PER_KEY_DESIGNS } from '../effects/generators';

describe('Animation Engine & Per-Key Generators', () => {
  it('generates all 36 per-key designs with 87 keys each', () => {
    expect(PER_KEY_DESIGNS.length).toBe(36);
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
