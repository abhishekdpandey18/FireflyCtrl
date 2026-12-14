import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Usb,
  Cpu,
  RefreshCw,
  Unplug,
  CheckCircle2,
  AlertCircle,
  Terminal,
  Trash2,
  Copy,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { isWebHidSupported } from '../hardware/webHidTransport';
import { DEFAULT_PID, DEFAULT_VID, MODE_ID_TO_NAME, MODE_LABELS } from '../hardware/protocol';

const UDEV_CMD = `echo 'SUBSYSTEM=="hidraw", ATTRS{idVendor}=="04d9", ATTRS{idProduct}=="a1cd", MODE="0666", TAG+="uaccess"' | sudo tee /etc/udev/rules.d/99-cosmic-byte-firefly.rules && sudo udevadm control --reload-rules && sudo udevadm trigger`;

export const DeviceModal: React.FC = () => {
  const {
    deviceModalOpen,
    setDeviceModalOpen,
    connectionState,
    deviceStatus,
    connectionError,
    isSimulated,
    packetLog,
    clearPacketLog,
    connectWebHid,
    connectSimulated,
    reconnectDevice,
    disconnectDevice,
    refreshStatus,
    runAll128LedTest,
    notify,
  } = useStudio();

  const webHidOk = isWebHidSupported();
  const isSecure = typeof window !== 'undefined' && window.isSecureContext;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(`Copied ${label} to clipboard.`, 'success');
    } catch {
      notify('Clipboard permission unavailable.', 'warning');
    }
  };

  return (
    <AnimatePresence>
      {deviceModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setDeviceModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="studio-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">Keyboard Connection & Diagnostics</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Direct browser WebHID communication for Cosmic Byte Firefly CB-GK-37 (VID{' '}
                  <code className="font-mono text-accent">
                    0x{DEFAULT_VID.toString(16).toUpperCase().padStart(4, '0')}
                  </code>
                  , PID{' '}
                  <code className="font-mono text-accent">
                    0x{DEFAULT_PID.toString(16).toUpperCase().padStart(4, '0')}
                  </code>
                  )
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeviceModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(!webHidOk || !isSecure) && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
                <div>
                  <div className="font-semibold">WebHID Browser Requirement</div>
                  <p className="mt-0.5 text-amber-200/80">
                    {!webHidOk
                      ? 'This browser does not expose navigator.hid. Use Google Chrome, Microsoft Edge, Brave, or Opera for physical hardware, or use the Simulated GK-37 below.'
                      : 'WebHID requires a secure HTTPS context (GitHub Pages or localhost).'}
                  </p>
                </div>
              </div>
            )}

            {connectionError && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-400" />
                <div>
                  <div className="font-semibold">Connection Error</div>
                  <p className="mt-0.5">{connectionError}</p>
                </div>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void connectWebHid()}
                disabled={!webHidOk || connectionState === 'connecting'}
                className="studio-btn-accent justify-center py-3"
              >
                <Usb className="h-4 w-4" />
                <span>Connect Physical GK-37 (WebHID)</span>
              </button>

              <button
                type="button"
                onClick={() => void connectSimulated()}
                disabled={connectionState === 'connecting'}
                className="studio-btn justify-center border-amber-500/40 bg-amber-500/10 py-3 text-amber-200 hover:bg-amber-500/20"
              >
                <Cpu className="h-4 w-4 text-amber-400" />
                <span>Connect Simulated GK-37</span>
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void reconnectDevice()}
                disabled={connectionState === 'connecting'}
                className="studio-btn text-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reconnect Authorized</span>
              </button>

              {connectionState === 'connected' && (
                <>
                  <button
                    type="button"
                    onClick={() => void refreshStatus()}
                    className="studio-btn text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Probe Firmware (0x80)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void runAll128LedTest('#00E5FF')}
                    className="studio-btn text-xs"
                    title="Writes cyan to all 128 LED slots (0..127) directly to verify all 6 physical rows light up"
                  >
                    <span>Test All 128 LEDs</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void disconnectDevice()}
                    className="studio-btn border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    <Unplug className="h-3.5 w-3.5" />
                    <span>Disconnect</span>
                  </button>
                </>
              )}
            </div>

            {/* USB & Firmware info */}
            <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-obsidian-950/80 p-4 text-xs sm:grid-cols-4">
              <div>
                <div className="text-slate-500">Status</div>
                <div className="mt-1 font-semibold capitalize text-white">
                  {connectionState === 'connected'
                    ? isSimulated
                      ? 'Simulated'
                      : 'Connected'
                    : connectionState}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Firmware</div>
                <div className="mt-1 font-mono font-semibold text-accent">
                  {deviceStatus?.firmwareVersion ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">USB VID : PID</div>
                <div className="mt-1 font-mono text-slate-200">
                  {deviceStatus?.usbInfo
                    ? `${deviceStatus.usbInfo.vendorId.toString(16).toUpperCase().padStart(4, '0')}:${deviceStatus.usbInfo.productId.toString(16).toUpperCase().padStart(4, '0')}`
                    : '04D9:A1CD'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Reported Mode</div>
                <div className="mt-1 font-medium text-slate-200">
                  {deviceStatus?.mode !== null && deviceStatus?.mode !== undefined
                    ? MODE_LABELS[MODE_ID_TO_NAME[deviceStatus.mode]] ??
                      `0x${deviceStatus.mode.toString(16)}`
                    : '—'}
                </div>
              </div>
              {deviceStatus?.rawHello && (
                <div className="col-span-2 space-y-1 border-t border-slate-800/80 pt-2.5 sm:col-span-4">
                  <div>
                    <span className="text-slate-500">0x80 Hello Reply: </span>
                    <code className="font-mono text-[11px] text-emerald-400">
                      {deviceStatus.rawHello}
                    </code>
                  </div>
                  <div>
                    <span className="text-slate-500">0x04 Status (MM BB SS DD CC): </span>
                    <code className="font-mono text-[11px] text-sky-300">
                      {deviceStatus.mode !== null
                        ? `MM=0x${deviceStatus.mode.toString(16).toUpperCase().padStart(2, '0')} BB=${deviceStatus.brightness ?? '-'} SS=${deviceStatus.speed ?? '-'} DD=${deviceStatus.direction ?? '-'} CC=${deviceStatus.colorSlot ?? '-'}${deviceStatus.rawStatus ? `  [${deviceStatus.rawStatus}]` : ''}`
                        : 'No unsolicited 0x04 report yet (cycle Fn+Ins then click Probe)'}
                    </code>
                  </div>
                </div>
              )}
            </div>

            {/* Linux udev one-click copy card */}
            <div className="mt-4 rounded-xl border border-slate-800 bg-obsidian-950/75 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  Linux WebHID Permission (udev rule)
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(UDEV_CMD, 'Linux udev command')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-obsidian-900 px-2 py-1 text-[11px] text-accent hover:border-accent"
                >
                  <Copy className="h-3 w-3" /> Copy Command
                </button>
              </div>
              <p className="mt-1 truncate font-mono text-[10px] text-slate-500">{UDEV_CMD}</p>
            </div>

            {/* Live HID Packet Monitor */}
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Terminal className="h-3.5 w-3.5 text-accent" />
                  HID Packet Log ({packetLog.length})
                </span>
                {packetLog.length > 0 && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(JSON.stringify(packetLog, null, 2), 'HID diagnostic JSON')
                      }
                      className="flex items-center gap-1 text-[11px] text-accent hover:underline"
                    >
                      <Copy className="h-3 w-3" /> Copy JSON
                    </button>
                    <button
                      type="button"
                      onClick={clearPacketLog}
                      className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
                    >
                      <Trash2 className="h-3 w-3" /> Clear
                    </button>
                  </div>
                )}
              </div>
              <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-800 bg-obsidian-950 p-3 font-mono text-[11px]">
                {packetLog.length === 0 ? (
                  <div className="text-slate-500">No HID packets transmitted yet.</div>
                ) : (
                  packetLog.map((p, i) => (
                    <div
                      key={`${p.timestamp}_${i}`}
                      className="flex gap-2 border-b border-slate-900 py-1 last:border-0"
                    >
                      <span
                        className={`w-16 flex-shrink-0 font-semibold ${
                          p.direction.includes('IN') ? 'text-emerald-400' : 'text-accent'
                        }`}
                      >
                        {p.direction}
                      </span>
                      <span className="flex-1 truncate text-slate-300">{p.hex}</span>
                      {p.note && <span className="hidden text-slate-500 sm:inline">{p.note}</span>}
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
