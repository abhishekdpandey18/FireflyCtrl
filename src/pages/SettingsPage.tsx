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
  Sliders,
  Sparkles,
  Keyboard,
  Archive,
  RotateCcw,
  Crosshair,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { ACCENT_PRESETS } from '../effects/presets';
import { isWebHidSupported } from '../hardware/webHidTransport';
import { FullWorkspaceBackup } from '../storage/db';

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-800 bg-obsidian-950 p-3 hover:border-slate-700">
    <div>
      <div className="text-xs font-semibold text-slate-200">{label}</div>
      <div className="text-[11px] text-slate-400">{description}</div>
    </div>
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="h-4 w-4 accent-[rgb(var(--accent-rgb))]"
    />
  </label>
);

export const SettingsPage: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    resetPreferences,
    flashStats,
    resetFlashDedupe,
    ledMapping,
    ledCollisions,
    importLedMapping,
    resetAllLedMappings,
    setCalibrationModalOpen,
    setShortcutsModalOpen,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    notify,
  } = useStudio();

  const ledImportRef = useRef<HTMLInputElement | null>(null);
  const backupImportRef = useRef<HTMLInputElement | null>(null);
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

  const handleExportWorkspace = async () => {
    const backup = await exportWorkspaceBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fireflyctrl-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Downloaded full workspace backup JSON.', 'success');
  };

  const handleImportWorkspace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as FullWorkspaceBackup;
      if (parsed.schema !== 'fireflyctrl-web-backup') {
        throw new Error('Selected JSON is not a FireflyCtrl Web workspace backup.');
      }
      await restoreWorkspaceBackup(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid workspace backup file.', 'error');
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

      {/* Interface, Accessibility & Onboarding */}
      <div className="studio-panel space-y-3 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Sliders className="h-4 w-4 text-accent" />
          Interface & Accessibility
        </h2>

        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950 p-3">
          <div>
            <div className="text-xs font-semibold text-slate-200">Layout Density</div>
            <div className="text-[11px] text-slate-400">Adjust spacing across studio panels</div>
          </div>
          <div className="flex gap-1 rounded-lg bg-obsidian-900 p-1 text-[11px]">
            {(['comfortable', 'compact'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => updatePreferences({ uiDensity: d })}
                className={`rounded-md px-2.5 py-1 font-semibold capitalize transition ${
                  preferences.uiDensity === d
                    ? 'bg-accent text-obsidian-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label="High-Contrast Keycap Legends"
          description="Boosts keycap label visibility on dark or bright lighting previews"
          checked={preferences.highContrastLegends}
          onChange={(v) => updatePreferences({ highContrastLegends: v })}
        />
        <ToggleRow
          label="Reduced Motion"
          description="Minimizes page transitions and animated thumbnail shimmer"
          checked={preferences.reducedMotion}
          onChange={(v) => updatePreferences({ reducedMotion: v })}
        />
        <ToggleRow
          label="Auto-Reconnect Paired GK-37"
          description="Silently reconnects previously permitted WebHID keyboard on startup"
          checked={preferences.autoReconnect}
          onChange={(v) => updatePreferences({ autoReconnect: v })}
        />
        <ToggleRow
          label="Show Beginner Tips & Guides"
          description="Displays helpful onboarding checklists and hardware protocol hints"
          checked={preferences.showBeginnerTips}
          onChange={(v) => updatePreferences({ showBeginnerTips: v })}
        />

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => updatePreferences({ onboardingCompleted: false })}
            className="studio-btn text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-accent" /> Replay Onboarding Tour
          </button>
          <button
            type="button"
            onClick={() => setShortcutsModalOpen(true)}
            className="studio-btn text-xs"
          >
            <Keyboard className="h-3.5 w-3.5 text-accent" /> Shortcuts (?)
          </button>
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
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            LED Calibration ({Object.keys(ledMapping).length} / 87)
          </h2>
          {ledCollisions.length > 0 && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
              {ledCollisions.length} Collision{ledCollisions.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <p className="text-xs text-slate-400">
          Use the Guided Calibration Wizard to map physical LED indices via keypress sweep, key-by-key walk, or opt-in template. Export/import is compatible with FireflyCtrl desktop `led_mapping.json`.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCalibrationModalOpen(true)}
            className="studio-btn-accent text-xs"
          >
            <Crosshair className="h-3.5 w-3.5" /> Open Guided Calibration
          </button>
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

      {/* Full Workspace Backup & Factory Reset */}
      <div className="studio-panel space-y-4 p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Archive className="h-4 w-4 text-accent" />
          Full Workspace Backup & Reset
        </h2>
        <p className="text-xs text-slate-400">
          Back up or migrate all saved profiles, animation projects, LED calibrations, and studio preferences into a single portable JSON file.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExportWorkspace()}
            className="studio-btn text-xs"
          >
            <Download className="h-3.5 w-3.5 text-accent" /> Export Full Backup
          </button>
          <input
            ref={backupImportRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportWorkspace(e)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupImportRef.current?.click()}
            className="studio-btn text-xs"
          >
            <Upload className="h-3.5 w-3.5 text-accent" /> Restore Backup
          </button>
          <button
            type="button"
            onClick={resetPreferences}
            className="studio-btn border-amber-500/30 text-xs text-amber-300 hover:bg-amber-500/10"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset UI Preferences
          </button>
        </div>
      </div>
    </div>
  );
};
