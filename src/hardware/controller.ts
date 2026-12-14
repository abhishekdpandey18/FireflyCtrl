/**
 * Unified Hardware Controller for Cosmic Byte Firefly CB-GK-37 (04D9:A1CD).
 * Coordinates WebHID or Simulated transport with FlashGuard (`FlashWriteManager`)
 * and HID packet telemetry.
 */

import {
  DeviceStatus,
  MODES,
  RGBTuple,
  buildColorTablePacket,
  buildFeatureCmd,
  buildModeCmd,
  buildPerKeyPages,
  bytesToHex,
  clamp,
  decodeHelloReply,
  decodeStatusReport,
  normalizeEffectStatePayload,
  normalizePerKeyStatePayload,
  resolveModeDirection,
  rgb8ToRgb6,
} from './protocol';
import { FireflyTransport, HidPacketRecord, SimulatedFireflyDevice } from './simulatedDevice';
import { WebHidFireflyTransport } from './webHidTransport';
import { FlashWriteManager, ScheduledWriteResult } from './writeManager';

export interface SetEffectOptions {
  mode: number;
  brightness?: number;
  speed?: number;
  direction?: number;
  colorSlot?: number;
  customRgb8?: RGBTuple | null;
  paletteRgb8?: RGBTuple[] | null;
  force?: boolean;
}

export class FireflyController {
  public transport: FireflyTransport;
  public readonly writeManager: FlashWriteManager;
  private readonly simWriteManager: FlashWriteManager;
  public readonly packetLog: HidPacketRecord[] = [];
  private maxLogEntries = 100;

  constructor(options?: {
    transport?: FireflyTransport;
    writeManager?: FlashWriteManager;
    onDisconnect?: () => void;
  }) {
    this.writeManager = options?.writeManager ?? new FlashWriteManager();
    this.simWriteManager = new FlashWriteManager({
      minIntervalSec: 0,
      maxWritesPerHour: Number.MAX_SAFE_INTEGER,
    });
    this.transport =
      options?.transport ??
      new WebHidFireflyTransport(() => {
        this.writeManager.cancelPending();
        options?.onDisconnect?.();
      });
  }

  private getActiveWriteManager(): FlashWriteManager {
    return this.transport.isSimulated ? this.simWriteManager : this.writeManager;
  }

  public useSimulator(simulator?: SimulatedFireflyDevice): SimulatedFireflyDevice {
    this.writeManager.cancelPending();
    const sim = simulator ?? new SimulatedFireflyDevice();
    this.transport = sim;
    this.simWriteManager.resetDedupe();
    return sim;
  }

  public useWebHid(onDisconnect?: () => void): WebHidFireflyTransport {
    this.simWriteManager.cancelPending();
    const webhid = new WebHidFireflyTransport(() => {
      this.writeManager.cancelPending();
      onDisconnect?.();
    });
    this.transport = webhid;
    return webhid;
  }

  public isConnected(): boolean {
    return this.transport.isConnected();
  }

  public isSimulated(): boolean {
    return this.transport.isSimulated;
  }

  private logPacket(entry: HidPacketRecord): void {
    this.packetLog.unshift(entry);
    if (this.packetLog.length > this.maxLogEntries) {
      this.packetLog.length = this.maxLogEntries;
    }
  }

  public clearPacketLog(): void {
    this.packetLog.length = 0;
  }

  public async connect(): Promise<DeviceStatus> {
    await this.transport.connect();
    return this.probe(true);
  }

  public async reconnect(): Promise<DeviceStatus | null> {
    const ok = await this.transport.reconnect();
    if (!ok) return null;
    return this.probe(true);
  }

  public async disconnect(): Promise<void> {
    this.getActiveWriteManager().cancelPending();
    await this.transport.disconnect();
  }

  /** Read-only firmware query (0x80) and status report read. Zero flash writes. */
  public async probe(clearIfUnconfirmed = false): Promise<DeviceStatus> {
    if (!this.transport.isConnected()) {
      throw new Error('Keyboard is not connected.');
    }

    return this.getActiveWriteManager().runSerializedRead(async () => {
      if (!this.transport.isConnected()) {
        throw new Error('Keyboard is not connected.');
      }

      const helloCmd = buildFeatureCmd(0x80);
      await this.transport.sendFeatureReport(helloCmd);
      this.logPacket({
        timestamp: Date.now(),
        direction: 'FEAT_OUT',
        reportId: 0x00,
        hex: bytesToHex(helloCmd),
        length: helloCmd.length,
        note: '0x80 Hello / Firmware Probe',
      });

      const reply = await this.transport.receiveFeatureReport();
      const normalizedReply = reply.length === 9 && reply[0] === 0x00 ? reply.slice(1) : reply;
      this.logPacket({
        timestamp: Date.now(),
        direction: 'FEAT_IN',
        reportId: 0x00,
        hex: bytesToHex(normalizedReply),
        length: normalizedReply.length,
        note: '0x80 Firmware Reply',
      });

      const fw = decodeHelloReply(reply);
      const status: DeviceStatus = {
        connected: true,
        firmwareVersion: fw ? (this.transport.isSimulated ? `${fw} (Simulated)` : fw) : null,
        mode: null,
        brightness: null,
        speed: null,
        direction: null,
        colorSlot: null,
        rawHello: bytesToHex(normalizedReply),
        rawStatus: null,
        usbInfo: this.transport.getUsbInfo(),
      };

      try {
        const rawStatus = await this.transport.readStatusReport(250);
        if (rawStatus) {
          decodeStatusReport(rawStatus, status);
          this.logPacket({
            timestamp: Date.now(),
            direction: 'IN',
            reportId: 0x04,
            hex: bytesToHex(rawStatus),
            length: rawStatus.length,
            note: 'Status Input Report',
          });
        }
      } catch {
        // Optional status read failed safely
      }

      if (!this.transport.isSimulated) {
        this.writeManager.reconcileDeviceStatus(status, clearIfUnconfirmed);
      }

      return status;
    });
  }

  /** Apply a built-in hardware effect with batched 7-slot palette + mode transfer (0x30 + 0x08). */
  public async setEffect(options: SetEffectOptions): Promise<ScheduledWriteResult> {
    if (!this.transport.isConnected()) {
      throw new Error('Keyboard is not connected.');
    }

    const mode = Math.trunc(options.mode) & 0xff;
    const brightness = clamp(Math.trunc(options.brightness ?? 48), 0, 63);
    const speed = clamp(Math.trunc(options.speed ?? 4), 1, 7);
    const direction = resolveModeDirection(mode, options.direction ?? 0);
    const colorSlot = clamp(Math.trunc(options.colorSlot ?? 7), 0, 7);

    const customRgb6: RGBTuple = options.customRgb8
      ? rgb8ToRgb6(...options.customRgb8)
      : [63, 63, 63];
    const paletteRgb6: RGBTuple[] | null =
      options.paletteRgb8 && options.paletteRgb8.length === 7
        ? options.paletteRgb8.map((rgb) => rgb8ToRgb6(...rgb))
        : null;

    const statePayload = normalizeEffectStatePayload({
      mode,
      brightness,
      speed,
      direction,
      colorSlot,
      customRgb8: options.customRgb8,
      paletteRgb8: options.paletteRgb8,
    });

    const mgr = this.getActiveWriteManager();
    return mgr.scheduleWrite({
      statePayload,
      force: options.force ?? false,
      operationKind: 'persistent_flash',
      commandIds: [0x30, 0x08],
      deviceSummary: {
        mode,
        brightness,
        speed,
        direction,
        colorSlot,
      },
      execute: async () => {
        if (!this.transport.isConnected()) {
          throw new Error('Keyboard is not connected.');
        }

        const startCmd = buildFeatureCmd(0x30);
        const colorPkt = buildColorTablePacket(customRgb6, paletteRgb6);
        const modeCmd = buildModeCmd(mode, brightness, speed, direction, colorSlot);

        await this.transport.sendFeatureReport(startCmd);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'FEAT_OUT',
          reportId: 0x00,
          hex: bytesToHex(startCmd),
          length: startCmd.length,
          note: '0x30 Palette Table Begin',
        });

        await this.transport.sendOutputReport(colorPkt);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'OUT',
          reportId: 0x00,
          hex: `${bytesToHex(colorPkt.slice(0, 21))} ...`,
          length: colorPkt.length,
          note: '7-Slot 6-bit RGB Palette (64B)',
        });

        await this.transport.sendFeatureReport(modeCmd);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'FEAT_OUT',
          reportId: 0x00,
          hex: bytesToHex(modeCmd),
          length: modeCmd.length,
          note: `0x08 Set Mode (0x${mode.toString(16).toUpperCase().padStart(2, '0')})`,
        });
      },
    });
  }

  /** Upload batched static per-key colors (command 0x12, 4x128B pages) and activate mode 0x33. */
  public async uploadPerKey(
    ledColorsRgb8: Record<number, RGBTuple>,
    brightness = 63,
    force = false
  ): Promise<ScheduledWriteResult> {
    if (!this.transport.isConnected()) {
      throw new Error('Keyboard is not connected.');
    }

    const clampedBrightness = clamp(Math.trunc(brightness), 0, 63);
    const statePayload = normalizePerKeyStatePayload(ledColorsRgb8, clampedBrightness);

    const mgr = this.getActiveWriteManager();
    return mgr.scheduleWrite({
      statePayload,
      force,
      operationKind: 'persistent_flash',
      commandIds: [0x30, 0x12, 0x08],
      deviceSummary: {
        mode: MODES.per_key,
        brightness: clampedBrightness,
        speed: 4,
        direction: 0,
        colorSlot: 6,
      },
      execute: async () => {
        if (!this.transport.isConnected()) {
          throw new Error('Keyboard is not connected.');
        }

        const startCmd = buildFeatureCmd(0x30);
        const colorPkt = buildColorTablePacket([63, 63, 63]);
        const pages = buildPerKeyPages(ledColorsRgb8);
        const modeCmd = buildModeCmd(MODES.per_key, clampedBrightness, 4, 0, 6);

        await this.transport.sendFeatureReport(startCmd);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'FEAT_OUT',
          reportId: 0x00,
          hex: bytesToHex(startCmd),
          length: startCmd.length,
          note: '0x30 Palette Table Begin',
        });

        await this.transport.sendOutputReport(colorPkt);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'OUT',
          reportId: 0x00,
          hex: `${bytesToHex(colorPkt.slice(0, 21))} ...`,
          length: colorPkt.length,
          note: 'Default Palette Table (64B)',
        });

        for (let pp = 0; pp < pages.length; pp++) {
          const pageCmd = buildFeatureCmd(0x12, 0, 0, pp);
          await this.transport.sendFeatureReport(pageCmd);
          await this.transport.sendOutputReport(pages[pp].slice(0, 64));
          await this.transport.sendOutputReport(pages[pp].slice(64, 128));
          this.logPacket({
            timestamp: Date.now(),
            direction: 'FEAT_OUT',
            reportId: 0x00,
            hex: bytesToHex(pageCmd),
            length: pageCmd.length,
            note: `0x12 Per-Key Page ${pp} (+128B)`,
          });
        }

        await this.transport.sendFeatureReport(modeCmd);
        this.logPacket({
          timestamp: Date.now(),
          direction: 'FEAT_OUT',
          reportId: 0x00,
          hex: bytesToHex(modeCmd),
          length: modeCmd.length,
          note: '0x08 Activate Per-Key Static (0x33)',
        });
      },
    });
  }
}
