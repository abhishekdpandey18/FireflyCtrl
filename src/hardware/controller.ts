/**
 * Unified Hardware Controller for Cosmic Byte Firefly CB-GK-37 (04D9:A1CD).
 * Coordinates WebHID or Simulated transport with FlashWriteManager and packet telemetry.
 */

import {
  DeviceStatus,
  LedGammaMode,
  MODES,
  RGBTuple,
  applyLedGammaRgb8,
  buildColorTablePacket,
  resolveModeDirection,
  buildFeatureCmd,
  buildModeCmd,
  buildPerKeyPages,
  bytesToHex,
  decodeHelloReply,
  decodeStatusReport,
  rgb8ToRgb6,
} from './protocol';
import { FireflyTransport, HidPacketRecord, SimulatedFireflyDevice } from './simulatedDevice';
import { WebHidFireflyTransport } from './webHidTransport';
import { FlashWriteManager } from './writeManager';

export interface SetEffectOptions {
  mode: number;
  brightness?: number;
  speed?: number;
  direction?: number;
  colorSlot?: number;
  customRgb8?: RGBTuple | null;
  paletteRgb8?: RGBTuple[] | null;
  force?: boolean;
  ledGammaMode?: LedGammaMode;
}

export class FireflyController {
  public transport: FireflyTransport;
  public readonly writeManager: FlashWriteManager;
  public readonly packetLog: HidPacketRecord[] = [];
  private maxLogEntries = 100;

  constructor(options?: {
    transport?: FireflyTransport;
    writeManager?: FlashWriteManager;
    onDisconnect?: () => void;
  }) {
    this.writeManager = options?.writeManager ?? new FlashWriteManager();
    this.transport = options?.transport ?? new WebHidFireflyTransport(options?.onDisconnect);
  }

  public useSimulator(simulator?: SimulatedFireflyDevice): SimulatedFireflyDevice {
    const sim = simulator ?? new SimulatedFireflyDevice();
    this.transport = sim;
    return sim;
  }

  public useWebHid(onDisconnect?: () => void): WebHidFireflyTransport {
    const webhid = new WebHidFireflyTransport(onDisconnect);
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
    await this.transport.disconnect();
  }

  /** Reconcile FlashGuard state hash with newly probed device status (clears stale dedupe hash if status is unknown). */
  public reconcileDeviceStatus(status: DeviceStatus, clearIfUnknown = false): void {
    if (clearIfUnknown && status.mode === null) {
      this.writeManager.resetDedupe();
    }
  }

  /** Read-only firmware query (0x80) and status report read. Zero flash writes. */
  public async probe(reconcileOnConnect = false): Promise<DeviceStatus> {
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

    if (reconcileOnConnect) {
      this.reconcileDeviceStatus(status, true);
    }
    return status;
  }

  /** Apply a built-in hardware effect with optional custom 7-slot palette (0x30 + 0x08). */
  public async setEffect(options: SetEffectOptions): Promise<{ written: boolean; stateHash: string }> {
    if (!this.transport.isConnected()) {
      throw new Error('Keyboard is not connected.');
    }

    const mode = Math.trunc(options.mode);
    const brightness = options.brightness ?? 48;
    const speed = options.speed ?? 4;
    const direction = resolveModeDirection(mode, options.direction ?? 0);
    const colorSlot = options.colorSlot ?? 7;
    const gammaMode: LedGammaMode = options.ledGammaMode ?? 'off';

    const customRgb6: RGBTuple = options.customRgb8
      ? rgb8ToRgb6(...applyLedGammaRgb8(options.customRgb8, gammaMode))
      : [63, 63, 63];
    const paletteRgb6: RGBTuple[] | null =
      options.paletteRgb8 && options.paletteRgb8.length === 7
        ? options.paletteRgb8.map((rgb) => rgb8ToRgb6(...applyLedGammaRgb8(rgb, gammaMode)))
        : null;

    const statePayload = {
      type: 'effect',
      mode,
      brightness,
      speed,
      direction,
      color_slot: colorSlot,
      custom_rgb6: customRgb6,
      palette_rgb6: paletteRgb6,
    };

    const bypass = this.transport.isSimulated;
    const { shouldWrite, stateHash } = this.writeManager.checkAndPrepare(
      statePayload,
      options.force ?? false,
      undefined,
      bypass
    );
    if (!shouldWrite) {
      return { written: false, stateHash };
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

    if (!bypass) this.writeManager.recordWrite(stateHash);
    return { written: true, stateHash };
  }

  /** Upload static per-key colors (command 0x12, 4x128B pages) and activate mode 0x33. */
  public async uploadPerKey(
    ledColorsRgb8: Record<number, RGBTuple>,
    brightness = 63,
    force = false,
    isCalibrationPulse = false,
    ledGammaMode: LedGammaMode = 'off'
  ): Promise<{ written: boolean; stateHash: string }> {
    if (!this.transport.isConnected()) {
      throw new Error('Keyboard is not connected.');
    }

    const correctedRgb8: Record<number, RGBTuple> = {};
    const normalized: Record<string, RGBTuple> = {};
    for (const [k, v] of Object.entries(ledColorsRgb8)) {
      const idx = Number(k);
      if (Number.isInteger(idx) && idx >= 0 && idx < 128) {
        const adj = applyLedGammaRgb8(v, ledGammaMode);
        correctedRgb8[idx] = adj;
        normalized[String(idx)] = rgb8ToRgb6(adj[0], adj[1], adj[2]);
      }
    }

    const statePayload = {
      type: 'per_key',
      brightness: Math.trunc(brightness),
      leds: normalized,
    };

    const isSim = this.transport.isSimulated;
    const { shouldWrite, stateHash } = this.writeManager.checkAndPrepare(statePayload, force, undefined, isSim || isCalibrationPulse);
    if (!shouldWrite) {
      return { written: false, stateHash };
    }

    const startCmd = buildFeatureCmd(0x30);
    const colorPkt = buildColorTablePacket([63, 63, 63]);
    const pages = buildPerKeyPages(correctedRgb8);
    const modeCmd = buildModeCmd(MODES.per_key, brightness, 4, 0, 6);

    await this.transport.sendFeatureReport(startCmd);
    await this.transport.sendOutputReport(colorPkt);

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

    if (!isSim && !isCalibrationPulse) this.writeManager.recordWrite(stateHash);
    return { written: true, stateHash };
  }

  /** Diagnostic: fill all 128 LED indices (0..127) directly to verify all 6 physical rows respond. */
  public async testFillAll128Leds(
    rgb8: RGBTuple,
    brightness = 63,
    ledGammaMode: LedGammaMode = 'standard'
  ): Promise<{ written: boolean; stateHash: string }> {
    const allLeds: Record<number, RGBTuple> = {};
    for (let i = 0; i < 128; i++) {
      allLeds[i] = rgb8;
    }
    return this.uploadPerKey(allLeds, brightness, true, true, ledGammaMode);
  }
}
