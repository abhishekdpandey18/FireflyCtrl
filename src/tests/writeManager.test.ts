import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FlashWearLimitError,
  FlashWriteManager,
  getFlashGuardStatusView,
  resolveEffectiveOperationKind,
} from '../hardware/writeManager';
import { MODES, isVerifiedVolatileCommand } from '../hardware/protocol';

describe('FlashWriteManager Safety Guards & Coalescing', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('deduplicates identical state writes unless force=true', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
    const payload = { mode: 6, brightness: 48 };

    const first = wm.checkAndPrepare(payload, false, 1000);
    expect(first.shouldWrite).toBe(true);
    wm.recordWrite(first.stateHash, 1000);

    const dup = wm.checkAndPrepare(payload, false, 1005);
    expect(dup.shouldWrite).toBe(false);

    const forced = wm.checkAndPrepare(payload, true, 1005);
    expect(forced.shouldWrite).toBe(true);
  });

  it('enforces cooldown between distinct synchronous writes', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
    const first = wm.checkAndPrepare({ mode: 0 }, false, 1000);
    wm.recordWrite(first.stateHash, 1000);

    expect(() => wm.checkAndPrepare({ mode: 1 }, false, 1001.0)).toThrow(FlashWearLimitError);
    expect(wm.checkAndPrepare({ mode: 1 }, false, 1001.6).shouldWrite).toBe(true);
  });

  it('enforces rolling hourly cap and prunes expired timestamps', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 3 });
    for (let i = 0; i < 3; i++) {
      const prep = wm.checkAndPrepare({ step: i }, false, 1000 + i * 10);
      wm.recordWrite(prep.stateHash, 1000 + i * 10);
    }

    expect(() => wm.checkAndPrepare({ step: 99 }, false, 1050)).toThrow(FlashWearLimitError);
    // After 1 hour, old timestamps expire
    expect(wm.checkAndPrepare({ step: 99 }, false, 4700).shouldWrite).toBe(true);
  });

  it('conservatively classifies unverified lighting opcodes as persistent flash writes', () => {
    expect(isVerifiedVolatileCommand(0x08)).toBe(false);
    expect(isVerifiedVolatileCommand(0x30)).toBe(false);
    expect(isVerifiedVolatileCommand(0x12)).toBe(false);

    expect(resolveEffectiveOperationKind('volatile_hid', [0x08])).toBe('persistent_flash');
    expect(resolveEffectiveOperationKind('volatile_hid', [0x30, 0x12])).toBe('persistent_flash');
    expect(resolveEffectiveOperationKind('read_probe', [0x80])).toBe('read_probe');
  });

  it('coalesces rapid Apply updates during cooldown so only the final state writes', async () => {
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
    const writtenModes: number[] = [];

    const p1 = wm.scheduleWrite({
      statePayload: { mode: 1 },
      execute: async () => {
        writtenModes.push(1);
      },
    });
    expect(await p1).toMatchObject({ written: true, coalesced: false });

    vi.advanceTimersByTime(300);
    const p2 = wm.scheduleWrite({
      statePayload: { mode: 2 },
      execute: async () => {
        writtenModes.push(2);
      },
    });

    vi.advanceTimersByTime(300);
    const p3 = wm.scheduleWrite({
      statePayload: { mode: 3 },
      execute: async () => {
        writtenModes.push(3);
      },
    });

    const r2 = await p2;
    expect(r2.written).toBe(false);
    expect(r2.coalesced).toBe(true);
    expect(r2.skippedReason).toBe('coalesced');
    expect(wm.getSnapshot().phase).toBe('queued');

    await vi.advanceTimersByTimeAsync(1000);
    const r3 = await p3;
    expect(r3.written).toBe(true);
    expect(writtenModes).toEqual([1, 3]);
    expect(wm.getSnapshot().coalescedCount).toBe(1);
    expect(wm.getSnapshot().totalCommits).toBe(2);
  });

  it('cancels queued write if user reverts back to already-synced hardware state', async () => {
    const wm = new FlashWriteManager({ minIntervalSec: 1.5, maxWritesPerHour: 240 });
    const writtenModes: number[] = [];

    await wm.scheduleWrite({
      statePayload: { mode: 6 },
      execute: async () => {
        writtenModes.push(6);
      },
    });

    vi.advanceTimersByTime(200);
    const queuedB = wm.scheduleWrite({
      statePayload: { mode: 1 },
      execute: async () => {
        writtenModes.push(1);
      },
    });

    vi.advanceTimersByTime(200);
    const revertA = await wm.scheduleWrite({
      statePayload: { mode: 6 },
      execute: async () => {
        writtenModes.push(6);
      },
    });

    expect(revertA.written).toBe(false);
    expect(revertA.skippedReason).toBe('unchanged');
    expect((await queuedB).skippedReason).toBe('coalesced');

    await vi.advanceTimersByTimeAsync(2000);
    expect(writtenModes).toEqual([6]);
    expect(wm.getSnapshot().phase).toBe('idle');
  });

  it('invalidates cached state hash on external hardware divergence without resetting write history', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 240 });
    const now = Date.now() / 1000;
    const prep = wm.checkAndPrepare({ mode: MODES.wave }, false, now);
    wm.recordWrite(prep.stateHash, now, {
      mode: MODES.wave,
      brightness: 48,
      speed: 4,
      direction: 0,
      colorSlot: 7,
    });

    const sameStatus = wm.reconcileDeviceStatus({
      connected: true,
      firmwareVersion: '0x0401',
      mode: MODES.wave,
      brightness: 48,
      speed: 4,
      direction: 0,
      colorSlot: 7,
      rawHello: null,
      rawStatus: null,
      usbInfo: null,
    });
    expect(sameStatus).toBe(false);
    expect(wm.lastStateHash).toBe(prep.stateHash);

    const changedStatus = wm.reconcileDeviceStatus({
      connected: true,
      firmwareVersion: '0x0401',
      mode: MODES.breathe,
      brightness: 48,
      speed: 4,
      direction: 0,
      colorSlot: 7,
      rawHello: null,
      rawStatus: null,
      usbInfo: null,
    });
    expect(changedStatus).toBe(true);
    expect(wm.lastStateHash).toBeNull();
    // Safeguard rolling timestamp must NOT be wiped
    expect(wm.getWritesLastHour(now + 5)).toBe(1);

    // On a fresh connect with unconfirmed status (mode=null), clear stale cache while keeping history
    const p2 = wm.checkAndPrepare({ mode: MODES.wave }, false, now + 10);
    wm.recordWrite(p2.stateHash, now + 10);
    expect(
      wm.reconcileDeviceStatus(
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
        },
        true
      )
    ).toBe(true);
    expect(wm.lastStateHash).toBeNull();
    expect(wm.getWritesLastHour(now + 12)).toBe(2);
  });

  it('derives concise communication status without alarming warnings', () => {
    const wm = new FlashWriteManager();
    const snap = wm.getSnapshot();

    expect(
      getFlashGuardStatusView({
        connectionState: 'disconnected',
        isSimulated: false,
        hasUnappliedChanges: true,
        flashStats: snap,
      }).badge
    ).toBe('Local');

    expect(
      getFlashGuardStatusView({
        connectionState: 'connected',
        isSimulated: false,
        hasUnappliedChanges: false,
        flashStats: snap,
      }).badge
    ).toBe('Synced');

    expect(
      getFlashGuardStatusView({
        connectionState: 'connected',
        isSimulated: false,
        hasUnappliedChanges: true,
        flashStats: { ...snap, phase: 'queued', secondsUntilNextWrite: 1.2 },
      }).badge
    ).toBe('Queued 1.2s');
  });
});
