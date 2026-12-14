import React, { useRef, useState } from 'react';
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
} from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { exportProfileToJson, importProfileFromJson } from '../storage/db';
import { MODE_LABELS } from '../hardware/protocol';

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
    notify,
  } = useStudio();

  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = importProfileFromJson(text);
      await importProfileObj(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to import profile JSON.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-5">
      {/* Create & Import Bar */}
      <div className="studio-panel flex flex-wrap items-center justify-between gap-3 p-4">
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

        <div>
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
        </div>
      </div>

      {/* Profiles Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {profiles.map((prof) => {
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
    </div>
  );
};
