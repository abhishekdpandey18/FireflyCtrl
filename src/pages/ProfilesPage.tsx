import type { FireflyProfile } from '../storage/db';
import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Star,
  Copy,
  Trash2,
  Download,
  Upload,
  Pencil,
  Check,
  Play,
  Search,
  Archive,
  FolderUp,
  ArrowUpDown,
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import {
  FullWorkspaceBackup,
  exportProfileToJson,
  importProfileFromJson,
} from '../storage/db';
import { MODE_LABELS } from '../hardware/protocol';
import { MiniKeyboardPreview } from '../components/MiniKeyboardPreview';
import { ConfirmDialog } from '../components/ConfirmDialog';

type SortMode = 'favorites' | 'name' | 'recent';

export const ProfilesPage: React.FC = () => {
  const {
    staged,
    profiles,
    activeProfileId,
    loadProfileToStage,
    applyToKeyboard,
    saveCurrentAsProfile,
    renameProfile,
    duplicateProfile,
    deleteProfile,
    toggleFavoriteProfile,
    importProfileObj,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    preferences,
    notify,
  } = useStudio();

  const [newName, setNewName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('favorites');
  const [typeFilter, setTypeFilter] = useState<'all' | 'favorite' | 'per_key' | 'effect'>('all');
  const [isDragging, setIsDragging] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<FireflyProfile | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = profiles.filter((p) => {
      if (typeFilter === 'favorite' && !p.favorite) return false;
      if (typeFilter === 'per_key' && p.mode !== 'per_key') return false;
      if (typeFilter === 'effect' && p.mode === 'per_key') return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        MODE_LABELS[p.mode].toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortMode === 'favorites') {
        if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      }
      if (sortMode === 'name') {
        return a.name.localeCompare(b.name);
      }
      return b.updatedAt - a.updatedAt;
    });
  }, [profiles, searchQuery, sortMode, typeFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      notify('Enter a profile name first.', 'warning');
      return;
    }
    await saveCurrentAsProfile(newName.trim());
    setNewName('');
  };

  const handleExport = (profile: (typeof profiles)[number]) => {
    const json = exportProfileToJson(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.firefly.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported "${profile.name}" as JSON.`, 'success');
  };

  const handleExportFullBackup = async () => {
    const backup = await exportWorkspaceBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fireflyctrl-workspace-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported full studio workspace backup JSON.', 'success');
  };

  const ingestJsonText = async (text: string) => {
    try {
      const raw = JSON.parse(text) as Partial<FullWorkspaceBackup>;
      if (raw && raw.schema === 'fireflyctrl-web-backup' && Array.isArray(raw.profiles)) {
        await restoreWorkspaceBackup(raw as FullWorkspaceBackup);
        return;
      }
      const parsed = importProfileFromJson(text);
      await importProfileObj(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import JSON file.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await ingestJsonText(await file.text());
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await ingestJsonText(await file.text());
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col gap-2.5 overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => void handleDrop(e)}
    >
      {/* Create & Import Bar */}
      <div className="studio-panel flex-shrink-0 space-y-2 p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={(e) => void handleCreate(e)} className="flex flex-1 flex-wrap items-center gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Save current lighting as new profile..."
              className="studio-input min-w-[220px] flex-1"
            />
            <button type="submit" className="studio-btn-accent text-xs">
              <Plus className="h-4 w-4" /> Save Current Theme
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="studio-btn text-xs"
            >
              <Upload className="h-3.5 w-3.5 text-accent" /> Import JSON
            </button>
            <button
              type="button"
              onClick={() => void handleExportFullBackup()}
              className="studio-btn text-xs"
              title="Export all profiles, animations, LED calibration & preferences"
            >
              <Archive className="h-3.5 w-3.5 text-accent" /> Full Backup
            </button>
          </div>
        </div>

        {/* Search, Sort & Drop Hint */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
          <div className="relative min-w-[200px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter saved profiles..."
              className="studio-input w-full pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="flex gap-1">
              {(
                [
                  ['all', 'All'],
                  ['favorite', '★ Fav'],
                  ['per_key', 'Per-Key'],
                  ['effect', 'HW FX'],
                ] as const
              ).map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTypeFilter(id)}
                  className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                    typeFilter === id
                      ? 'bg-accent text-obsidian-950'
                      : 'bg-obsidian-950 text-slate-400 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="studio-input py-1.5 text-xs"
            >
              <option value="favorites">Favourites First</option>
              <option value="recent">Recently Updated</option>
              <option value="name">Name (A–Z)</option>
            </select>
            <span className="font-mono text-[11px] text-slate-500">
              {visibleProfiles.length} saved
            </span>
          </div>
        </div>
      </div>

      {isDragging && (
        <div className="flex flex-shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-accent bg-accent/10 px-4 py-2 text-xs text-accent">
          <FolderUp className="h-4 w-4" />
          <span>Drop JSON profile or backup to import</span>
        </div>
      )}

      {/* Profiles Grid */}
      {visibleProfiles.length === 0 ? (
        <div className="studio-panel py-12 text-center text-xs text-slate-400">
          No profiles match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3 content-start">
          {visibleProfiles.map((prof) => {
            const isActive = prof.id === activeProfileId;
            const isRenaming = renamingId === prof.id;

            return (
              <div
                key={prof.id}
                className={`studio-panel-interactive flex flex-col justify-between p-3.5 ${
                  isActive ? 'border-accent/70 ring-1 ring-accent/35' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    {isRenaming ? (
                      <div className="flex flex-1 items-center gap-1.5">
                        <input
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              void renameProfile(prof.id, renameDraft);
                              setRenamingId(null);
                            }
                          }}
                          className="studio-input flex-1 py-1 text-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await renameProfile(prof.id, renameDraft);
                            setRenamingId(null);
                          }}
                          className="rounded-lg bg-accent p-1.5 text-obsidian-950"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div>
                        <h3 className="text-sm font-bold text-white">{prof.name}</h3>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {MODE_LABELS[prof.mode]} • {Math.round((prof.brightness / 63) * 100)}% • Speed{' '}
                          {prof.speed}/7
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => void toggleFavoriteProfile(prof.id)}
                      className="rounded-lg p-1 text-slate-400 hover:text-amber-300"
                      title="Toggle Favourite"
                    >
                      <Star
                        className={`h-4 w-4 ${prof.favorite ? 'fill-amber-300 text-amber-300' : ''}`}
                      />
                    </button>
                  </div>

                  {/* Live Animated Mini GK-37 Preview */}
                  <div className="mt-2.5">
                    <MiniKeyboardPreview
                      mode={prof.mode}
                      brightness={prof.brightness}
                      speed={prof.speed}
                      direction={prof.direction}
                      colorSlot={prof.colorSlot}
                      palette={prof.palette}
                      perKey={prof.perKey}
                      reducedMotion={preferences.reducedMotion}
                      height={84}
                    />
                  </div>

                  {/* Palette strip */}
                  <div className="mt-2 flex gap-1">
                    {prof.palette.map((hx, idx) => (
                      <span
                        key={`${hx}_${idx}`}
                        className="h-2 flex-1 rounded-sm border border-white/10"
                        style={{ backgroundColor: hx }}
                      />
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => loadProfileToStage(prof)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        isActive
                          ? 'bg-accent text-obsidian-950'
                          : 'border border-white/10 bg-[#161c2a] text-slate-100 hover:border-accent/60'
                      }`}
                    >
                      <Play className="h-3 w-3" />
                      {isActive ? 'Staged' : 'Stage'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        loadProfileToStage(prof);
                        void applyToKeyboard(false, {
                          mode: prof.type === 'per_key' ? 'per_key' : prof.mode,
                          brightness: prof.brightness,
                          speed: prof.speed,
                          direction: prof.direction,
                          colorSlot: prof.colorSlot,
                          customHex: prof.customHex,
                          palette: [...prof.palette],
                          perKey: Object.keys(prof.perKey || {}).length > 0 ? { ...prof.perKey } : staged.perKey,
                          activeThemeName: prof.name,
                        });
                      }}
                      title="Load theme and immediately push to connected GK-37"
                      className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      Apply
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(prof.id);
                        setRenameDraft(prof.name);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
                      title="Rename"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateProfile(prof.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport(prof)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-obsidian-800 hover:text-white"
                      title="Export JSON"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(prof)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete profile "${deleteTarget?.name ?? ''}"?`}
        description="This permanently removes the saved profile from local IndexedDB storage. Export it to JSON first if you want a backup."
        confirmLabel="Delete Profile"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) void deleteProfile(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
