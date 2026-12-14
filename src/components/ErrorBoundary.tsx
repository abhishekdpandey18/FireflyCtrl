import React from 'react';
import { AlertTriangle, RotateCcw, Download } from 'lucide-react';
import { fireflyDb } from '../storage/db';
import { APP_FULL_TITLE } from '../version';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, errorMessage: '' };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected runtime error in FireflyCtrl Web.',
    };
  }

  public componentDidCatch(error: Error): void {
    console.error('[FireflyCtrl Web ErrorBoundary]', error);
  }

  private handleEmergencyBackup = async () => {
    try {
      const backup = await fireflyDb.exportFullBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fireflyctrl-emergency-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore if IndexedDB is unavailable
    }
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex h-screen w-screen items-center justify-center bg-obsidian-950 p-6 text-slate-100">
        <div className="studio-panel max-w-md space-y-4 border-rose-500/40 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white">{APP_FULL_TITLE} Recovered from an Error</h1>
            <p className="mt-1.5 rounded-lg bg-obsidian-950 p-2.5 font-mono text-[11px] text-rose-300">
              {this.state.errorMessage}
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Your saved profiles and LED calibration in IndexedDB are safe. You can recover the studio or download an emergency backup below.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="studio-btn-accent text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Recover Studio
            </button>
            <button
              type="button"
              onClick={() => void this.handleEmergencyBackup()}
              className="studio-btn text-xs"
            >
              <Download className="h-3.5 w-3.5 text-accent" /> Emergency Backup
            </button>
          </div>
        </div>
      </div>
    );
  }
}
