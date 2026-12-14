import { describe, expect, it } from 'vitest';
import { FlashWearLimitError, FlashWriteManager } from '../hardware/writeManager';

describe('FlashWriteManager Safety Guards', () => {
  it('deduplicates identical state writes unless force=true', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 2.0, maxWritesPerHour: 60 });
    const payload = { mode: 6, brightness: 48 };

    const first = wm.checkAndPrepare(payload, false, 1000);
    expect(first.shouldWrite).toBe(true);
    wm.recordWrite(first.stateHash, 1000);

    const dup = wm.checkAndPrepare(payload, false, 1005);
    expect(dup.shouldWrite).toBe(false);

    const forced = wm.checkAndPrepare(payload, true, 1005);
    expect(forced.shouldWrite).toBe(true);
  });

  it('enforces 2.0s cooldown between distinct writes', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 2.0, maxWritesPerHour: 60 });
    const first = wm.checkAndPrepare({ mode: 0 }, false, 1000);
    wm.recordWrite(first.stateHash, 1000);

    expect(() => wm.checkAndPrepare({ mode: 1 }, false, 1001.0)).toThrow(FlashWearLimitError);
    expect(wm.checkAndPrepare({ mode: 1 }, false, 1002.1).shouldWrite).toBe(true);
  });

  it('enforces rolling 60 writes/hour cap and prunes expired timestamps', () => {
    const wm = new FlashWriteManager({ minIntervalSec: 0, maxWritesPerHour: 3 });
    for (let i = 0; i < 3; i++) {
      const prep = wm.checkAndPrepare({ step: i }, false, 1000 + i * 10);
      wm.recordWrite(prep.stateHash, 1000 + i * 10);
    }

    expect(() => wm.checkAndPrepare({ step: 99 }, false, 1050)).toThrow(FlashWearLimitError);
    // After 1 hour, old timestamps expire
    expect(wm.checkAndPrepare({ step: 99 }, false, 4700).shouldWrite).toBe(true);
  });
});
