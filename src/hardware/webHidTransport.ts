/**
 * WebHID Transport for Cosmic Byte Firefly CB-GK-37 (04D9:A1CD).
 * Requests ONLY the intended GK-37 device (VID 0x04D9, PID 0xA1CD) and
 * vendor-defined HID interfaces (0xFF01 control, 0xFF02 status).
 */

import {
  CONTROL_USAGE_PAGE,
  DEFAULT_PID,
  DEFAULT_VID,
  STATUS_USAGE_PAGE,
} from './protocol';
import type { FireflyTransport } from './simulatedDevice';
import type { HIDDevice, HIDInputReportEvent } from '../types/webhid';

export function isWebHidSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.hid !== 'undefined';
}

export function isSecureContextForWebHid(): boolean {
  if (typeof window === 'undefined') return true;
  return Boolean(window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
}

async function withTimeout<T>(promise: Promise<T>, ms = 3500, label = 'HID operation'): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms. Check USB cable or replug keyboard.`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(fn: () => Promise<T>, retries = 1, delayMs = 180): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (retries <= 0) throw err;
    await sleep(delayMs);
    return fn();
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hasUsagePage(device: HIDDevice, usagePage: number): boolean {
  return (device.collections || []).some((c) => c.usagePage === usagePage);
}

export class WebHidFireflyTransport implements FireflyTransport {
  public readonly isSimulated = false;
  private controlDevice: HIDDevice | null = null;
  private statusDevice: HIDDevice | null = null;
  private onDisconnectCallback?: () => void;

  constructor(onDisconnect?: () => void) {
    this.onDisconnectCallback = onDisconnect;
    if (isWebHidSupported() && navigator.hid) {
      navigator.hid.addEventListener('disconnect', (ev) => {
        if (
          ev.device === this.controlDevice ||
          ev.device === this.statusDevice ||
          (ev.device.vendorId === DEFAULT_VID && ev.device.productId === DEFAULT_PID)
        ) {
          this.controlDevice = null;
          this.statusDevice = null;
          this.onDisconnectCallback?.();
        }
      });
    }
  }

  public isConnected(): boolean {
    return Boolean(this.controlDevice && this.controlDevice.opened);
  }

  public getUsbInfo() {
    if (!this.controlDevice) return null;
    return {
      vendorId: this.controlDevice.vendorId,
      productId: this.controlDevice.productId,
      productName: this.controlDevice.productName || 'Cosmic Byte Firefly CB-GK-37',
      controlUsagePage: CONTROL_USAGE_PAGE,
      statusUsagePage: this.statusDevice ? STATUS_USAGE_PAGE : undefined,
      simulated: false,
    };
  }

  private async bindDevices(devices: HIDDevice[]): Promise<void> {
    const gk37 = devices.filter(
      (d) => d.vendorId === DEFAULT_VID && d.productId === DEFAULT_PID
    );
    if (gk37.length === 0) {
      throw new Error(
        'Cosmic Byte Firefly CB-GK-37 (04D9:A1CD) was not selected or not found. Ensure the keyboard is plugged in and browser HID permissions are granted.'
      );
    }

    const ctrl =
      gk37.find((d) => hasUsagePage(d, CONTROL_USAGE_PAGE)) ??
      gk37.find((d) => d.collections.some((c) => c.featureReports.length > 0 && c.outputReports.length > 0));

    if (!ctrl) {
      throw new Error(
        'GK-37 detected, but vendor control interface (usage page 0xFF01 / interface 2) was not exposed. On Linux, check /etc/udev/rules.d/99-cosmic-byte-firefly.rules.'
      );
    }

    const stat = gk37.find((d) => hasUsagePage(d, STATUS_USAGE_PAGE)) ?? null;

    if (!ctrl.opened) {
      await ctrl.open();
    }
    if (stat && stat !== ctrl && !stat.opened) {
      try {
        await stat.open();
      } catch {
        // Optional status interface; proceed with control interface
      }
    }

    this.controlDevice = ctrl;
    this.statusDevice = stat;
  }

  /** Request explicit user permission for ONLY the Cosmic Byte Firefly CB-GK-37. */
  public async connect(): Promise<void> {
    if (!isWebHidSupported() || !navigator.hid) {
      throw new Error(
        'WebHID is not supported in this browser. Please use Google Chrome, Microsoft Edge, Brave, or Opera over HTTPS or localhost.'
      );
    }

    // Request ONLY the intended vendor/product ID and vendor-defined usage pages
    const selected = await navigator.hid.requestDevice({
      filters: [
        { vendorId: DEFAULT_VID, productId: DEFAULT_PID, usagePage: CONTROL_USAGE_PAGE },
        { vendorId: DEFAULT_VID, productId: DEFAULT_PID, usagePage: STATUS_USAGE_PAGE },
      ],
    });

    const granted = await navigator.hid.getDevices();
    const combined = [...selected, ...granted.filter((g) => !selected.includes(g))];
    await this.bindDevices(combined);
  }

  /** Reconnect to an already-authorized GK-37 without re-prompting if permission persists. */
  public async reconnect(): Promise<boolean> {
    if (!isWebHidSupported() || !navigator.hid) return false;
    const granted = await navigator.hid.getDevices();
    const gk37 = granted.filter(
      (d) => d.vendorId === DEFAULT_VID && d.productId === DEFAULT_PID
    );
    if (gk37.length === 0) return false;
    await this.bindDevices(gk37);
    return true;
  }

  public async disconnect(): Promise<void> {
    const ctrl = this.controlDevice;
    const stat = this.statusDevice;
    this.controlDevice = null;
    this.statusDevice = null;

    if (stat && stat !== ctrl && stat.opened) {
      try {
        await stat.close();
      } catch {
        // ignore close error
      }
    }
    if (ctrl && ctrl.opened) {
      try {
        await ctrl.close();
      } catch {
        // ignore close error
      }
    }
  }

  public async sendFeatureReport(payload8: Uint8Array): Promise<void> {
    if (!this.controlDevice || !this.controlDevice.opened) {
      throw new Error('Keyboard control interface is not connected.');
    }
    await withRetry(() => withTimeout(this.controlDevice!.sendFeatureReport(0x00, payload8 as BufferSource), 3500, "Feature report TX"));
    await sleep(15);
  }

  public async receiveFeatureReport(): Promise<Uint8Array> {
    if (!this.controlDevice || !this.controlDevice.opened) {
      throw new Error('Keyboard control interface is not connected.');
    }
    const view = await withRetry(() => withTimeout(this.controlDevice!.receiveFeatureReport(0x00), 3500, "Feature report RX"));
    return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  }

  public async sendOutputReport(payload64: Uint8Array): Promise<void> {
    if (!this.controlDevice || !this.controlDevice.opened) {
      throw new Error('Keyboard control interface is not connected.');
    }
    await withRetry(() => withTimeout(this.controlDevice!.sendReport(0x00, payload64 as BufferSource), 3500, "Output report TX"));
    await sleep(30);
  }

  public async readStatusReport(timeoutMs = 250): Promise<Uint8Array | null> {
    const stat = this.statusDevice;
    if (!stat || !stat.opened) return null;

    return new Promise((resolve) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          stat.removeEventListener('inputreport', handler);
          resolve(null);
        }
      }, timeoutMs);

      const handler = (ev: HIDInputReportEvent) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        stat.removeEventListener('inputreport', handler);
        const bytes = new Uint8Array(ev.data.buffer, ev.data.byteOffset, ev.data.byteLength);
        resolve(bytes);
      };

      stat.addEventListener('inputreport', handler);
    });
  }
}
