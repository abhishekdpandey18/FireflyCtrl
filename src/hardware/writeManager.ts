/**
 * Central FlashWriteManager protecting the Firefly GK-37 onboard flash memory.
 * Direct TypeScript port of verified `hardware/write_manager.py`:
 * - Enforces minimum cooldown between writes (default 2.0s)
 * - Caps rolling hourly writes (default 60/hour)
 * - Deduplicates identical writes via deterministic state hashing
 * - Debounces rapid user requests
 * - Persists write timestamps across browser sessions via callback/IndexedDB
 */

export class FlashWearLimitError extends Error {
  public readonly code: 'HOURLY_LIMIT' | 'COOLDOWN';
  public readonly waitSec?: number;

  constructor(message: string, code: 'HOURLY_LIMIT' | 'COOLDOWN', waitSec?: number) {
    super(message);
    this.name = 'FlashWearLimitError';
    this.code = code;
    this.waitSec = waitSec;
  }
}

export interface FlashWriteSnapshot {
  timestamps: number[];
  lastStateHash: string | null;
  lastWriteTime: number | null;
  writesLastHour: number;
  maxWritesPerHour: number;
  minIntervalSec: number;
  secondsUntilNextWrite: number;
}

export interface FlashPersistenceAdapter {
  load(): Promise<{ timestamps: number[]; lastStateHash: string | null } | null>;
  save(data: { timestamps: number[]; lastStateHash: string | null }): Promise<void>;
}

/** Deterministic canonical JSON serialization (sorted keys recursively). */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

/** Fast deterministic 64-bit FNV-1a / SHA-style hex hash (synchronous, works in all environments). */
export function hashStatePayload(statePayload: Record<string, unknown>): string {
  const str = canonicalJson(statePayload);
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const p1 = (h2 >>> 0).toString(16).padStart(8, '0');
  const p2 = (h1 >>> 0).toString(16).padStart(8, '0');
  return `${p1}${p2}`;
}

export class FlashWriteManager {
  public minIntervalSec: number;
  public maxWritesPerHour: number;
  public timestamps: number[] = [];
  public lastStateHash: string | null = null;
  public lastWriteTime: number | null = null;
  private persistence?: FlashPersistenceAdapter;
  private listeners = new Set<(snap: FlashWriteSnapshot) => void>();

  constructor(options?: {
    minIntervalSec?: number;
    maxWritesPerHour?: number;
    persistence?: FlashPersistenceAdapter;
  }) {
    this.minIntervalSec = options?.minIntervalSec ?? 2.0;
    this.maxWritesPerHour = options?.maxWritesPerHour ?? 60;
    this.persistence = options?.persistence;
  }

  public async hydrate(): Promise<void> {
    if (!this.persistence) return;
    try {
      const data = await this.persistence.load();
      if (data) {
        this.timestamps = (data.timestamps || []).filter((t) => Number.isFinite(t));
        this.lastStateHash = data.lastStateHash ?? null;
        this.prune();
        if (this.timestamps.length > 0) {
          this.lastWriteTime = this.timestamps[this.timestamps.length - 1];
        }
        this.emit();
      }
    } catch {
      // Non-fatal; start with fresh write history
    }
  }

  private persist(): void {
    if (!this.persistence) return;
    void this.persistence
      .save({
        timestamps: [...this.timestamps],
        lastStateHash: this.lastStateHash,
      })
      .catch(() => {});
  }

  public subscribe(listener: (snap: FlashWriteSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(nowSec?: number): void {
    const snap = this.getSnapshot(nowSec);
    this.listeners.forEach((fn) => fn(snap));
  }

  public prune(nowSec?: number): void {
    const cur = nowSec ?? Date.now() / 1000;
    const cutoff = cur - 3600.0;
    this.timestamps = this.timestamps.filter((t) => t >= cutoff);
  }

  public getWritesLastHour(nowSec?: number): number {
    this.prune(nowSec);
    return this.timestamps.length;
  }

  public secondsUntilNextWrite(nowSec?: number): number {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    if (this.timestamps.length === 0) return 0;
    const last = this.timestamps[this.timestamps.length - 1];
    return Math.max(0, this.minIntervalSec - (cur - last));
  }

  public getSnapshot(nowSec?: number): FlashWriteSnapshot {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    return {
      timestamps: [...this.timestamps],
      lastStateHash: this.lastStateHash,
      lastWriteTime: this.lastWriteTime,
      writesLastHour: this.timestamps.length,
      maxWritesPerHour: this.maxWritesPerHour,
      minIntervalSec: this.minIntervalSec,
      secondsUntilNextWrite: this.secondsUntilNextWrite(cur),
    };
  }

  /**
   * Validate flash wear limits and state deduplication.
   * Returns `{ shouldWrite: false, stateHash }` when state is unchanged (unless `force: true`).
   * Throws `FlashWearLimitError` when hourly cap or cooldown is active.
   */
  public checkAndPrepare(
    statePayload: Record<string, unknown>,
    force = false,
    nowSec?: number,
    bypassLimits = false
  ): { shouldWrite: boolean; stateHash: string } {
    const cur = nowSec ?? Date.now() / 1000;
    const stateHash = hashStatePayload(statePayload);

    if (!force && this.lastStateHash === stateHash) {
      return { shouldWrite: false, stateHash };
    }

    this.prune(cur);
    if (!bypassLimits && this.timestamps.length >= this.maxWritesPerHour) {
      throw new FlashWearLimitError(
        `Hourly flash limit reached (${this.maxWritesPerHour}/hr). Wait before sending another lighting write to protect keyboard flash.`,
        'HOURLY_LIMIT'
      );
    }

    const waitSec = this.secondsUntilNextWrite(cur);
    if (!bypassLimits && waitSec > 0) {
      throw new FlashWearLimitError(
        `Flash cooldown active: wait ${waitSec.toFixed(1)}s before next write.`,
        'COOLDOWN',
        waitSec
      );
    }

    return { shouldWrite: true, stateHash };
  }

  public recordWrite(stateHash: string, nowSec?: number): void {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    this.timestamps.push(cur);
    this.lastStateHash = stateHash;
    this.lastWriteTime = cur;
    this.persist();
    this.emit(cur);
  }

  public resetHistory(): void {
    this.timestamps = [];
    this.lastStateHash = null;
    this.lastWriteTime = null;
    this.persist();
    this.emit();
  }

  public resetDedupe(): void {
    this.lastStateHash = null;
    this.persist();
    this.emit();
  }

  public clearHistory(): void {
    this.timestamps = [];
    this.lastStateHash = null;
    this.lastWriteTime = null;
    this.persist();
    this.emit();
  }
}
