import React, { useState } from 'react';
import {
  Check,
  RotateCcw,
  Send,
  Usb,
  Loader2,
  Undo2,
  Redo2,
  HelpCircle,
  Dices,
  BookmarkPlus,
  Sun,
  SplitSquareHorizontal,
} from 'lucide-react';
import { NavSection, StagedLightingState, useStudio } from '../store/useStudioStore';
import { MODE_LABELS } from '../hardware/protocol';
import { getFlashGuardStatusView } from '../hardware/writeManager';

const PAGE_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  keyboard: 'Keyboard Studio',
  lighting: 'Lighting Studio',
  animation: 'Animation Studio',
  effects: 'Effects Library',
  profiles: 'Profiles & Themes',
  settings: 'Settings',
};

export const TopBar: React.FC = () => {
  const {
    nav,
    staged,
    applied,
    updateStaged,
    hasUnappliedChanges,
    isApplying,
    connectionState,
    isSimulated,
    flashStats,
    applyToKeyboard,
    revertStaged,
    undo,
    redo,
    canUndo,
    canRedo,
    undoCount,
    redoCount,
    setDeviceModalOpen,
    profiles,
    activeProfileId,
    loadProfileToStage,
    saveCurrentAsProfile,
    randomizeCohesiveTheme,
    setShortcutsModalOpen,
    notify,
  } = useStudio();

  // A/B Lighting Compare Slot
  const [slotA, setSlotA] = useState<StagedLightingState | null>(null);

  const handleABCompare = () => {
    if (!slotA) {
      setSlotA({
        ...staged,
        palette: [...staged.palette],
        perKey: { ...staged.perKey },
      });
      notify('Pinned current lighting to A/B Compare Slot. Edit freely, then click A↔B to swap.', 'info');
      return;
    }
    const prevCurrent: StagedLightingState = {
      ...staged,
      palette: [...staged.palette],
      perKey: { ...staged.perKey },
    };
    updateStaged(slotA);
    setSlotA(prevCurrent);
    notify('Swapped A ↔ B lighting comparison.', 'info');
  };

  const fgStatus = getFlashGuardStatusView({
    connectionState,
    isSimulated,
    hasUnappliedChanges,
    flashStats,
  });
  const isWriting = !isSimulated && flashStats.phase === 'writing';
  const isQueued = !isSimulated && flashStats.phase === 'queued';
  const brightnessPct = Math.round((staged.brightness / 63) * 100);

  return (
    <header className="flex h-12 flex-shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#0c1018]/95 px-4 backdrop-blur-md">
      {/* Left: Page Breadcrumb + Live Status */}
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="truncate text-[13px] font-bold tracking-tight text-white">
          {PAGE_TITLES[nav]}
        </h1>
        <span className="hidden h-3.5 w-px bg-white/10 sm:inline-block" />
        <div className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#080a10] px-2 py-0.5 text-[10.5px]">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              fgStatus.tone === 'rose'
                ? 'bg-rose-400'
                : fgStatus.tone === 'amber'
                ? 'animate-pulse bg-amber-400'
                : fgStatus.tone === 'accent'
                ? 'animate-pulse bg-accent'
                : fgStatus.tone === 'emerald'
                ? hasUnappliedChanges
                  ? 'bg-amber-400'
                  : 'bg-emerald-400'
                : 'bg-slate-500'
            }`}
          />
          <span className="font-medium text-slate-300">
            {connectionState !== 'connected'
              ? 'Local'
              : isWriting
              ? 'Syncing'
              : isQueued
              ? 'Queued'
              : hasUnappliedChanges
              ? 'Staged'
              : 'Synced'}
          </span>
        </div>
        <span className="hidden truncate text-[11px] text-slate-400 lg:inline">
          <strong className="font-medium text-slate-200">{staged.activeThemeName}</strong>
          <span className="mx-1.5 text-slate-600">•</span>
          <span className="text-accent">{MODE_LABELS[staged.mode]}</span>
        </span>
      </div>

      {/* Right: Global Quick Brightness + Tools + Apply */}
      <div className="flex flex-shrink-0 items-center gap-1.5">
        {/* Global Brightness Mini-Control */}
        <div
          className="hidden items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#080a10] px-2 py-1 2xl:flex"
          title="Global Brightness"
        >
          <Sun className="h-3 w-3 text-accent" />
          <input
            type="range"
            min={0}
            max={63}
            value={staged.brightness}
            onChange={(e) => updateStaged({ brightness: Number(e.target.value) }, false)}
            className="w-16"
          />
          <span className="tabular w-7 text-right font-mono text-[10px] text-slate-300">
            {brightnessPct}%
          </span>
        </div>

        {/* Undo / Redo */}
        <div className="studio-segment">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title={`Undo (Ctrl+Z) • ${undoCount} steps`}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-300 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <Undo2 className="h-3.5 w-3.5" />
            {undoCount > 0 && <span className="tabular font-mono text-[9.5px]">{undoCount}</span>}
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title={`Redo (Ctrl+Y) • ${redoCount} steps`}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-300 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
          >
            <Redo2 className="h-3.5 w-3.5" />
            {redoCount > 0 && <span className="tabular font-mono text-[9.5px]">{redoCount}</span>}
          </button>
        </div>

        {/* Profile Quick-Switcher */}
        <select
          value={activeProfileId ?? ''}
          onChange={(e) => {
            const found = profiles.find((p) => p.id === e.target.value);
            if (found) loadProfileToStage(found);
          }}
          title="Quick-Switch Saved Profile"
          className="studio-input hidden max-w-[140px] py-1 text-[11px] xl:block"
        >
          <option value="" disabled>
            Switch Profile...
          </option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.favorite ? '★ ' : ''}
              {p.name}
            </option>
          ))}
        </select>

        {/* A/B Compare Toggle */}
        <button
          type="button"
          onClick={handleABCompare}
          onContextMenu={(e) => {
            e.preventDefault();
            if (slotA) {
              setSlotA(null);
              notify('Cleared A/B Compare Slot.', 'info');
            }
          }}
          title={
            slotA
              ? 'Swap A ↔ B Lighting (Right-click to clear slot)'
              : 'Pin current lighting to A/B Compare Slot'
          }
          className={`studio-btn px-2 py-1 text-[11px] ${
            slotA ? 'border-accent/50 bg-accent/15 text-accent' : ''
          }`}
        >
          <SplitSquareHorizontal className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{slotA ? 'A↔B' : 'Pin A'}</span>
        </button>

        {/* Quick Save & Randomize */}
        <button
          type="button"
          onClick={() =>
            void saveCurrentAsProfile(
              `${staged.activeThemeName} (${new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })})`
            )
          }
          title="Quick-Save Current Lighting as Profile"
          className="studio-btn px-2 py-1 text-xs"
        >
          <BookmarkPlus className="h-3.5 w-3.5 text-accent" />
        </button>

        <button
          type="button"
          onClick={randomizeCohesiveTheme}
          title="Generate Cohesive Random Theme"
          className="studio-btn px-2 py-1 text-xs"
        >
          <Dices className="h-3.5 w-3.5 text-accent" />
        </button>

        <button
          type="button"
          onClick={() => setShortcutsModalOpen(true)}
          title="Keyboard Shortcuts (?)"
          className="studio-btn px-2 py-1 text-xs"
        >
          <HelpCircle className="h-3.5 w-3.5 text-slate-400" />
        </button>

        {connectionState !== 'connected' && (
          <button
            type="button"
            onClick={() => setDeviceModalOpen(true)}
            className="studio-btn border-accent/40 px-2.5 py-1 text-xs text-accent hover:bg-accent/10"
          >
            <Usb className="h-3.5 w-3.5" />
            <span>Connect</span>
          </button>
        )}

        {applied && hasUnappliedChanges && (
          <button
            type="button"
            onClick={revertStaged}
            className="studio-btn px-2.5 py-1 text-xs text-slate-300"
            title="Revert to last applied hardware state"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Revert</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void applyToKeyboard(false)}
          disabled={isWriting || (isApplying && !isQueued && isSimulated)}
          title="Apply final configuration to keyboard (Ctrl+Enter)"
          className="studio-btn-accent relative overflow-hidden px-3 py-1 text-xs"
        >
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {isWriting || (isApplying && !isQueued) ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isQueued ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasUnappliedChanges || connectionState !== 'connected' ? (
              <Send className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span className="tabular">
              {isWriting
                ? 'Syncing...'
                : isQueued
                ? `Queued ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                : connectionState === 'connected' && !hasUnappliedChanges
                ? 'Synced'
                : 'Apply'}
            </span>
          </span>
        </button>
      </div>
    </header>
  );
};
