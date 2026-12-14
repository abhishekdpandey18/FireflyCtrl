import React, { useRef } from 'react';
import {
  Palette,
  ShieldCheck,
  Cpu,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { ACCENT_PRESETS } from '../effects/presets';
import { isWebHidSupported } from '../hardware/webHidTransport';

export const SettingsPage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    flashStats,
    resetFlashDedupe,
    ledMapping,
    importLedMapping,
    resetAllLedMappings,
    notify,
  } = useStudio();

  const ledImportRef = useRef<HTMLInputElement | null>(null);
  const webHidOk = isWebHidSupported();
  const indexedDbOk = typeof indexedDB !== 'undefined';

  const exportLedMap = () => {
    const json = JSON.stringify({ version: 1, calibrated: ledMapping }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gk37-led-mapping.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported LED calibration mapping JSON.', 'success');
  };

  const handleLedImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const map =
        parsed && typeof parsed.calibrated === 'object' && parsed.calibrated !== null
          ? (parsed.calibrated as Record<string, number>)
          : (parsed as Record<string, number>);
      importLedMapping(map);
    } catch {
      notify('Invalid LED mapping JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Studio Accent Theme */}
      <div className="studio-panel space-y-4 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Palette className="h-4 w-4 text-accent" />
          Studio Accent Colour
        </h2>
        <p className="text-xs text-slate-400">
          Updates accent highlights, focus rings, and glowing controls across FireflyCtrl Web and saves to IndexedDB.
        </p>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ACCENT_PRESETS).map(([name, hex]) => (
            <button
              key={name}
              type="button"
              onClick={() => updatePreferences({ accentHex: hex })}
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                preferences.accentHex.toUpperCase() === hex.toUpperCase()
                  ? 'border-white bg-obsidian-800 text-white'
                  : 'border-slate-800 bg-obsidian-950 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: hex }} />
              {name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 pt-1">
          <label className="text-xs text-slate-400">Custom Accent HEX:</label>
          <input
            type="color"
            value={preferences.accentHex}
            onChange={(e) => updatePreferences({ accentHex: e.target.value.toUpperCase() })}
            className="h-7 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
          />
          <span className="font-mono text-xs text-slate-200">{preferences.accentHex}</span>
        </div>
      </div>

      {/* Browser Compatibility */}
      <div className="studio-panel space-y-4 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Cpu className="h-4 w-4 text-accent" />
          Browser Compatibility & Runtime
        </h2>
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <span className="text-slate-300">WebHID API (navigator.hid)</span>
            {webHidOk ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Supported
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                <AlertTriangle className="h-4 w-4" /> Use Chrome / Edge / Brave
              </span>
            )}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <span className="text-slate-300">IndexedDB Local Persistence</span>
            {indexedDbOk ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                <CheckCircle2 className="h-4 w-4" /> Active
              </span>
            ) : (
              <span className="font-semibold text-rose-400">Unavailable</span>
            )}
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <span className="text-slate-300">Target Hardware Protocol</span>
            <span className="font-mono text-slate-200">Holtek 04D9:A1CD (FW 0x0401)</span>
          </div>
        </div>
      </div>

      {/* FlashGuard Hardware Protection */}
      <div className="studio-panel space-y-4 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          FlashGuard Hardware Safety
        </h2>
        <p className="text-xs leading-relaxed text-slate-400">
          Enforces a 2.0-second cooldown between writes, caps rolling writes at 60/hour, deduplicates identical state payloads, and guarantees zero USB writes during local preview or animation playback.
        </p>
        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <div className="text-[11px] text-slate-400">Rolling Writes</div>
            <div className="mt-1 font-mono text-base font-bold text-white">
              {flashStats.writesLastHour}/{flashStats.maxWritesPerHour}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <div className="text-[11px] text-slate-400">Min Cooldown</div>
            <div className="mt-1 font-mono text-base font-bold text-white">
              {flashStats.minIntervalSec.toFixed(1)}s
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-obsidian-950 p-3">
            <div className="text-[11px] text-slate-400">Next Write</div>
            <div className="mt-1 font-mono text-base font-bold text-emerald-400">
              {flashStats.secondsUntilNextWrite > 0
                ? `${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                : 'Ready'}
            </div>
          </div>
        </div>
        <button type="button" onClick={resetFlashDedupe} className="studio-btn text-xs">
          Reset State Deduplication Hash
        </button>
      </div>

      {/* LED Mapping Management */}
      <div className="studio-panel space-y-4 p-5">
        <h2 className="text-sm font-bold text-white">LED Calibration Backup ({Object.keys(ledMapping).length} / 87)</h2>
        <p className="text-xs text-slate-400">
          Export or import your verified GK-37 visual-key-to-LED-index mapping JSON. Compatible with FireflyCtrl desktop `led_mapping.json`.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportLedMap} className="studio-btn text-xs">
            <Download className="h-3.5 w-3.5 text-accent" /> Export Mapping
          </button>
          <input
            ref={ledImportRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleLedImport(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => ledImportRef.current?.click()}
            className="studio-btn text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-accent" /> Import Mapping
          </button>
          <button
            type="button"
            onClick={resetAllLedMappings}
            className="studio-btn border-rose-500/30 text-xs text-rose-300 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" /> Reset Calibration
          </button>
        </div>
      </div>
    </div>
  );
};
