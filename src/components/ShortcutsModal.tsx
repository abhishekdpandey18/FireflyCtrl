import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Keyboard, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], desc: 'Open Quick Command Palette (switch profiles, jump pages)' },
  { keys: ['Ctrl', 'Enter'], desc: 'Apply staged lighting to connected keyboard' },
  { keys: ['Ctrl', 'Z'], desc: 'Undo last lighting / per-key edit (up to 50 steps)' },
  { keys: ['Ctrl', 'Y'], desc: 'Redo undone edit' },
  { keys: ['?'], desc: 'Toggle this Keyboard Shortcuts Cheat Sheet' },
  { keys: ['Ctrl', 'Click'], desc: 'Toggle individual keys in multi-selection' },
  { keys: ['Shift', 'Click'], desc: 'Range-select keys on the GK-37 canvas' },
  { keys: ['Drag'], desc: 'Marquee box-select keys in Select mode or paint continuously' },
  { keys: ['Esc'], desc: 'Close active modal or dialog' },
];

export const ShortcutsModal: React.FC = () => {
  const { shortcutsModalOpen, setShortcutsModalOpen } = useStudio();

  return (
    <AnimatePresence>
      {shortcutsModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShortcutsModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="studio-panel w-full max-w-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Keyboard className="h-4 w-4 text-accent" />
                Keyboard Shortcuts & Controls
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-obsidian-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {SHORTCUTS.map((s, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-obsidian-950/70 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-slate-300">{s.desc}</span>
                  <div className="flex flex-shrink-0 items-center gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="rounded-md border border-slate-700 bg-obsidian-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-accent"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
