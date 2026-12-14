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

type SortMode = 'favorites' | 'name' | 'recent';

export const ProfilesPage: React.FC = () => {
  const {
    profiles,
    activeProfileId,
    loadProfileToStage,
    saveCurrentAsProfile,
    renameProfile,
    duplicateProfile,
    deleteProfile,
    toggleFavoriteProfile,
    importProfileObj,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    notify,
  } = useStudio();

  const [newName, setNewName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('favorites');
  const [isDragging, setIsDragging] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const visibleProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = profiles.filter((p) => {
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
  }, [profiles, searchQuery, sortMode]);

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
      className="space-y-5"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => void handleDrop(e)}
    >
      {/* Create & Import Bar */}
      <div className="studio-panel space-y-3 p-4">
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

          <div className="flex items-center gap-2 text-xs">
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

      {/* Drag & Drop Import Banner */}
      <div
        className={`flex items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-3 text-xs transition ${
          isDragging
            ? 'border-accent bg-accent/10 text-accent'
            : 'border-slate-800 bg-obsidian-900/40 text-slate-400'
        }`}
      >
        <FolderUp className="h-4 w-4" />
        <span>
          {isDragging
            ? 'Drop your .firefly.json profile or workspace backup to import'
            : 'Tip: Drag & drop any .firefly.json profile or full workspace backup anywhere on this page.'}
        </span>
      </div>

      {/* Profiles Grid */}
      {visibleProfiles.length === 0 ? (
        <div className="studio-panel py-12 text-center text-xs text-slate-400">
          No profiles match &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleProfiles.map((prof) => {
            const isActive = prof.id === activeProfileId;
            const isRenaming = renamingId === prof.id;

            return (
              <div
                key={prof.id}
                className={`studio-panel flex flex-col justify-between p-4 transition ${
                  isActive ? 'border-accent/70 ring-1 ring-accent/40' : 'hover:border-slate-700'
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

                  {/* Palette strip */}
                  <div className="mt-3 flex gap-1.5">
                    {prof.palette.map((hx, idx) => (
                      <span
                        key={`${hx}_${idx}`}
                        className="h-4 flex-1 rounded border border-white/10"
                        style={{ backgroundColor: hx }}
                      />
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                  <button
                    type="button"
                    onClick={() => loadProfileToStage(prof)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-accent text-obsidian-950'
                        : 'bg-obsidian-800 text-slate-100 hover:bg-accent hover:text-obsidian-950'
                    }`}
                  >
                    <Play className="h-3 w-3" />
                    {isActive ? 'Loaded' : 'Load Profile'}
                  </button>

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
                      onClick={() => void deleteProfile(prof.id)}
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
    </div>
  );
};
