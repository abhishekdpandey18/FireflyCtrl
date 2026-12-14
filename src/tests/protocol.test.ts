import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PID,
  DEFAULT_VID,
  MODES,
  buildColorTablePacket,
  buildFeatureCmd,
  applyLedGammaRgb8,
  buildModeCmd,
  resolveModeDirection,
  buildPerKeyPages,
  decodeHelloReply,
  decodeStatusReport,
  hexToRgb8,
  rgb8ToHex,
  rgb8ToRgb6,
} from '../hardware/protocol';

describe('Holtek 04D9:A1CD Protocol (Exact Python Parity)', () => {
  it('preserves verified USB VID and PID', () => {
    expect(DEFAULT_VID).toBe(0x04d9);
    expect(DEFAULT_PID).toBe(0xa1cd);
  });

  it('converts 8-bit RGB to 6-bit Holtek RGB accurately', () => {
    expect(rgb8ToRgb6(0, 0, 0)).toEqual([0, 0, 0]);
    expect(rgb8ToRgb6(255, 255, 255)).toEqual([63, 63, 63]);
    expect(rgb8ToRgb6(128, 64, 255)).toEqual([32, 16, 63]);
    expect(hexToRgb8('#00E5FF')).toEqual([0, 229, 255]);
    expect(rgb8ToHex(0, 229, 255)).toBe('#00E5FF');
  });

  it('builds 8-byte feature commands matching Python build_feature_cmd', () => {
    expect(Array.from(buildFeatureCmd(0x80))).toEqual([0x80, 0x00, 0x00, 0x00, 0x00, 0x55, 0xaa, 0x00]);
    expect(Array.from(buildFeatureCmd(0x30))).toEqual([0x30, 0x00, 0x00, 0x00, 0x00, 0x55, 0xaa, 0x00]);
    expect(Array.from(buildFeatureCmd(0x12, 0, 0, 2))).toEqual([
      0x12, 0x00, 0x00, 0x02, 0x00, 0x55, 0xaa, 0x00,
    ]);
  });

  it('builds 0x08 mode command and forces swirl direction to 0', () => {
    const wave = buildModeCmd(MODES.wave, 63, 5, 1, 7);
    expect(Array.from(wave)).toEqual([0x08, 0x06, 63, 5, 1, 7, 0xc4, 0x3b]);

    const swirl = buildModeCmd(MODES.swirl, 50, 7, 1, 7);
    expect(Array.from(swirl)).toEqual([0x08, 0x0b, 50, 7, 0, 7, 0xc4, 0x3b]);
  });

  it('builds 64-byte 7-slot color table packet', () => {
    const pkt = buildColorTablePacket([10, 20, 30]);
    expect(pkt.length).toBe(64);
    expect(Array.from(pkt.slice(0, 3))).toEqual([63, 0, 0]); // slot 0 red
    expect(Array.from(pkt.slice(18, 21))).toEqual([10, 20, 30]); // slot 6 custom
    expect(pkt[21]).toBe(0);
  });

  it('builds 4x128-byte per-key pages with 0x10 flag for lit LEDs', () => {
    const pages = buildPerKeyPages({
      5: [255, 0, 128],
      10: [0, 0, 0],
    });
    expect(pages.length).toBe(4);
    pages.forEach((p) => expect(p.length).toBe(128));
    expect(pages[0][5]).toBe(0x10);
    expect(pages[1][5]).toBe(63);
    expect(pages[2][5]).toBe(0);
    expect(pages[3][5]).toBe(32);
    expect(pages[0][10]).toBe(0x00);
  });

  it('decodes 0x80 Hello reply (8-byte and 9-byte) and 12-byte status report', () => {
    const raw8 = new Uint8Array([0x80, 0x04, 0x01, 0x04, 0x53, 0x08, 0x11, 0x01]);
    const raw9 = new Uint8Array([0x00, 0x80, 0x04, 0x01, 0x04, 0x53, 0x08, 0x11, 0x01]);
    expect(decodeHelloReply(raw8)).toBe('0x0401');
    expect(decodeHelloReply(raw9)).toBe('0x0401');

    const status = decodeStatusReport(
      new Uint8Array([0x04, 0x00, 0x00, 0x08, 0x06, 0x30, 0x04, 0x01, 0x07, 0xc4, 0x3b, 0xff]),
      {
        connected: true,
        firmwareVersion: '0x0401',
        mode: null,
        brightness: null,
        speed: null,
        direction: null,
        colorSlot: null,
        rawHello: null,
        rawStatus: null,
        usbInfo: null,
      }
    );
    expect(status.mode).toBe(0x06);
    expect(status.brightness).toBe(0x30);
    expect(status.speed).toBe(4);
    expect(status.direction).toBe(1);
    expect(status.colorSlot).toBe(7);
  });
});

describe('v2.2.0 Hardware Direction & LED Gamma Calibration', () => {
  it('forces DD=0 on non-directional MCU modes and preserves DD=1 on directional modes', () => {
    expect(resolveModeDirection(MODES.wave, 1)).toBe(1);
    expect(resolveModeDirection(MODES.wave_diagonal, 1)).toBe(1);
    expect(resolveModeDirection(MODES.laser, 1)).toBe(1);
    expect(resolveModeDirection(MODES.raindrop, 1)).toBe(1);
    expect(resolveModeDirection(MODES.little_stars, 1)).toBe(0);
    expect(resolveModeDirection(MODES.reactive, 1)).toBe(0);
    expect(resolveModeDirection(MODES.breathe, 1)).toBe(0);
    expect(resolveModeDirection(MODES.swirl, 1)).toBe(0);
  });

  it('applies perceptual SMD LED gamma & green-die trim while preserving pure primaries', () => {
    const raw: [number, number, number] = [168, 85, 247]; // Purple
    const std = applyLedGammaRgb8(raw, 'standard');
    const vivid = applyLedGammaRgb8(raw, 'vivid');
    expect(applyLedGammaRgb8(raw, 'off')).toEqual(raw);
    expect(std[1]).toBeLessThan(raw[1]); // Green reduced so purple stays saturated on SMD LEDs
    expect(vivid[1]).toBeLessThanOrEqual(std[1]);
    expect(std[2]).toBeGreaterThan(std[0]);
  });
});
