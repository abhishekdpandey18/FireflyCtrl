/**
 * Simulated Cosmic Byte Firefly CB-GK-37 keyboard device for testing and
 * hardware-free exploration. Emulates exact Holtek 04D9:A1CD responses
 * including 0x80 Hello reply (FW 0x0401) and 12-byte 0x08 status reports.
 */

import {
  CONTROL_USAGE_PAGE,
  DEFAULT_PID,
  DEFAULT_VID,
  DeviceStatus,
  MODES,
  STATUS_USAGE_PAGE,
  bytesToHex,
  decodeHelloReply,
} from './protocol';

export interface HidPacketRecord {
  timestamp: number;
  direction: 'OUT' | 'FEAT_OUT' | 'FEAT_IN' | 'IN';
  reportId: number;
  hex: string;
  length: number;
  note?: string;
}

export interface FireflyTransport {
  readonly isSimulated: boolean;
  isConnected(): boolean;
  connect(): Promise<void>;
  reconnect(): Promise<boolean>;
  disconnect(): Promise<void>;
  sendFeatureReport(payload8: Uint8Array): Promise<void>;
  receiveFeatureReport(): Promise<Uint8Array>;
  sendOutputReport(payload64: Uint8Array): Promise<void>;
  readStatusReport(timeoutMs?: number): Promise<Uint8Array | null>;
  getUsbInfo(): {
    vendorId: number;
    productId: number;
    productName: string;
    controlUsagePage?: number;
    statusUsagePage?: number;
    simulated: boolean;
  } | null;
}

export class SimulatedFireflyDevice implements FireflyTransport {
  public readonly isSimulated = true;
  private connected = false;
  public firmwareBytes = new Uint8Array([0x80, 0x04, 0x01, 0x04, 0x53, 0x08, 0x11, 0x01]);
  public lastMode: number = MODES.wave;
  public lastBrightness = 48;
  public lastSpeed = 4;
  public lastDirection = 0;
  public lastColorSlot = 7;
  public lastPalettePacket: Uint8Array | null = null;
  public lastPerKeyPages: Record<number, Uint8Array> = {};
  public sentPackets: HidPacketRecord[] = [];
  public failNextWrite = false;

  private pendingPage: number | null = null;
  private pendingPageChunks: Uint8Array[] = [];

  public isConnected(): boolean {
    return this.connected;
  }

  public async connect(): Promise<void> {
    this.connected = true;
  }

  public async reconnect(): Promise<boolean> {
    this.connected = true;
    return true;
  }

  public async disconnect(): Promise<void> {
    this.connected = false;
  }

  public getUsbInfo() {
    if (!this.connected) return null;
    return {
      vendorId: DEFAULT_VID,
      productId: DEFAULT_PID,
      productName: 'Cosmic Byte Firefly CB-GK-37 (Simulated)',
      controlUsagePage: CONTROL_USAGE_PAGE,
      statusUsagePage: STATUS_USAGE_PAGE,
      simulated: true,
    };
  }

  public async sendFeatureReport(payload8: Uint8Array): Promise<void> {
    if (!this.connected) {
      throw new Error('Simulated keyboard is disconnected.');
    }
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('Simulated USB transfer error (injected).');
    }
    const copy = new Uint8Array(payload8);
    this.sentPackets.push({
      timestamp: Date.now(),
      direction: 'FEAT_OUT',
      reportId: 0x00,
      hex: bytesToHex(copy),
      length: copy.length,
    });

    if (copy[0] === 0x08 && copy.length >= 6) {
      this.lastMode = copy[1];
      this.lastBrightness = copy[2];
      this.lastSpeed = copy[3];
      this.lastDirection = copy[4];
      this.lastColorSlot = copy[5];
    } else if (copy[0] === 0x12) {
      this.pendingPage = copy[3];
      this.pendingPageChunks = [];
    } else if (copy[0] === 0x30) {
      this.pendingPage = null;
      this.pendingPageChunks = [];
    }
  }

  public async receiveFeatureReport(): Promise<Uint8Array> {
    if (!this.connected) {
      throw new Error('Simulated keyboard is disconnected.');
    }
    const reply = new Uint8Array(this.firmwareBytes);
    this.sentPackets.push({
      timestamp: Date.now(),
      direction: 'FEAT_IN',
      reportId: 0x00,
      hex: bytesToHex(reply),
      length: reply.length,
    });
    return reply;
  }

  public async sendOutputReport(payload64: Uint8Array): Promise<void> {
    if (!this.connected) {
      throw new Error('Simulated keyboard is disconnected.');
    }
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error('Simulated USB output error (injected).');
    }
    const copy = new Uint8Array(payload64);
    this.sentPackets.push({
      timestamp: Date.now(),
      direction: 'OUT',
      reportId: 0x00,
      hex: bytesToHex(copy.slice(0, 24)) + (copy.length > 24 ? ' ...' : ''),
      length: copy.length,
    });

    if (this.pendingPage !== null) {
      this.pendingPageChunks.push(copy);
      if (this.pendingPageChunks.length === 2) {
        const merged = new Uint8Array(128);
        merged.set(this.pendingPageChunks[0], 0);
        merged.set(this.pendingPageChunks[1], 64);
        this.lastPerKeyPages[this.pendingPage] = merged;
        this.pendingPage = null;
        this.pendingPageChunks = [];
      }
    } else {
      this.lastPalettePacket = copy;
    }
  }

  public async readStatusReport(): Promise<Uint8Array | null> {
    if (!this.connected) return null;
    const raw = new Uint8Array([
      0x04,
      0x00,
      0x00,
      0x08,
      this.lastMode & 0xff,
      this.lastBrightness & 0xff,
      this.lastSpeed & 0xff,
      this.lastDirection & 0xff,
      this.lastColorSlot & 0xff,
      0xc4,
      0x3b,
      0xff,
    ]);
    this.sentPackets.push({
      timestamp: Date.now(),
      direction: 'IN',
      reportId: 0x04,
      hex: bytesToHex(raw),
      length: raw.length,
    });
    return raw;
  }

  public buildSimulatedStatus(): DeviceStatus {
    return {
      connected: this.connected,
      firmwareVersion: `${decodeHelloReply(this.firmwareBytes) ?? '0x0401'} (Simulated)`,
      mode: this.lastMode,
      brightness: this.lastBrightness,
      speed: this.lastSpeed,
      direction: this.lastDirection,
      colorSlot: this.lastColorSlot,
      rawHello: bytesToHex(this.firmwareBytes),
      rawStatus: null,
      usbInfo: this.getUsbInfo(),
    };
  }
}
