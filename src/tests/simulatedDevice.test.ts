import { describe, expect, it } from 'vitest';
import { FireflyController } from '../hardware/controller';
import { MODES } from '../hardware/protocol';
import { SimulatedFireflyDevice } from '../hardware/simulatedDevice';
import { FlashWriteManager } from '../hardware/writeManager';

describe('SimulatedFireflyDevice & Controller HID Lifecycle', () => {
  it('connects, probes FW 0x0401, applies effect, uploads per-key, disconnects, and reconnects', async () => {
    const sim = new SimulatedFireflyDevice();
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 60 });
    const ctrl = new FireflyController({ transport: sim, writeManager: wm });

    expect(ctrl.isConnected()).toBe(false);
    const status = await ctrl.connect();
    expect(ctrl.isConnected()).toBe(true);
    expect(status.firmwareVersion).toContain('0x0401');
    expect(status.mode).toBe(MODES.wave);

    const res = await ctrl.setEffect({
      mode: MODES.breathe,
      brightness: 56,
      speed: 3,
      direction: 0,
      colorSlot: 6,
      customRgb8: [168, 85, 247],
    });
    expect(res.written).toBe(true);
    expect(sim.lastMode).toBe(MODES.breathe);
    expect(sim.lastBrightness).toBe(56);

    const pk = await ctrl.uploadPerKey({ 12: [255, 0, 255] }, 63);
    expect(pk.written).toBe(true);
    expect(sim.lastMode).toBe(MODES.per_key);
    expect(sim.lastPerKeyPages[0][12]).toBe(0x10);
    expect(sim.lastPerKeyPages[1][12]).toBe(63);

    await ctrl.disconnect();
    expect(ctrl.isConnected()).toBe(false);

    const reStatus = await ctrl.reconnect();
    expect(reStatus?.connected).toBe(true);
  });

  it('handles USB transfer errors safely without corrupting FlashWriteManager count', async () => {
    const sim = new SimulatedFireflyDevice();
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 60 });
    const ctrl = new FireflyController({ transport: sim, writeManager: wm });
    await ctrl.connect();

    sim.failNextWrite = true;
    await expect(
      ctrl.setEffect({ mode: MODES.static, brightness: 40, speed: 1, colorSlot: 6 })
    ).rejects.toThrow(/Simulated USB transfer error/);

    expect(wm.getWritesLastHour()).toBe(0);
  });
});
