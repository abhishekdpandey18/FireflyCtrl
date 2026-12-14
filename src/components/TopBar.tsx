import React from 'react';
import { Check, RotateCcw, Send, Usb, AlertTriangle, Loader2 } from 'lucide-react';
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
    setDeviceModalOpen,
  } = useStudio();

  const cooldownActive = flashStats.secondsUntilNextWrite > 0;

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-obsidian-900/75 px-6 py-3.5 backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-full border border-slate-700/80 bg-obsidian-950 px-3 py-1 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              hasUnappliedChanges ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          <span className="font-medium text-slate-300">
            {hasUnappliedChanges ? 'Staged Preview (Unsynced)' : 'Synced with Hardware'}
          </span>
        </div>
        <span className="hidden text-xs text-slate-400 sm:inline">
          Theme: <strong className="text-slate-200">{staged.activeThemeName}</strong> • Mode:{' '}
          <strong className="text-accent">{MODE_LABELS[staged.mode]}</strong>
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        {connectionState !== 'connected' && (
          <button
            type="button"
            onClick={() => setDeviceModalOpen(true)}
            className="studio-btn border-accent/40 text-accent hover:bg-accent/10"
          >
            <Usb className="h-4 w-4" />
            <span>Connect Keyboard</span>
          </button>
        )}

        {applied && hasUnappliedChanges && (
          <button
            type="button"
            onClick={revertStaged}
            className="studio-btn text-slate-300"
            title="Revert to last applied hardware state"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">Revert</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => void applyToKeyboard(false)}
          disabled={isApplying || cooldownActive}
          className="studio-btn-accent"
        >
          {isApplying ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : cooldownActive ? (
            <AlertTriangle className="h-4 w-4" />
          ) : hasUnappliedChanges ? (
            <Send className="h-4 w-4" />
          ) : (
            <Check className="h-4 w-4" />
          )}
          <span>
            {isApplying
              ? 'Applying...'
              : cooldownActive
              ? `Cooldown ${flashStats.secondsUntilNextWrite.toFixed(1)}s`
              : 'Apply to Keyboard'}
          </span>
        </button>
      </div>
    </header>
  );
};
