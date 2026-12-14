import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Zap,
  Crosshair,
  ListChecks,
  Sparkles,
  SkipForward,
  CheckCircle2,
  AlertTriangle,
  Keyboard,
  RotateCcw,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { KeyboardCanvas } from './KeyboardCanvas';
import { GK37_KEYS, GK37_KEY_MAP } from '../keyboard/layout';
import { DOM_CODE_TO_GK37 } from '../utils/colorTools';

type WizardTab = 'sweep' | 'walk' | 'template';

export const CalibrationWizardModal: React.FC = () => {
  const {
    calibrationModalOpen,
    setCalibrationModalOpen,
    connectionState,
    ledMapping,
    ledCollisions,
    setKeyLedIndex,
    clearKeyLedIndex,
    resetAllLedMappings,
    applyStandardLedTemplate,
    testSingleLedPulse,
    flashStats,
    notify,
    setDeviceModalOpen,
  } = useStudio();

  const [tab, setTab] = useState<WizardTab>('sweep');
  // Auto-Step Hardware Index Sweep state (0..127)
  const [sweepIndex, setSweepIndex] = useState<number>(0);
  const [listenKeypress, setListenKeypress] = useState<boolean>(true);
  const [sweepHistory, setSweepHistory] = useState<Array<{ keyId: string; ledIdx: number }>>([]);

  // Key-by-Key Guided Walk state (0..86)
  const [walkPos, setWalkPos] = useState<number>(0);
  const [walkInput, setWalkInput] = useState<string>('0');

  const calibratedCount = Object.keys(ledMapping).length;
  const progressPct = Math.round((calibratedCount / GK37_KEYS.length) * 100);
  const walkKey = GK37_KEYS[walkPos] ?? GK37_KEYS[0];

  // Physical keypress auto-detect during Hardware Index Sweep!
  useEffect(() => {
    if (!calibrationModalOpen || tab !== 'sweep' || !listenKeypress) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const mappedKeyId = DOM_CODE_TO_GK37[e.code];
      if (!mappedKeyId) return;
      e.preventDefault();
      setKeyLedIndex(mappedKeyId, sweepIndex);
      setSweepHistory((prev) => [...prev, { keyId: mappedKeyId, ledIdx: sweepIndex }]);
      notify(`Auto-mapped physical key ${GK37_KEY_MAP[mappedKeyId]?.label ?? mappedKeyId} → LED #${sweepIndex}`, 'success');
      setSweepIndex((idx) => Math.min(127, idx + 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [calibrationModalOpen, tab, listenKeypress, sweepIndex, setKeyLedIndex, notify]);

  const handleSweepClickKey = (keyId: string) => {
    setKeyLedIndex(keyId, sweepIndex);
    setSweepHistory((prev) => [...prev, { keyId, ledIdx: sweepIndex }]);
    notify(`Mapped ${GK37_KEY_MAP[keyId]?.label ?? keyId} → LED #${sweepIndex}`, 'success');
    setSweepIndex((idx) => Math.min(127, idx + 1));
  };

  const handleSweepUndo = () => {
    const last = sweepHistory[sweepHistory.length - 1];
    if (!last) return;
    clearKeyLedIndex(last.keyId);
    setSweepHistory((prev) => prev.slice(0, -1));
    setSweepIndex(last.ledIdx);
  };

  const jumpToNextUncalibrated = () => {
    const idx = GK37_KEYS.findIndex((k, i) => i > walkPos && ledMapping[k.keyId] === undefined);
    const fallback = GK37_KEYS.findIndex((k) => ledMapping[k.keyId] === undefined);
    const target = idx >= 0 ? idx : fallback;
    if (target >= 0) {
      setWalkPos(target);
      setWalkInput(String(ledMapping[GK37_KEYS[target].keyId] ?? ''));
    } else {
      notify('All 87 keys are calibrated!', 'success');
    }
  };

  const handleSaveWalkKey = () => {
    const num = Number(walkInput);
    if (!Number.isInteger(num) || num < 0 || num > 127) {
      notify('Enter an integer LED index between 0 and 127.', 'error');
      return;
    }
    setKeyLedIndex(walkKey.keyId, num);
    const nextPos = Math.min(GK37_KEYS.length - 1, walkPos + 1);
    setWalkPos(nextPos);
    const nextExisting = ledMapping[GK37_KEYS[nextPos].keyId];
    setWalkInput(nextExisting !== undefined ? String(nextExisting) : String(Math.min(127, num + 1)));
  };

  // Visual preview colors for the wizard keyboard
  const wizardColors = useMemo(() => {
    const map: Record<string, string> = {};
    for (const k of GK37_KEYS) {
      const idx = ledMapping[k.keyId];
      if (tab === 'walk' && k.keyId === walkKey.keyId) {
        map[k.keyId] = '#FACC15'; // Pulsing target beacon
      } else if (idx !== undefined) {
        map[k.keyId] = idx === sweepIndex && tab === 'sweep' ? '#00E5FF' : '#10B981';
      } else {
        map[k.keyId] = '#182032';
      }
    }
    return map;
  }, [ledMapping, tab, walkKey.keyId, sweepIndex]);

  return (
    <AnimatePresence>
      {calibrationModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setCalibrationModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="studio-panel max-h-[92vh] w-full max-w-4xl overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Crosshair className="h-5 w-5 text-accent" />
                  Guided LED Calibration Wizard
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Calibrate your CB-GK-37 hardware LED indices (0..127) safely via auto-step keypress detection, key-by-key walk, or an opt-in reference template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCalibrationModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-obsidian-950 p-3.5">
              <div className="flex-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    Calibration Progress: {calibratedCount} / 87 keys ({progressPct}%)
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    FlashGuard: {flashStats.writesLastHour}/{flashStats.maxWritesPerHour}/hr
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${Math.max(2, progressPct)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={resetAllLedMappings}
                className="studio-btn border-rose-500/30 py-1.5 text-xs text-rose-300"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset All
              </button>
            </div>

            {/* Collision Warning */}
            {ledCollisions.length > 0 && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
                <div>
                  <strong>Duplicate LED Index Detected:</strong>{' '}
                  {ledCollisions
                    .map((c) => `LED #${c.ledIndex} (${c.keys.join(', ')})`)
                    .join(' • ')}
                </div>
              </div>
            )}

            {/* Mode Tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTab('sweep')}
                className={`studio-btn text-xs ${
                  tab === 'sweep' ? 'border-accent bg-accent/15 text-accent' : ''
                }`}
              >
                <Zap className="h-3.5 w-3.5" /> 1. Auto-Step Index Sweep (Keypress Detect)
              </button>
              <button
                type="button"
                onClick={() => setTab('walk')}
                className={`studio-btn text-xs ${
                  tab === 'walk' ? 'border-accent bg-accent/15 text-accent' : ''
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" /> 2. Key-by-Key Guided Walk
              </button>
              <button
                type="button"
                onClick={() => setTab('template')}
                className={`studio-btn text-xs ${
                  tab === 'template' ? 'border-accent bg-accent/15 text-accent' : ''
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" /> 3. Reference Template & Test Pulse
              </button>
            </div>

            {/* Tab 1: Auto-Step Hardware Index Sweep */}
            {tab === 'sweep' && (
              <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-obsidian-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">
                      Active Hardware LED Index:{' '}
                      <span className="font-mono text-accent">#{sweepIndex}</span> (0..127)
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Click <strong>Pulse LED #{sweepIndex}</strong>, then either{' '}
                      <strong>press the glowing physical key</strong> on your keyboard or click it on the board below.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (connectionState !== 'connected') {
                          setDeviceModalOpen(true);
                          return;
                        }
                        void testSingleLedPulse(sweepIndex);
                      }}
                      disabled={flashStats.secondsUntilNextWrite > 0}
                      className="studio-btn-accent py-1.5 text-xs"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      {flashStats.secondsUntilNextWrite > 0
                        ? `Wait ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                        : `Pulse LED #${sweepIndex}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSweepIndex((i) => Math.min(127, i + 1))}
                      className="studio-btn py-1.5 text-xs"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> Skip Blank
                    </button>
                    <button
                      type="button"
                      onClick={handleSweepUndo}
                      disabled={sweepHistory.length === 0}
                      className="studio-btn py-1.5 text-xs"
                    >
                      Undo
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={listenKeypress}
                      onChange={(e) => setListenKeypress(e.target.checked)}
                    />
                    <Keyboard className="h-3.5 w-3.5 text-accent" />
                    Auto-capture physical keypresses (press glowing key to map & advance)
                  </label>
                  <label className="flex items-center gap-2 text-slate-400">
                    Jump to index:
                    <input
                      type="number"
                      min={0}
                      max={127}
                      value={sweepIndex}
                      onChange={(e) =>
                        setSweepIndex(Math.max(0, Math.min(127, Number(e.target.value) || 0)))
                      }
                      className="studio-input w-20 py-1 font-mono text-xs"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Tab 2: Key-by-Key Guided Walk */}
            {tab === 'walk' && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-obsidian-950/70 p-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-amber-300">
                    Step {walkPos + 1} of 87 (Highlighted in Yellow Below)
                  </div>
                  <div className="mt-1 text-base font-bold text-white">
                    Target Key: <span className="font-mono text-accent">{walkKey.label}</span>{' '}
                    <span className="text-xs font-normal text-slate-400">({walkKey.keyId})</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={127}
                    value={walkInput}
                    onChange={(e) => setWalkInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveWalkKey()}
                    placeholder="LED 0..127"
                    className="studio-input w-28 font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSaveWalkKey}
                    className="studio-btn-accent py-1.5 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Save & Next
                  </button>
                  <button
                    type="button"
                    onClick={jumpToNextUncalibrated}
                    className="studio-btn py-1.5 text-xs"
                  >
                    Next Uncalibrated
                  </button>
                </div>
              </div>
            )}

            {/* Tab 3: Opt-in Reference Template & Single-Key Verification */}
            {tab === 'template' && (
              <div className="mt-4 space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/5 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-xl">
                    <div className="text-sm font-bold text-amber-200">
                      Standard Holtek 87-Key TKL Matrix Template (Opt-In)
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-amber-200/80">
                      FireflyCtrl never silently guesses LED indices. If you want a fast starting point instead of calibrating all 87 keys from scratch, you can explicitly load this Holtek TKL reference matrix and then click any key below to verify it with a single-LED hardware pulse.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={applyStandardLedTemplate}
                    className="studio-btn-accent py-2 text-xs"
                  >
                    <Sparkles className="h-4 w-4" /> Load Holtek TKL Template (87 Keys)
                  </button>
                </div>
              </div>
            )}

            {/* Interactive Calibration Keyboard */}
            <div className="mt-4">
              <KeyboardCanvas
                keyColors={wizardColors}
                interactionMode="calibrate"
                onCalibrateKey={(keyId) => {
                  if (tab === 'sweep') {
                    handleSweepClickKey(keyId);
                  } else if (tab === 'walk') {
                    const idx = GK37_KEYS.findIndex((k) => k.keyId === keyId);
                    if (idx >= 0) {
                      setWalkPos(idx);
                      setWalkInput(String(ledMapping[keyId] ?? ''));
                    }
                  } else {
                    const mapped = ledMapping[keyId];
                    if (mapped !== undefined) {
                      void testSingleLedPulse(mapped);
                      notify(`Testing ${keyId} at LED #${mapped}...`, 'info');
                    } else {
                      notify(`${keyId} is uncalibrated. Map it in Sweep or Walk mode.`, 'warning');
                    }
                  }
                }}
                ledMapping={ledMapping}
                showCalibrationBadges
                compact
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
