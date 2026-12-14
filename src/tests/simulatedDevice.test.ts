import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FireflyController } from '../hardware/controller';
import { MODES } from '../hardware/protocol';
import { FireflyTransport, SimulatedFireflyDevice } from '../hardware/simulatedDevice';
import { FlashWriteManager } from '../hardware/writeManager';

class MockPhysicalTransport extends SimulatedFireflyDevice implements FireflyTransport {
  public override readonly isSimulated = false as unknown as true;
}

describe('SimulatedFireflyDevice & Controller HID Lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('connects, probes FW 0x0401, applies effect, uploads per-key, disconnects, and reconnects without touching physical FlashGuard', async () => {
    const sim = new SimulatedFireflyDevice();
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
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

    // Simulated device never consumes physical flash quota
    expect(wm.getWritesLastHour()).toBe(0);

    await ctrl.disconnect();
    expect(ctrl.isConnected()).toBe(false);

    const reStatus = await ctrl.reconnect();
    expect(reStatus?.connected).toBe(true);
  });

  it('handles USB transfer errors safely without corrupting FlashWriteManager count', async () => {
    const phys = new MockPhysicalTransport();
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 240 });
    const ctrl = new FireflyController({ transport: phys, writeManager: wm });
    await ctrl.connect();

    phys.failNextWrite = true;
    await expect(
      ctrl.setEffect({ mode: MODES.static, brightness: 40, speed: 1, colorSlot: 6 })
    ).rejects.toThrow(/Simulated USB transfer error/);

    expect(wm.getWritesLastHour()).toBe(0);
    expect(wm.lastStateHash).toBeNull();
  });

  it('batches, deduplicates, coalesces, and enforces safeguards on physical transport', async () => {
    const phys = new MockPhysicalTransport();
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
    const ctrl = new FireflyController({ transport: phys, writeManager: wm });

    await ctrl.connect();
    // Probe is read-only: 0 flash writes
    expect(wm.getWritesLastHour()).toBe(0);

    // First effect batches 0x30 + 0x08 into 1 flash write
    const first = await ctrl.setEffect({
      mode: MODES.wave,
      brightness: 60,
      speed: 5,
      colorSlot: 7,
    });
    expect(first.written).toBe(true);
    expect(wm.getWritesLastHour()).toBe(1);

    // Identical state is skipped with zero USB traffic
    const pktCountBeforeDup = phys.sentPackets.length;
    const dup = await ctrl.setEffect({
      mode: MODES.wave,
      brightness: 60,
      speed: 5,
      colorSlot: 7,
    });
    expect(dup.written).toBe(false);
    expect(dup.skippedReason).toBe('unchanged');
    expect(phys.sentPackets.length).toBe(pktCountBeforeDup);

    // Rapid updates during cooldown coalesce into the final state
    vi.advanceTimersByTime(300);
    const midPromise = ctrl.setEffect({ mode: MODES.neon, brightness: 50, speed: 4, colorSlot: 7 });
    vi.advanceTimersByTime(300);
    const finalPromise = ctrl.setEffect({ mode: MODES.ripple, brightness: 45, speed: 6, colorSlot: 7 });

    const midRes = await midPromise;
    expect(midRes.coalesced).toBe(true);

    await vi.advanceTimersByTimeAsync(1200);
    const finalRes = await finalPromise;
    expect(finalRes.written).toBe(true);
    expect(phys.lastMode).toBe(MODES.ripple);
    expect(wm.getWritesLastHour()).toBe(2);

    // Per-key calibration pulses also respect FlashGuard (never bypass safeguards)
    await vi.advanceTimersByTimeAsync(1600);
    const pulse = await ctrl.uploadPerKey({ 10: [0, 229, 255] }, 63);
    expect(pulse.written).toBe(true);
    expect(wm.getWritesLastHour()).toBe(3);
  });
});
