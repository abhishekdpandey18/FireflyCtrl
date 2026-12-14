import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Crosshair,
  Zap,
  SkipForward,
  Undo2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Keyboard,
  Trash2,
  Download,
  Upload,
  Play,
  Pause,
  Search,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { GK37_KEYS, GK37_KEY_MAP, ROW_LABELS } from '../keyboard/layout';
import { DOM_CODE_TO_GK37 } from '../utils/colorTools';
import { KeyboardCanvas } from './KeyboardCanvas';
import { RGBTuple } from '../hardware/protocol';

type CalibTab = 'auto_sweep' | 'smart_predict' | 'key_by_key' | 'template_tools';

const PULSE_COLORS: Array<{ label: string; hex: string; rgb: RGBTuple }> = [
  { label: 'White', hex: '#FFFFFF', rgb: [255, 255, 255] },
  { label: 'Cyan', hex: '#00E5FF', rgb: [0, 229, 255] },
  { label: 'Red', hex: '#FF1744', rgb: [255, 23, 68] },
  { label: 'Green', hex: '#00FF41', rgb: [0, 255, 65] },
];

export const CalibrationWizardModal: React.FC = () => {
  const {
    calibrationModalOpen,
    setCalibrationModalOpen,
    connectionState,
    ledMapping,
    ledCollisions,
    verifiedLedKeys,
    blankLedIndices,
    calibrationStats,
    setKeyLedIndex,
    clearKeyLedIndex,
    markLedKeyVerified,
    markBlankLedIndex,
    predictRowLedMapping,
    predictAllLedRows,
    resolveLedCollisions,
    clearUnverifiedLedMappings,
    resetAllLedMappings,
    applyStandardLedTemplate,
    importLedMapping,
    testSingleLedPulse,
    updateStaged,
    setDeviceModalOpen,
    notify,
  } = useStudio();

  const [tab, setTab] = useState<CalibTab>('auto_sweep');
  const [sweepIndex, setSweepIndex] = useState(0);
  const [autoAdvanceSec, setAutoAdvanceSec] = useState<number>(0); // 0 = manual, 1.5/2.5/4.0 = auto
  const [skipAlreadyMapped, setSkipAlreadyMapped] = useState(true);
  const [pulseColorIdx, setPulseColorIdx] = useState(0);
  const [lastDetectedKey, setLastDetectedKey] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{ keyId: string; prevLed?: number; sweptIdx: number }>>([]);

  // Key-by-key state
  const [walkIdx, setWalkIdx] = useState(0);
  const [manualLedInput, setManualLedInput] = useState('');
  const [reverseLookupIdx, setReverseLookupIdx] = useState('');

  const lastKeypressTimeRef = useRef<number>(0);
  const importRef = useRef<HTMLInputElement | null>(null);

  const verifiedSet = useMemo(() => new Set(verifiedLedKeys), [verifiedLedKeys]);
  const blankSet = useMemo(() => new Set(blankLedIndices), [blankLedIndices]);
  const collisionKeySet = useMemo(() => {
    const s = new Set<string>();
    ledCollisions.forEach((c) => c.keys.forEach((k) => s.add(k)));
    return s;
  }, [ledCollisions]);

  const mappedLedSet = useMemo(() => new Set(Object.values(ledMapping)), [ledMapping]);
  const pulseColor = PULSE_COLORS[pulseColorIdx] ?? PULSE_COLORS[0];

  const nextAvailableSweepIndex = useCallback(
    (from: number) => {
      let cur = from;
      while (cur < 128) {
        if (!blankSet.has(cur) && (!skipAlreadyMapped || !mappedLedSet.has(cur))) {
          return cur;
        }
        cur++;
      }
      return Math.min(127, from);
    },
    [blankSet, skipAlreadyMapped, mappedLedSet]
  );

  const triggerPulse = useCallback(
    async (idx: number) => {
      if (connectionState !== 'connected') return;
      await testSingleLedPulse(idx, pulseColor.rgb);
    },
    [connectionState, testSingleLedPulse, pulseColor.rgb]
  );

  const mapCurrentSweepToKey = useCallback(
    (keyId: string) => {
      const prevLed = ledMapping[keyId];
      setKeyLedIndex(keyId, sweepIndex, true);
      setHistory((h) => [...h.slice(-40), { keyId, prevLed, sweptIdx: sweepIndex }]);
      setLastDetectedKey(`${GK37_KEY_MAP[keyId]?.label ?? keyId} → LED #${sweepIndex}`);
      const nextIdx = nextAvailableSweepIndex(sweepIndex + 1);
      setSweepIndex(nextIdx);
      void triggerPulse(nextIdx);
    },
    [ledMapping, setKeyLedIndex, sweepIndex, nextAvailableSweepIndex, triggerPulse]
  );

  // Hands-free Auto-Advance timer during Auto-Step Sweep
  useEffect(() => {
    if (!calibrationModalOpen || tab !== 'auto_sweep' || autoAdvanceSec <= 0) return;
    const timer = setInterval(() => {
      setSweepIndex((prev) => {
        const next = nextAvailableSweepIndex(prev + 1);
        void triggerPulse(next);
        return next;
      });
    }, autoAdvanceSec * 1000);
    return () => clearInterval(timer);
  }, [calibrationModalOpen, tab, autoAdvanceSec, nextAvailableSweepIndex, triggerPulse]);

  // Physical keypress auto-capture in Auto-Step Sweep (with 250ms debounce + repeat block)
  useEffect(() => {
    if (!calibrationModalOpen || tab !== 'auto_sweep') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
      if (e.repeat) return;
      if (e.key === 'Escape') return;

      const now = Date.now();
      if (now - lastKeypressTimeRef.current < 250) return;
      lastKeypressTimeRef.current = now;

      const gkKey = DOM_CODE_TO_GK37[e.code];
      if (!gkKey) return;
      e.preventDefault();
      mapCurrentSweepToKey(gkKey);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [calibrationModalOpen, tab, mapCurrentSweepToKey]);

  if (!calibrationModalOpen) return null;

  const currentWalkKey = GK37_KEYS[walkIdx] ?? GK37_KEYS[0];

  // Build color-coded visual map for the embedded mini-keyboard
  const statusKeyColors: Record<string, string> = {};
  for (const k of GK37_KEYS) {
    if (tab === 'key_by_key' && k.keyId === currentWalkKey.keyId) {
      statusKeyColors[k.keyId] = '#FACC15'; // Yellow target beacon
    } else if (collisionKeySet.has(k.keyId)) {
      statusKeyColors[k.keyId] = '#F43F5E'; // Red collision
    } else if (verifiedSet.has(k.keyId)) {
      statusKeyColors[k.keyId] = '#10B981'; // Emerald verified
    } else if (Object.prototype.hasOwnProperty.call(ledMapping, k.keyId)) {
      statusKeyColors[k.keyId] = '#F59E0B'; // Amber predicted / template unverified
    } else {
      statusKeyColors[k.keyId] = '#182032'; // Slate unmapped
    }
  }

  const handleMiniBoardClick = (keyId: string) => {
    if (tab === 'auto_sweep') {
      mapCurrentSweepToKey(keyId);
      return;
    }
    if (tab === 'key_by_key') {
      const idx = GK37_KEYS.findIndex((k) => k.keyId === keyId);
      if (idx >= 0) {
        setWalkIdx(idx);
        setManualLedInput(ledMapping[keyId] !== undefined ? String(ledMapping[keyId]) : '');
      }
      if (ledMapping[keyId] !== undefined) {
        void triggerPulse(ledMapping[keyId]);
      }
      return;
    }
    // In smart_predict or template_tools: clicking a mapped key pulses it and marks it verified!
    const mapped = ledMapping[keyId];
    if (mapped !== undefined) {
      void triggerPulse(mapped);
      markLedKeyVerified(keyId);
      notify(`Pulsed ${GK37_KEY_MAP[keyId]?.label ?? keyId} (LED #${mapped}) & marked Verified.`, 'success');
    } else {
      notify(`${GK37_KEY_MAP[keyId]?.label ?? keyId} is unmapped. Switch to Auto-Step Sweep or Key-by-Key to map it.`, 'info');
    }
  };

  const handleUndoSweep = () => {
    const last = history[history.length - 1];
    if (!last) return;
    if (last.prevLed !== undefined) setKeyLedIndex(last.keyId, last.prevLed, true);
    else clearKeyLedIndex(last.keyId);
    setSweepIndex(last.sweptIdx);
    setHistory((h) => h.slice(0, -1));
  };

  const stageRainbowVerifyTest = () => {
    const rowColors = ['#FF1744', '#FF9100', '#FACC15', '#00FF41', '#00E5FF', '#A855F7'];
    const perKey: Record<string, string> = {};
    for (const k of GK37_KEYS) {
      if (ledMapping[k.keyId] !== undefined) {
        perKey[k.keyId] = rowColors[k.row % rowColors.length];
      }
    }
    updateStaged({
      mode: 'per_key',
      perKey,
      activeThemeName: 'Calibration Row Verify',
    });
    notify('Staged 6-Row Rainbow Verification Map. Click Apply to visually check every row on your GK-37!', 'success');
  };

  const exportCalibration = () => {
    const blob = new Blob([JSON.stringify({ version: 1, calibrated: ledMapping, verifiedKeys: verifiedLedKeys }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gk37-led-mapping.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCalibration = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      notify('Invalid LED calibration JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const reverseFoundKey =
    reverseLookupIdx.trim() !== ''
      ? Object.entries(ledMapping).find(([, idx]) => idx === Number(reverseLookupIdx))?.[0] ?? null
      : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
      <div className="studio-panel flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden border-slate-700/90">
        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-slate-800 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <Crosshair className="h-4 w-4 text-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">Smart LED Calibration Studio</h2>
              <p className="text-[10px] text-slate-400">
                {calibrationStats.mappedCount}/87 mapped ({calibrationStats.percentComplete}%) •{' '}
                <span className="text-emerald-400">{calibrationStats.verifiedCount} verified</span> •{' '}
                <span className="text-amber-300">{calibrationStats.predictedCount} predicted</span> •{' '}
                <span className="text-slate-500">{calibrationStats.blankCount} blank slots</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {connectionState !== 'connected' && (
              <button
                type="button"
                onClick={() => setDeviceModalOpen(true)}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-300"
              >
                Connect GK-37 for Live Pulse
              </button>
            )}
            <button
              type="button"
              onClick={() => setCalibrationModalOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-obsidian-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress bar + Tabs */}
        <div className="flex flex-shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-obsidian-950/60 px-4 py-2">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'auto_sweep', label: '1. Auto-Step Sweep (0–127)', icon: Zap },
              { id: 'smart_predict', label: '2. Smart Row Auto-Predict', icon: Wand2 },
              { id: 'key_by_key', label: '3. Key-by-Key Walk', icon: Keyboard },
              { id: 'template_tools', label: '4. Template & Tools', icon: Sparkles },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as CalibTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  tab === id
                    ? 'bg-accent text-obsidian-950'
                    : 'border border-slate-800 bg-obsidian-900 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3 w-3" /> {label}
              </button>
            ))}
          </div>

          {/* Pulse Color Picker */}
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <span>Pulse:</span>
            {PULSE_COLORS.map((pc, idx) => (
              <button
                key={pc.label}
                type="button"
                onClick={() => setPulseColorIdx(idx)}
                title={`Pulse Color: ${pc.label}`}
                className={`h-4 w-4 rounded-full border ${
                  pulseColorIdx === idx ? 'border-white ring-1 ring-accent' : 'border-slate-700'
                }`}
                style={{ backgroundColor: pc.hex }}
              />
            ))}
          </div>
        </div>

        {/* Collision Warning Bar */}
        {ledCollisions.length > 0 && (
          <div className="flex flex-shrink-0 items-center justify-between gap-2 bg-rose-500/15 px-4 py-1.5 text-[11px] text-rose-200">
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              {ledCollisions.length} duplicate LED index collision(s) detected (
              {ledCollisions.map((c) => `#${c.ledIndex}: ${c.keys.join('+')}`).join(', ')}).
            </span>
            <button
              type="button"
              onClick={resolveLedCollisions}
              className="rounded-md bg-rose-500 px-2.5 py-0.5 text-[10px] font-bold text-white hover:bg-rose-400"
            >
              Auto-Resolve Collisions
            </button>
          </div>
        )}

        {/* Embedded Interactive 87-Key Calibration Status Map */}
        <div className="flex-shrink-0 border-b border-slate-800/80 px-4 py-2">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Verified ({calibrationStats.verifiedCount})
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Predicted ({calibrationStats.predictedCount})
              </span>
              <span className="flex items-center gap-1 text-slate-400">
                <span className="h-2 w-2 rounded-full bg-slate-600" /> Unmapped ({calibrationStats.unmappedCount})
              </span>
              {ledCollisions.length > 0 && (
                <span className="flex items-center gap-1 text-rose-300">
                  <span className="h-2 w-2 rounded-full bg-rose-500" /> Collision
                </span>
              )}
            </div>
            <span className="text-slate-400">
              {tab === 'auto_sweep'
                ? 'Press the lit physical key on your GK-37 (or click it below) to map it!'
                : tab === 'smart_predict'
                ? 'Click any amber predicted key below to Test Pulse & mark Verified.'
                : 'Click any key to select or pulse its mapped LED.'}
            </span>
          </div>

          <KeyboardCanvas
            keyColors={statusKeyColors}
            interactionMode="calibrate"
            onCalibrateKey={handleMiniBoardClick}
            ledMapping={ledMapping}
            showCalibrationBadges={true}
            highContrast={true}
            compact={true}
            maxHeightClass="max-h-[168px]"
          />
        </div>

        {/* Active Tab Controls */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {tab === 'auto_sweep' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-7">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">Active Hardware LED Index</div>
                    <div className="font-mono text-2xl font-extrabold text-accent">
                      LED #{sweepIndex}{' '}
                      <span className="text-xs font-normal text-slate-500">/ 127</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void triggerPulse(sweepIndex)}
                      className="studio-btn-accent px-3 py-1.5 text-xs"
                    >
                      <Zap className="h-3.5 w-3.5" /> Pulse #{sweepIndex}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        markBlankLedIndex(sweepIndex, true);
                        const next = nextAvailableSweepIndex(sweepIndex + 1);
                        setSweepIndex(next);
                        void triggerPulse(next);
                      }}
                      className="studio-btn px-2.5 py-1.5 text-xs"
                      title="Mark this LED index as having no physical key and skip"
                    >
                      <SkipForward className="h-3.5 w-3.5 text-amber-300" /> Skip Blank
                    </button>
                    <button
                      type="button"
                      onClick={handleUndoSweep}
                      disabled={history.length === 0}
                      className="studio-btn px-2.5 py-1.5 text-xs"
                      title="Undo last mapped key"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 text-slate-300">
                    Jump to Index:
                    <input
                      type="number"
                      min={0}
                      max={127}
                      value={sweepIndex}
                      onChange={(e) => setSweepIndex(Math.max(0, Math.min(127, Number(e.target.value) || 0)))}
                      className="studio-input w-16 py-0.5 font-mono text-xs"
                    />
                  </label>

                  <label className="flex items-center gap-1.5 text-slate-300">
                    <input
                      type="checkbox"
                      checked={skipAlreadyMapped}
                      onChange={(e) => setSkipAlreadyMapped(e.target.checked)}
                      className="accent-[rgb(var(--accent-rgb))]"
                    />
                    Auto-skip mapped indices
                  </label>
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span>Hands-Free Auto-Advance</span>
                    {autoAdvanceSec > 0 ? (
                      <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                        <Play className="h-3 w-3" /> Running ({autoAdvanceSec}s)
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Pause className="h-3 w-3" /> Manual
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {[
                      { label: 'Off', val: 0 },
                      { label: '1.5s', val: 1.5 },
                      { label: '2.5s', val: 2.5 },
                      { label: '4.0s', val: 4.0 },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setAutoAdvanceSec(opt.val)}
                        className={`rounded-lg py-1 font-semibold ${
                          autoAdvanceSec === opt.val
                            ? 'bg-accent text-obsidian-950'
                            : 'bg-obsidian-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2 rounded-lg border border-slate-800 bg-obsidian-900 px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
                  Last captured: <strong className="text-emerald-300">{lastDetectedKey ?? 'Waiting for keypress...'}</strong>
                </div>
              </div>
            </div>
          )}

          {tab === 'smart_predict' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="space-y-2.5 rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-7">
                <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Wand2 className="h-3.5 w-3.5 text-accent" /> Smart Row-Stride Auto-Calibrate
                </h3>
                <p className="text-[11px] leading-relaxed text-slate-400">
                  Calibrate just <strong className="text-white">2 anchor keys in a row</strong> (for example <code className="text-accent">Q</code> and <code className="text-accent">W</code>) in Auto-Step Sweep, then click Auto-Predict below. FireflyCtrl calculates the exact matrix stride and fills the rest of the row as <span className="text-amber-300">Predicted</span>—click any amber key above to pulse & verify!
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(ROW_LABELS).map(([rowIdx, label]) => (
                    <button
                      key={rowIdx}
                      type="button"
                      onClick={() => predictRowLedMapping(Number(rowIdx))}
                      className="studio-btn px-2.5 py-1 text-[11px]"
                    >
                      Predict {label.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-5">
                <button
                  type="button"
                  onClick={predictAllLedRows}
                  className="studio-btn-accent justify-center py-2 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Auto-Predict All 6 Anchored Rows
                </button>
                <button
                  type="button"
                  onClick={stageRainbowVerifyTest}
                  className="studio-btn justify-center py-1.5 text-xs"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Stage 6-Row Rainbow Verify Test
                </button>
                <button
                  type="button"
                  onClick={clearUnverifiedLedMappings}
                  className="studio-btn justify-center border-amber-500/30 py-1.5 text-xs text-amber-300"
                >
                  Clear Unverified Predictions Only
                </button>
              </div>
            </div>
          )}

          {tab === 'key_by_key' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-8">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">
                    Key {walkIdx + 1} of {GK37_KEYS.length}
                  </div>
                  <div className="text-lg font-extrabold text-amber-300">
                    {currentWalkKey.label}{' '}
                    <span className="font-mono text-xs text-slate-500">({currentWalkKey.keyId})</span>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const idx = Number(manualLedInput);
                    if (Number.isInteger(idx) && idx >= 0 && idx < 128) {
                      setKeyLedIndex(currentWalkKey.keyId, idx, true);
                      const nextIdx = (walkIdx + 1) % GK37_KEYS.length;
                      setWalkIdx(nextIdx);
                      setManualLedInput(
                        ledMapping[GK37_KEYS[nextIdx].keyId] !== undefined
                          ? String(ledMapping[GK37_KEYS[nextIdx].keyId])
                          : ''
                      );
                    }
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="number"
                    min={0}
                    max={127}
                    placeholder="LED 0-127"
                    value={manualLedInput}
                    onChange={(e) => setManualLedInput(e.target.value)}
                    className="studio-input w-24 font-mono text-xs"
                  />
                  <button type="submit" className="studio-btn-accent px-3 py-1.5 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Save & Next
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextUncal = GK37_KEYS.findIndex(
                        (k, i) => i > walkIdx && ledMapping[k.keyId] === undefined
                      );
                      const target = nextUncal >= 0 ? nextUncal : GK37_KEYS.findIndex((k) => ledMapping[k.keyId] === undefined);
                      if (target >= 0) {
                        setWalkIdx(target);
                        setManualLedInput('');
                      } else {
                        notify('All 87 keys are already mapped!', 'success');
                      }
                    }}
                    className="studio-btn px-2.5 py-1.5 text-xs"
                  >
                    Next Unmapped
                  </button>
                </form>
              </div>

              <div className="rounded-xl border border-slate-800 bg-obsidian-950 p-3 md:col-span-4">
                <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-white">
                  <Search className="h-3 w-3 text-accent" /> Reverse-Lookup LED Index
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={reverseLookupIdx}
                    onChange={(e) => setReverseLookupIdx(e.target.value)}
                    placeholder="Index 0-127"
                    className="studio-input w-24 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const n = Number(reverseLookupIdx);
                      if (Number.isInteger(n) && n >= 0 && n < 128) void triggerPulse(n);
                    }}
                    className="studio-btn px-2 py-1 text-[11px]"
                  >
                    <Zap className="h-3 w-3 text-accent" /> Pulse
                  </button>
                </div>
                <div className="mt-1.5 font-mono text-[10px] text-slate-400">
                  Mapped to:{' '}
                  <strong className="text-emerald-300">
                    {reverseFoundKey ? GK37_KEY_MAP[reverseFoundKey]?.label ?? reverseFoundKey : 'Unmapped'}
                  </strong>
                </div>
              </div>
            </div>
          )}

          {tab === 'template_tools' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-slate-800 bg-obsidian-950 p-3">
                <h3 className="text-xs font-bold text-white">Opt-In Holtek TKL Reference Template</h3>
                <p className="text-[11px] text-slate-400">
                  Loads a common 87-key Holtek TKL matrix as <span className="text-amber-300">unverified</span>. Never auto-applied—always click keys above to Test Pulse & confirm on your physical CB-GK-37.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={applyStandardLedTemplate}
                    className="studio-btn-accent px-3 py-1.5 text-xs"
                  >
                    Load Holtek TKL Template (87 keys)
                  </button>
                  <button
                    type="button"
                    onClick={stageRainbowVerifyTest}
                    className="studio-btn px-3 py-1.5 text-xs"
                  >
                    6-Row Rainbow Test
                  </button>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-obsidian-950 p-3">
                <h3 className="text-xs font-bold text-white">Backup, Import & Maintenance</h3>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={exportCalibration} className="studio-btn text-xs">
                    <Download className="h-3.5 w-3.5 text-accent" /> Export JSON
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept=".json"
                    onChange={(e) => void importCalibration(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    className="studio-btn text-xs"
                  >
                    <Upload className="h-3.5 w-3.5 text-accent" /> Import JSON
                  </button>
                  <button
                    type="button"
                    onClick={resetAllLedMappings}
                    className="studio-btn border-rose-500/30 text-xs text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Reset All
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
