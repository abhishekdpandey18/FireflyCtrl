/**
 * FlashGuard: Intelligent Hardware Communication Manager for Firefly CB-GK-37.
 *
 * Responsibilities:
 * - Classifies operations (`read_probe`, `volatile_hid`, `persistent_flash`) and only treats
 *   commands as volatile when independently verified in `VERIFIED_VOLATILE_COMMANDS`.
 * - Deduplicates identical 6-bit hardware states via deterministic canonical hashing.
 * - Coalesces rapid user Apply requests into a single final configuration commit.
 * - Enforces minimum cooldown between persistent flash writes and a rolling hourly
 *   protection cap without any bypass switch.
 * - Serializes low-level HID report sequences to prevent interleaved USB packets.
 * - Persists write timestamps and last known device summary in IndexedDB.
 */

import {
  DeviceStatus,
  HardwareOperationKind,
  isVerifiedVolatileCommand,
} from './protocol';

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

export type FlashGuardPhase = 'idle' | 'queued' | 'writing' | 'rate_limited';

export interface DeviceStatusSummary {
  mode: number | null;
  brightness: number | null;
  speed: number | null;
  direction: number | null;
  colorSlot: number | null;
}

export interface FlashWriteSnapshot {
  timestamps: number[];
  lastStateHash: string | null;
  lastWriteTime: number | null;
  lastDeviceSummary: DeviceStatusSummary | null;
  writesLastHour: number;
  maxWritesPerHour: number;
  minIntervalSec: number;
  secondsUntilNextWrite: number;
  phase: FlashGuardPhase;
  hasPendingUpdate: boolean;
  dedupedCount: number;
  coalescedCount: number;
  totalCommits: number;
  lastSkipReason: 'unchanged' | 'coalesced' | 'cancelled' | null;
}

export interface FlashPersistenceData {
  timestamps: number[];
  lastStateHash: string | null;
  lastDeviceSummary?: DeviceStatusSummary | null;
}

export interface FlashPersistenceAdapter {
  load(): Promise<FlashPersistenceData | null>;
  save(data: FlashPersistenceData): Promise<void>;
}

export interface ScheduledWriteResult {
  written: boolean;
  coalesced: boolean;
  skippedReason?: 'unchanged' | 'coalesced' | 'cancelled';
  stateHash: string;
}

export interface ScheduleWriteOptions {
  statePayload: Record<string, unknown>;
  execute: () => Promise<void>;
  force?: boolean;
  operationKind?: HardwareOperationKind;
  commandIds?: number[];
  deviceSummary?: DeviceStatusSummary;
}

interface PendingCommit {
  stateHash: string;
  force: boolean;
  execute: () => Promise<void>;
  deviceSummary?: DeviceStatusSummary;
  resolve: (res: ScheduledWriteResult) => void;
  reject: (err: unknown) => void;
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

export function resolveEffectiveOperationKind(
  requested: HardwareOperationKind = 'persistent_flash',
  commandIds?: number[]
): HardwareOperationKind {
  if (requested === 'read_probe') return 'read_probe';
  if (requested === 'volatile_hid') {
    const allVerified =
      Array.isArray(commandIds) &&
      commandIds.length > 0 &&
      commandIds.every((id) => isVerifiedVolatileCommand(id));
    return allVerified ? 'volatile_hid' : 'persistent_flash';
  }
  return 'persistent_flash';
}

export class FlashWriteManager {
  public minIntervalSec: number;
  public maxWritesPerHour: number;
  public timestamps: number[] = [];
  public lastStateHash: string | null = null;
  public lastWriteTime: number | null = null;
  public lastDeviceSummary: DeviceStatusSummary | null = null;
  public phase: FlashGuardPhase = 'idle';
  public dedupedCount = 0;
  public coalescedCount = 0;
  public totalCommits = 0;
  public lastSkipReason: 'unchanged' | 'coalesced' | 'cancelled' | null = null;

  private persistence?: FlashPersistenceAdapter;
  private listeners = new Set<(snap: FlashWriteSnapshot) => void>();
  private inFlight = false;
  private pendingCommit: PendingCommit | null = null;
  private queueTimer: ReturnType<typeof setTimeout> | null = null;
  private transportLock: Promise<void> = Promise.resolve();

  constructor(options?: {
    minIntervalSec?: number;
    maxWritesPerHour?: number;
    persistence?: FlashPersistenceAdapter;
  }) {
    this.minIntervalSec = options?.minIntervalSec ?? 1.5;
    this.maxWritesPerHour = options?.maxWritesPerHour ?? 240;
    this.persistence = options?.persistence;
  }

  public async hydrate(): Promise<void> {
    if (!this.persistence) return;
    try {
      const data = await this.persistence.load();
      if (data) {
        this.timestamps = (data.timestamps || []).filter((t) => Number.isFinite(t));
        this.lastStateHash = data.lastStateHash ?? null;
        this.lastDeviceSummary = data.lastDeviceSummary ?? null;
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
        lastDeviceSummary: this.lastDeviceSummary,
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

  public secondsUntilHourlySlot(nowSec?: number): number {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    if (this.timestamps.length < this.maxWritesPerHour) return 0;
    return Math.max(1, Math.ceil(this.timestamps[0] + 3600.0 - cur));
  }

  public getSnapshot(nowSec?: number): FlashWriteSnapshot {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    const derivedPhase: FlashGuardPhase =
      this.phase === 'rate_limited' && this.timestamps.length < this.maxWritesPerHour
        ? 'idle'
        : this.phase;

    return {
      timestamps: [...this.timestamps],
      lastStateHash: this.lastStateHash,
      lastWriteTime: this.lastWriteTime,
      lastDeviceSummary: this.lastDeviceSummary ? { ...this.lastDeviceSummary } : null,
      writesLastHour: this.timestamps.length,
      maxWritesPerHour: this.maxWritesPerHour,
      minIntervalSec: this.minIntervalSec,
      secondsUntilNextWrite: this.secondsUntilNextWrite(cur),
      phase: derivedPhase,
      hasPendingUpdate: Boolean(this.pendingCommit),
      dedupedCount: this.dedupedCount,
      coalescedCount: this.coalescedCount,
      totalCommits: this.totalCommits,
      lastSkipReason: this.lastSkipReason,
    };
  }

  private withTransportLock<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.transportLock.then(fn, fn);
    this.transportLock = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  /** Run a read-only probe serialized against active packet sequences without consuming write quota. */
  public runSerializedRead<T>(fn: () => Promise<T>): Promise<T> {
    return this.withTransportLock(fn);
  }

  /**
   * Reconcile cached hardware state against a live status input report from the keyboard.
   * If the physical keyboard diverged externally (e.g. Fn keys), or if a fresh connection
   * produced no status report (`confirmOnMissing`), clear cached hash while keeping rolling
   * write timestamps intact.
   */
  public reconcileDeviceStatus(status: DeviceStatus, clearIfUnconfirmed = false): boolean {
    if (status.mode === null) {
      if (clearIfUnconfirmed && this.lastStateHash !== null) {
        this.lastStateHash = null;
        this.lastDeviceSummary = null;
        this.persist();
        this.emit();
        return true;
      }
      return false;
    }
    if (!this.lastDeviceSummary) {
      return false;
    }
    const prev = this.lastDeviceSummary;
    const diverged =
      (prev.mode !== null && status.mode !== prev.mode) ||
      (prev.brightness !== null && status.brightness !== null && status.brightness !== prev.brightness) ||
      (prev.speed !== null && status.speed !== null && status.speed !== prev.speed) ||
      (prev.direction !== null && status.direction !== null && status.direction !== prev.direction) ||
      (prev.colorSlot !== null && status.colorSlot !== null && status.colorSlot !== prev.colorSlot);

    if (diverged) {
      this.lastStateHash = null;
      this.lastDeviceSummary = null;
      this.persist();
      this.emit();
      return true;
    }
    return false;
  }

  /**
   * Validate flash wear limits and state deduplication synchronously.
   * Returns `{ shouldWrite: false, stateHash }` when state is unchanged (unless `force: true`).
   * Throws `FlashWearLimitError` when hourly cap or cooldown is active.
   */
  public checkAndPrepare(
    statePayload: Record<string, unknown>,
    force = false,
    nowSec?: number,
    operationKind: HardwareOperationKind = 'persistent_flash',
    commandIds?: number[]
  ): { shouldWrite: boolean; stateHash: string } {
    const cur = nowSec ?? Date.now() / 1000;
    const stateHash = hashStatePayload(statePayload);
    const effectiveKind = resolveEffectiveOperationKind(operationKind, commandIds);

    if (effectiveKind === 'read_probe' || effectiveKind === 'volatile_hid') {
      return { shouldWrite: true, stateHash };
    }

    if (!force && this.lastStateHash === stateHash) {
      return { shouldWrite: false, stateHash };
    }

    this.prune(cur);
    if (this.timestamps.length >= this.maxWritesPerHour) {
      const waitSlotSec = this.secondsUntilHourlySlot(cur);
      const waitMin = Math.max(1, Math.ceil(waitSlotSec / 60));
      throw new FlashWearLimitError(
        `Hourly flash protection active (${this.maxWritesPerHour}/hr). Next write slot opens in ~${waitMin}m.`,
        'HOURLY_LIMIT',
        waitSlotSec
      );
    }

    const waitSec = this.secondsUntilNextWrite(cur);
    if (waitSec > 0) {
      throw new FlashWearLimitError(
        `Flash cooldown active: wait ${waitSec.toFixed(1)}s before next write.`,
        'COOLDOWN',
        waitSec
      );
    }

    return { shouldWrite: true, stateHash };
  }

  public recordWrite(
    stateHash: string,
    nowSec?: number,
    deviceSummary?: DeviceStatusSummary
  ): void {
    const cur = nowSec ?? Date.now() / 1000;
    this.prune(cur);
    this.timestamps.push(cur);
    this.lastStateHash = stateHash;
    if (deviceSummary) {
      this.lastDeviceSummary = { ...deviceSummary };
    }
    this.lastWriteTime = cur;
    this.totalCommits += 1;
    this.persist();
    this.emit(cur);
  }

  /**
   * Intelligent write scheduler:
   * - Skips unchanged states immediately (0 USB traffic).
   * - Coalesces rapid requests during cooldown or active transmission so only the
   *   final configuration is written to hardware.
   * - Never bypasses rolling write limits on persistent flash operations.
   */
  public async scheduleWrite(options: ScheduleWriteOptions): Promise<ScheduledWriteResult> {
    const effectiveKind = resolveEffectiveOperationKind(
      options.operationKind ?? 'persistent_flash',
      options.commandIds
    );
    const stateHash = hashStatePayload(options.statePayload);

    if (effectiveKind === 'read_probe' || effectiveKind === 'volatile_hid') {
      await this.withTransportLock(options.execute);
      return { written: true, coalesced: false, stateHash };
    }

    const force = Boolean(options.force);

    // If desired state already matches hardware, cancel any stale queued update and skip.
    if (!force && this.lastStateHash === stateHash) {
      if (this.pendingCommit) {
        this.clearQueueTimer();
        const stale = this.pendingCommit;
        this.pendingCommit = null;
        this.coalescedCount += 1;
        stale.resolve({
          written: false,
          coalesced: true,
          skippedReason: 'coalesced',
          stateHash: stale.stateHash,
        });
      }
      this.dedupedCount += 1;
      this.lastSkipReason = 'unchanged';
      if (!this.inFlight) this.phase = 'idle';
      this.emit();
      return { written: false, coalesced: false, skippedReason: 'unchanged', stateHash };
    }

    // If an identical update is already queued for execution, avoid resetting the timer.
    if (!force && this.pendingCommit && this.pendingCommit.stateHash === stateHash) {
      this.dedupedCount += 1;
      this.lastSkipReason = 'unchanged';
      this.emit();
      return { written: false, coalesced: false, skippedReason: 'unchanged', stateHash };
    }

    const cur = Date.now() / 1000;
    this.prune(cur);
    if (this.timestamps.length >= this.maxWritesPerHour) {
      const waitSlotSec = this.secondsUntilHourlySlot(cur);
      const waitMin = Math.max(1, Math.ceil(waitSlotSec / 60));
      this.phase = 'rate_limited';
      this.emit(cur);
      throw new FlashWearLimitError(
        `FlashGuard hourly limit reached (${this.maxWritesPerHour}/hr). Next slot opens in ~${waitMin}m.`,
        'HOURLY_LIMIT',
        waitSlotSec
      );
    }

    const waitSec = this.secondsUntilNextWrite(cur);
    if (!this.inFlight && waitSec <= 0) {
      return this.executeCommit({
        stateHash,
        force,
        execute: options.execute,
        deviceSummary: options.deviceSummary,
      });
    }

    // Cooldown active or transfer in flight: queue & coalesce latest target.
    return new Promise<ScheduledWriteResult>((resolve, reject) => {
      if (this.pendingCommit) {
        this.coalescedCount += 1;
        this.lastSkipReason = 'coalesced';
        const prev = this.pendingCommit;
        prev.resolve({
          written: false,
          coalesced: true,
          skippedReason: 'coalesced',
          stateHash: prev.stateHash,
        });
      }

      this.pendingCommit = {
        stateHash,
        force,
        execute: options.execute,
        deviceSummary: options.deviceSummary,
        resolve,
        reject,
      };

      this.phase = this.inFlight ? 'writing' : 'queued';
      this.emit(cur);

      if (!this.inFlight) {
        this.ensureQueueTimer(waitSec);
      }
    });
  }

  private clearQueueTimer(): void {
    if (this.queueTimer) {
      clearTimeout(this.queueTimer);
      this.queueTimer = null;
    }
  }

  private ensureQueueTimer(waitSec: number): void {
    if (this.queueTimer) return;
    const delayMs = Math.max(10, Math.ceil(waitSec * 1000));
    this.queueTimer = setTimeout(() => {
      this.queueTimer = null;
      void this.flushPending();
    }, delayMs);
  }

  private async flushPending(): Promise<void> {
    if (this.inFlight || !this.pendingCommit) return;

    const next = this.pendingCommit;
    this.pendingCommit = null;

    if (!next.force && this.lastStateHash === next.stateHash) {
      this.dedupedCount += 1;
      this.lastSkipReason = 'unchanged';
      this.phase = 'idle';
      this.emit();
      next.resolve({
        written: false,
        coalesced: false,
        skippedReason: 'unchanged',
        stateHash: next.stateHash,
      });
      return;
    }

    const cur = Date.now() / 1000;
    this.prune(cur);
    if (this.timestamps.length >= this.maxWritesPerHour) {
      const waitSlotSec = this.secondsUntilHourlySlot(cur);
      const waitMin = Math.max(1, Math.ceil(waitSlotSec / 60));
      this.phase = 'rate_limited';
      this.emit(cur);
      next.reject(
        new FlashWearLimitError(
          `FlashGuard hourly limit reached (${this.maxWritesPerHour}/hr). Next slot opens in ~${waitMin}m.`,
          'HOURLY_LIMIT',
          waitSlotSec
        )
      );
      return;
    }

    const waitSec = this.secondsUntilNextWrite(cur);
    if (waitSec > 0) {
      this.pendingCommit = next;
      this.phase = 'queued';
      this.emit(cur);
      this.ensureQueueTimer(waitSec);
      return;
    }

    try {
      const res = await this.executeCommit({
        stateHash: next.stateHash,
        force: next.force,
        execute: next.execute,
        deviceSummary: next.deviceSummary,
      });
      next.resolve(res);
    } catch (err) {
      next.reject(err);
    }
  }

  private async executeCommit(commit: {
    stateHash: string;
    force: boolean;
    execute: () => Promise<void>;
    deviceSummary?: DeviceStatusSummary;
  }): Promise<ScheduledWriteResult> {
    this.inFlight = true;
    this.phase = 'writing';
    this.emit();

    try {
      await this.withTransportLock(commit.execute);
      this.lastSkipReason = null;
      this.recordWrite(commit.stateHash, undefined, commit.deviceSummary);
      return {
        written: true,
        coalesced: false,
        stateHash: commit.stateHash,
      };
    } finally {
      this.inFlight = false;
      if (this.pendingCommit) {
        const waitSec = this.secondsUntilNextWrite();
        this.phase = 'queued';
        this.emit();
        this.ensureQueueTimer(waitSec);
      } else {
        this.phase = 'idle';
        this.emit();
      }
    }
  }

  /** Cancel any queued pending update (for example, on device disconnect). */
  public cancelPending(): void {
    this.clearQueueTimer();
    if (this.pendingCommit) {
      const pending = this.pendingCommit;
      this.pendingCommit = null;
      this.lastSkipReason = 'cancelled';
      pending.resolve({
        written: false,
        coalesced: false,
        skippedReason: 'cancelled',
        stateHash: pending.stateHash,
      });
    }
    if (!this.inFlight) {
      this.phase = 'idle';
    }
    this.emit();
  }

  /** Clear cached hardware state hash only (never clears rolling write timestamps or cooldown). */
  public resetDedupe(): void {
    this.lastStateHash = null;
    this.lastDeviceSummary = null;
    this.persist();
    this.emit();
  }
}

export interface FlashGuardStatusView {
  badge: string;
  footerLabel: string;
  summary: string;
  tone: 'neutral' | 'accent' | 'emerald' | 'amber' | 'rose';
}

/** Derive concise, non-intrusive hardware communication status for UI telemetry. */
export function getFlashGuardStatusView(params: {
  connectionState: 'disconnected' | 'connecting' | 'connected' | 'error';
  isSimulated: boolean;
  hasUnappliedChanges: boolean;
  flashStats: FlashWriteSnapshot;
}): FlashGuardStatusView {
  const { connectionState, isSimulated, hasUnappliedChanges, flashStats } = params;

  if (connectionState !== 'connected') {
    return {
      badge: 'Local',
      footerLabel: 'FlashGuard: Local Mode',
      summary: 'Edits & previews run locally • 0 USB writes',
      tone: 'neutral',
    };
  }

  if (isSimulated) {
    return {
      badge: 'Simulator',
      footerLabel: 'FlashGuard: Simulator',
      summary: hasUnappliedChanges ? 'Dry-run mode • Staged edits' : 'Dry-run mode • Synced',
      tone: 'amber',
    };
  }

  if (flashStats.phase === 'writing') {
    return {
      badge: 'Syncing',
      footerLabel: 'FlashGuard: Syncing...',
      summary: 'Sending batched configuration to GK-37',
      tone: 'accent',
    };
  }

  if (flashStats.phase === 'queued') {
    return {
      badge: `Queued ${flashStats.secondsUntilNextWrite.toFixed(1)}s`,
      footerLabel: `FlashGuard: Queued (${flashStats.secondsUntilNextWrite.toFixed(1)}s)`,
      summary: `Coalesced • Sending final state in ${flashStats.secondsUntilNextWrite.toFixed(1)}s`,
      tone: 'amber',
    };
  }

  if (flashStats.phase === 'rate_limited') {
    const waitMin = Math.max(
      1,
      Math.ceil(
        (flashStats.timestamps.length > 0
          ? flashStats.timestamps[0] + 3600 - Date.now() / 1000
          : 60) / 60
      )
    );
    return {
      badge: 'Paused',
      footerLabel: `FlashGuard: Paused (~${waitMin}m)`,
      summary: `Protection active • Next slot in ~${waitMin}m`,
      tone: 'rose',
    };
  }

  if (!hasUnappliedChanges) {
    const saved = flashStats.dedupedCount + flashStats.coalescedCount;
    return {
      badge: 'Synced',
      footerLabel: 'FlashGuard: Synced',
      summary: saved > 0 ? `Hardware matches • ${saved} skipped` : 'Hardware matches • Batch & dedupe on',
      tone: 'emerald',
    };
  }

  return {
    badge: 'Ready',
    footerLabel: 'FlashGuard: Ready',
    summary: 'Staged locally • Click Apply to commit',
    tone: 'emerald',
  };
}
