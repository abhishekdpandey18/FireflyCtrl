import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, Command, ArrowRight, Usb, Cpu, Crosshair, Send } from 'lucide-react';
import { NavSection, useStudio } from '../store/useStudioStore';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint?: string;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setNav,
    profiles,
    loadProfileToStage,
    connectWebHid,
    connectSimulated,
    applyToKeyboard,
    setCalibrationModalOpen,
    setShortcutsModalOpen,
  } = useStudio();

  const [query, setQuery] = useState('');

  const actions = useMemo<PaletteAction[]>(() => {
    const navItems: Array<[NavSection, string]> = [
      ['dashboard', 'Go to Dashboard'],
      ['keyboard', 'Go to Keyboard Studio'],
      ['lighting', 'Go to Lighting Studio'],
      ['animation', 'Go to Animation Studio'],
      ['effects', 'Go to Effects Library'],
      ['profiles', 'Go to Profiles & Themes'],
      ['settings', 'Go to Settings'],
    ];

    const list: PaletteAction[] = [
      ...navItems.map(([id, label]) => ({
        id: `nav_${id}`,
        group: 'Navigation',
        label,
        run: () => setNav(id),
      })),
      {
        id: 'act_apply',
        group: 'Hardware',
        label: 'Apply Staged Changes to Keyboard',
        hint: 'Ctrl+Enter',
        run: () => void applyToKeyboard(false),
      },
      {
        id: 'act_connect',
        group: 'Hardware',
        label: 'Connect Physical GK-37 via WebHID',
        run: () => void connectWebHid(),
      },
      {
        id: 'act_sim',
        group: 'Hardware',
        label: 'Connect Simulated GK-37 (Dry-Run)',
        run: () => void connectSimulated(),
      },
      {
        id: 'act_cal',
        group: 'Hardware',
        label: 'Open Guided LED Calibration Wizard',
        run: () => setCalibrationModalOpen(true),
      },
      {
        id: 'act_shortcuts',
        group: 'Help',
        label: 'View Keyboard Shortcuts Cheat Sheet',
        hint: '?',
        run: () => setShortcutsModalOpen(true),
      },
      ...profiles.map((p) => ({
        id: `prof_${p.id}`,
        group: 'Switch Profile',
        label: `Load Profile: ${p.name}`,
        hint: p.mode,
        run: () => loadProfileToStage(p),
      })),
    ];

    const q = query.trim().toLowerCase();
    if (!q) return list.slice(0, 14);
    return list.filter(
      (a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q)
    );
  }, [
    query,
    profiles,
    setNav,
    loadProfileToStage,
    connectWebHid,
    connectSimulated,
    applyToKeyboard,
    setCalibrationModalOpen,
    setShortcutsModalOpen,
  ]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
          onClick={() => setCommandPaletteOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            className="studio-panel w-full max-w-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
              <Search className="h-4 w-4 text-accent" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search profiles, pages, calibration, or hardware actions..."
                className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
              />
              <kbd className="rounded border border-slate-700 bg-obsidian-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {actions.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No matching commands or profiles.
                </div>
              ) : (
                actions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      act.run();
                      setCommandPaletteOpen(false);
                      setQuery('');
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition hover:bg-accent/15 hover:text-white"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="rounded bg-obsidian-950 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
                        {act.group}
                      </span>
                      <span className="font-medium text-slate-200">{act.label}</span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-500">
                      {act.hint && <span className="font-mono text-[10px]">{act.hint}</span>}
                      {act.id === 'act_connect' ? (
                        <Usb className="h-3.5 w-3.5 text-accent" />
                      ) : act.id === 'act_sim' ? (
                        <Cpu className="h-3.5 w-3.5 text-amber-400" />
                      ) : act.id === 'act_cal' ? (
                        <Crosshair className="h-3.5 w-3.5 text-accent" />
                      ) : act.id === 'act_apply' ? (
                        <Send className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5" />
                      )}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-slate-800 bg-obsidian-950/70 px-4 py-2 text-[10px] text-slate-500">
              <span className="flex items-center gap-1">
                <Command className="h-3 w-3" /> Quick Command Palette
              </span>
              <span>Tip: Press Ctrl+K anytime</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
