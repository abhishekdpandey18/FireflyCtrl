import React from 'react';
import {
  Check,
  RotateCcw,
  Send,
  Usb,
  Loader2,
  Undo2,
  Redo2,
  HelpCircle,
  Search,
  Dices,
  BookmarkPlus,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { MODE_LABELS } from '../hardware/protocol';

export const TopBar: React.FC = () => {
  const {
    staged,
    applied,
    hasUnappliedChanges,
    isApplying,
    connectionState,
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
    setCommandPaletteOpen,
    setShortcutsModalOpen,
  } = useStudio();

  const cooldownActive = flashStats.secondsUntilNextWrite > 0;
  const cooldownPct = cooldownActive
    ? Math.max(0, Math.min(100, (flashStats.secondsUntilNextWrite / flashStats.minIntervalSec) * 100))
    : 0;

  return (
    <header className="flex flex-shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 bg-obsidian-900/80 px-4 py-2 backdrop-blur-md">
      <div className="flex items-center gap-2.5 overflow-hidden">
        <div className="flex flex-shrink-0 items-center gap-1.5 rounded-full border border-slate-700/80 bg-obsidian-950 px-2.5 py-0.5 text-[11px]">
          <span
            className={`h-2 w-2 rounded-full ${
              hasUnappliedChanges ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          <span className="font-medium text-slate-300">
            {hasUnappliedChanges ? 'Unsaved' : 'Synced'}
          </span>
        </div>
        <span className="hidden truncate text-xs text-slate-400 md:inline">
          Theme: <strong className="text-slate-200">{staged.activeThemeName}</strong> • Mode:{' '}
          <strong className="text-accent">{MODE_LABELS[staged.mode]}</strong>
        </span>
      </div>

      <div className="flex flex-shrink-0 items-center gap-1.5">
        {/* Undo / Redo */}
        <div className="flex items-center rounded-lg border border-slate-800 bg-obsidian-950 p-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title={`Undo (Ctrl+Z) • ${undoCount} steps`}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-300 transition hover:bg-obsidian-800 hover:text-white disabled:opacity-35"
          >
            <Undo2 className="h-3.5 w-3.5" />
            {undoCount > 0 && <span className="font-mono text-[10px]">{undoCount}</span>}
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title={`Redo (Ctrl+Y) • ${redoCount} steps`}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-slate-300 transition hover:bg-obsidian-800 hover:text-white disabled:opacity-35"
          >
            <Redo2 className="h-3.5 w-3.5" />
            {redoCount > 0 && <span className="font-mono text-[10px]">{redoCount}</span>}
          </button>
        </div>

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
              {p.favorite ? '★ ' : ''}{p.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void saveCurrentAsProfile(`${staged.activeThemeName} (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`)}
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
          onClick={() => setCommandPaletteOpen(true)}
          title="Command Palette (Ctrl+K)"
          className="studio-btn px-2 py-1 text-xs"
        >
          <Search className="h-3.5 w-3.5 text-accent" />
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
          disabled={isApplying || cooldownActive}
          title="Apply staged configuration to keyboard (Ctrl+Enter)"
          className="studio-btn-accent relative overflow-hidden px-3 py-1 text-xs"
        >
          {cooldownActive && (
            <span
              className="absolute inset-y-0 left-0 bg-obsidian-950/35 transition-all"
              style={{ width: `${cooldownPct}%` }}
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {isApplying ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasUnappliedChanges ? (
              <Send className="h-3.5 w-3.5" />
            ) : (
              <Check className="h-3.5 w-3.5" />
            )}
            <span>
              {isApplying
                ? 'Applying...'
                : cooldownActive
                ? `Wait ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
                : 'Apply'}
            </span>
          </span>
        </button>
      </div>
    </header>
  );
};
