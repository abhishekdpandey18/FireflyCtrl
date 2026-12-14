import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Usb, Palette, Crosshair, ShieldCheck, ArrowRight, Cpu, X } from 'lucide-react';
import { useStudio } from '../store/useStudioStore';
import { APP_FULL_TITLE } from '../version';

const STEPS = [
  {
    title: 'Welcome to {APP_FULL_TITLE}',
    desc: 'Customize your Cosmic Byte Firefly CB-GK-37 directly in your browser using WebHID — no Python, desktop apps, or cloud servers required.',
    icon: Usb,
  },
  {
    title: 'Preview Locally with Zero Flash Wear',
    desc: 'Every colour pick, per-key brush stroke, and animation preview runs smoothly in your browser with 0 USB writes. Your keyboard flash is only written when you click Apply.',
    icon: ShieldCheck,
  },
  {
    title: 'Paint Keys & Calibrate LEDs Easily',
    desc: 'Use the Interactive Keyboard Studio with Mirror Paint, Flood Fill, Eyedropper, 36 art designs, and the Guided LED Calibration Wizard (including physical keypress auto-detection).',
    icon: Crosshair,
  },
  {
    title: 'Save Unlimited Themes Offline',
    desc: 'Profiles, animation timelines, palettes, and LED calibrations persist automatically in IndexedDB. Press Ctrl+K anytime to switch profiles or jump anywhere.',
    icon: Palette,
  },
];

export const OnboardingModal: React.FC = () => {
  const { preferences, updatePreferences, connectSimulated, setDeviceModalOpen } = useStudio();
  const [step, setStep] = useState(0);

  if (preferences.onboardingCompleted) return null;

  const current = STEPS[step];
  const Icon = current.icon;

  const finish = () => updatePreferences({ onboardingCompleted: true });

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          className="studio-panel w-full max-w-md p-6"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold text-accent">
              QUICK START • {step + 1} / {STEPS.length}
            </span>
            <button
              type="button"
              onClick={finish}
              className="rounded-lg p-1 text-slate-500 hover:bg-obsidian-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent ring-1 ring-accent/40 shadow-glow">
            <Icon className="h-6 w-6" />
          </div>

          <h2 className="mt-4 text-lg font-bold text-white">{current.title}</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{current.desc}</p>

          {/* Progress dots */}
          <div className="mt-5 flex gap-1.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-7 bg-accent' : 'w-2 bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                finish();
                void connectSimulated();
              }}
              className="studio-btn border-amber-500/30 bg-amber-500/10 py-2 text-xs text-amber-200"
            >
              <Cpu className="h-3.5 w-3.5" /> Try Simulator
            </button>

            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="studio-btn-accent py-2 text-xs"
              >
                Next <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  finish();
                  setDeviceModalOpen(true);
                }}
                className="studio-btn-accent py-2 text-xs"
              >
                Connect GK-37 <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
