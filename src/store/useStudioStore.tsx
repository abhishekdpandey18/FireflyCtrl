import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { FireflyController } from '../hardware/controller';
import {
  CalibrationStats,
  LedMappingManager,
  STANDARD_HOLTEK_TKL_TEMPLATE,
} from '../hardware/ledMapping';
import {
  ColorSlotName,
  DeviceStatus,
  MODES,
  MODE_LABELS,
  ModeName,
  RGBTuple,
  hexToRgb8,
  normalizeEffectStatePayload,
  normalizePerKeyStatePayload,
  resolveModeDirection,
} from '../hardware/protocol';
import { HidPacketRecord, SimulatedFireflyDevice } from '../hardware/simulatedDevice';
import {
  FlashWearLimitError,
  FlashWriteManager,
  FlashWriteSnapshot,
  hashStatePayload,
} from '../hardware/writeManager';
import {
  DEFAULT_PREFERENCES,
  FireflyProfile,
  FullWorkspaceBackup,
  UserPreferences,
  fireflyDb,
} from '../storage/db';
import {
  AnimationProjectData,
  createProjectFromPreset,
} from '../effects/animationEngine';
import { DEFAULT_PALETTE_HEX } from '../effects/presets';
import { generatePerKeyDesign } from '../effects/generators';
import { ensureVibrantPalette, generateSmartRandomPalette } from '../utils/colorTools';

export type NavSection =
  | 'dashboard'
  | 'keyboard'
  | 'lighting'
  | 'animation'
  | 'effects'
  | 'profiles'
  | 'settings';

export interface StagedLightingState {
  mode: ModeName;
  brightness: number; // 0..63
  speed: number; // 1..7
  direction: number; // 0 | 1
  colorSlot: ColorSlotName;
  customHex: string;
  palette: string[]; // 7 hex colors
  perKey: Record<string, string>;
  activeThemeName: string;
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

interface StudioContextValue {
  nav: NavSection;
  setNav: (nav: NavSection) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  deviceModalOpen: boolean;
  setDeviceModalOpen: (open: boolean) => void;
  calibrationModalOpen: boolean;
  setCalibrationModalOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  shortcutsModalOpen: boolean;
  setShortcutsModalOpen: (open: boolean) => void;

  // Device & Hardware
  connectionState: 'disconnected' | 'connecting' | 'connected' | 'error';
  deviceStatus: DeviceStatus | null;
  connectionError: string | null;
  isSimulated: boolean;
  packetLog: HidPacketRecord[];
  clearPacketLog: () => void;
  connectWebHid: () => Promise<void>;
  connectSimulated: () => Promise<void>;
  reconnectDevice: () => Promise<void>;
  disconnectDevice: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  testSingleLedPulse: (ledIndex: number, rgb?: RGBTuple) => Promise<boolean>;

  // Staged vs Hardware state + Undo/Redo
  staged: StagedLightingState;
  applied: StagedLightingState | null;
  hasUnappliedChanges: boolean;
  isApplying: boolean;
  lastSyncAt: number | null;
  updateStaged: (patch: Partial<StagedLightingState>, recordUndo?: boolean) => void;
  selectHardwareMode: (
    mode: ModeName,
    options?: {
      activeThemeName?: string;
      palette?: string[];
      colorSlot?: ColorSlotName;
      speed?: number;
      direction?: number;
      brightness?: number;
    }
  ) => void;
  stageSolidColor: (
    hex: string,
    options?: { activeThemeName?: string; brightness?: number }
  ) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  revertStaged: () => void;
  applyToKeyboard: (force?: boolean, stateOverride?: StagedLightingState) => Promise<boolean>;
  applyProfile: (profile: FireflyProfile) => Promise<boolean>;

  // Flash Guard
  flashStats: FlashWriteSnapshot;
  resetFlashDedupe: () => void;

  // LED Mapping & Calibration
  ledMapping: Record<string, number>;
  ledCollisions: Array<{ ledIndex: number; keys: string[] }>;
  verifiedLedKeys: string[];
  blankLedIndices: number[];
  calibrationStats: CalibrationStats;
  setKeyLedIndex: (keyId: string, ledIndex: number, verified?: boolean) => void;
  markLedKeyVerified: (keyId: string) => void;
  markBlankLedIndex: (ledIndex: number, isBlank?: boolean) => void;
  predictRowLedMapping: (rowIndex: number) => number;
  predictAllLedRows: () => number;
  resolveLedCollisions: () => number;
  clearUnverifiedLedMappings: () => number;
  randomizeCohesiveTheme: () => void;
  clearKeyLedIndex: (keyId: string) => void;
  resetAllLedMappings: () => void;
  importLedMapping: (map: Record<string, number>) => void;
  applyStandardLedTemplate: () => void;

  // Profiles & Animations (IndexedDB)
  profiles: FireflyProfile[];
  activeProfileId: string | null;
  loadProfileToStage: (profile: FireflyProfile) => void;
  saveCurrentAsProfile: (name: string) => Promise<FireflyProfile>;
  renameProfile: (id: string, newName: string) => Promise<void>;
  duplicateProfile: (id: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  toggleFavoriteProfile: (id: string) => Promise<void>;
  importProfileObj: (profile: FireflyProfile) => Promise<void>;

  animations: AnimationProjectData[];
  saveAnimationProject: (proj: AnimationProjectData) => Promise<void>;
  deleteAnimationProject: (id: string) => Promise<void>;

  // Backup / Restore & Preferences
  exportWorkspaceBackup: () => Promise<FullWorkspaceBackup>;
  restoreWorkspaceBackup: (backup: FullWorkspaceBackup) => Promise<void>;
  resetPreferences: () => void;

  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  pushRecentColor: (hex: string) => void;
  toggleFavoriteColor: (hex: string) => void;
  toggleFavoriteEffect: (effectId: string) => void;
  toasts: ToastMessage[];
  notify: (text: string, kind?: ToastMessage['kind']) => void;
  dismissToast: (id: string) => void;
}

const INITIAL_STAGED: StagedLightingState = {
  mode: 'wave_diagonal',
  brightness: 63,
  speed: 6,
  direction: 0,
  colorSlot: 'rainbow',
  customHex: '#00E5FF',
  palette: ['#FF007F', '#00F0FF', '#FCE803', '#A855F7', '#00E5FF', '#FF2A85', '#FFFFFF'],
  perKey: generatePerKeyDesign('Cyberpunk 2077'),
  activeThemeName: 'Cyberpunk',
};

const MAX_UNDO_HISTORY = 50;
const StudioContext = createContext<StudioContextValue | null>(null);

function applyAccentCssVar(hex: string): void {
  try {
    const [r, g, b] = hexToRgb8(hex);
    document.documentElement.style.setProperty('--accent-rgb', `${r} ${g} ${b}`);
  } catch {
    document.documentElement.style.setProperty('--accent-rgb', '0 229 255');
  }
}

function cloneStaged(s: StagedLightingState): StagedLightingState {
  return { ...s, palette: [...s.palette], perKey: { ...s.perKey } };
}

function profileToStaged(
  profile: FireflyProfile,
  fallbackPerKey: Record<string, string>
): StagedLightingState {
  return {
    mode: profile.type === 'per_key' ? 'per_key' : profile.mode,
    brightness: profile.brightness,
    speed: profile.speed,
    direction: profile.direction,
    colorSlot: profile.colorSlot,
    customHex: profile.customHex,
    palette: profile.palette.length === 7 ? [...profile.palette] : [...DEFAULT_PALETTE_HEX],
    perKey: Object.keys(profile.perKey).length > 0 ? { ...profile.perKey } : { ...fallbackPerKey },
    activeThemeName: profile.name,
  };
}

function computeStagedHardwareHash(
  state: StagedLightingState,
  ledMap: Record<string, number>
): string {
  if (state.mode === 'per_key') {
    const calibratedRgb: Record<number, RGBTuple> = {};
    for (const [keyId, hex] of Object.entries(state.perKey)) {
      const idx = ledMap[keyId];
      if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 128) {
        try {
          calibratedRgb[idx] = hexToRgb8(hex);
        } catch {
          // ignore malformed hex during local edits
        }
      }
    }
    return hashStatePayload(normalizePerKeyStatePayload(calibratedRgb, state.brightness));
  }

  const slotIndex =
    state.colorSlot === 'rainbow'
      ? 7
      : state.colorSlot === 'custom'
      ? 6
      : ['red', 'green', 'yellow', 'blue', 'cyan', 'magenta'].indexOf(state.colorSlot);

  const paletteRgb8 = state.palette.map((hx) => {
    try {
      return hexToRgb8(hx);
    } catch {
      return [0, 0, 0] as RGBTuple;
    }
  });
  let customRgb8: RGBTuple = [0, 229, 255];
  try {
    customRgb8 = hexToRgb8(state.customHex);
  } catch {
    // ignore malformed hex during local edits
  }

  return hashStatePayload(
    normalizeEffectStatePayload({
      mode: MODES[state.mode],
      brightness: state.brightness,
      speed: state.speed,
      direction: state.direction,
      colorSlot: slotIndex >= 0 ? slotIndex : 6,
      customRgb8,
      paletteRgb8,
    })
  );
}

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [nav, setNav] = useState<NavSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [calibrationModalOpen, setCalibrationModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState(false);

  const [connectionState, setConnectionState] = useState<
    'disconnected' | 'connecting' | 'connected' | 'error'
  >('disconnected');
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isSimulated, setIsSimulated] = useState(false);
  const [packetLog, setPacketLog] = useState<HidPacketRecord[]>([]);

  const [staged, setStaged] = useState<StagedLightingState>(() => {
    try {
      const raw = localStorage.getItem('fireflyctrl_staged_draft_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StagedLightingState>;
        if (parsed && parsed.mode && Array.isArray(parsed.palette) && parsed.palette.length === 7) {
          return { ...INITIAL_STAGED, ...parsed };
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STAGED;
  });
  const [undoStack, setUndoStack] = useState<StagedLightingState[]>([]);
  const [redoStack, setRedoStack] = useState<StagedLightingState[]>([]);
  const [applied, setApplied] = useState<StagedLightingState | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

  const [profiles, setProfiles] = useState<FireflyProfile[]>([]);
  const [animations, setAnimations] = useState<AnimationProjectData[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [ledMapping, setLedMapping] = useState<Record<string, number>>({});
  const [ledCollisions, setLedCollisions] = useState<Array<{ ledIndex: number; keys: string[] }>>([]);
  const [verifiedLedKeys, setVerifiedLedKeys] = useState<string[]>([]);
  const [blankLedIndices, setBlankLedIndices] = useState<number[]>([]);
  const [calibrationStats, setCalibrationStats] = useState<CalibrationStats>({
    totalKeys: 87, mappedCount: 0, verifiedCount: 0, predictedCount: 0,
    unmappedCount: 87, blankCount: 0, collisionCount: 0, percentComplete: 0,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const writeManagerRef = useRef<FlashWriteManager | null>(null);
  const controllerRef = useRef<FireflyController | null>(null);
  const ledManagerRef = useRef<LedMappingManager | null>(null);
  const activeApplyCountRef = useRef(0);

  if (!writeManagerRef.current) {
    writeManagerRef.current = new FlashWriteManager({
      minIntervalSec: 1.5,
      maxWritesPerHour: 240,
      persistence: {
        load: () => fireflyDb.getFlashHistory(),
        save: (data) => fireflyDb.saveFlashHistory(data),
      },
    });
  }

  if (!ledManagerRef.current) {
    ledManagerRef.current = new LedMappingManager({}, (data) => fireflyDb.saveLedMapping(data));
  }

  const [flashStats, setFlashStats] = useState<FlashWriteSnapshot>(() =>
    writeManagerRef.current!.getSnapshot()
  );

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'info') => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.filter((t) => t.text !== text).slice(-2), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  if (!controllerRef.current) {
    controllerRef.current = new FireflyController({
      writeManager: writeManagerRef.current,
      onDisconnect: () => {
        setConnectionState('disconnected');
        setDeviceStatus(null);
        notify('Cosmic Byte Firefly GK-37 disconnected.', 'warning');
      },
    });
  }

  const syncLedState = useCallback(() => {
    const mgr = ledManagerRef.current!;
    setLedMapping(mgr.getAll());
    setLedCollisions(mgr.findCollisions());
    setVerifiedLedKeys(mgr.getVerifiedKeys());
    setBlankLedIndices(mgr.getBlankIndices());
    setCalibrationStats(mgr.getStats());
  }, []);

  const hydrateAll = useCallback(async () => {
    const wm = writeManagerRef.current!;
    await wm.hydrate();
    const [loadedProfiles, loadedAnims, loadedPrefs, loadedLed] = await Promise.all([
      fireflyDb.listProfiles(),
      fireflyDb.listAnimations(),
      fireflyDb.getPreferences(),
      fireflyDb.getLedMapping(),
    ]);

    setProfiles(loadedProfiles);

    if (loadedAnims.length === 0) {
      const starter = createProjectFromPreset('Cyberpunk', 8, 280);
      await fireflyDb.saveAnimation(starter);
      setAnimations([starter]);
    } else {
      setAnimations(loadedAnims);
    }

    setPreferences(loadedPrefs);
    applyAccentCssVar(loadedPrefs.accentHex);

    if (loadedLed) {
      ledManagerRef.current!.loadFromData(loadedLed);
      syncLedState();
    }

    const activeProf =
      loadedProfiles.find((p) => p.id === loadedPrefs.activeProfileId) ?? loadedProfiles[0];
    if (activeProf) {
      setStaged({
        mode: activeProf.mode,
        brightness: activeProf.brightness,
        speed: activeProf.speed,
        direction: activeProf.direction,
        colorSlot: activeProf.colorSlot,
        customHex: activeProf.customHex,
        palette:
          activeProf.palette.length === 7 ? [...activeProf.palette] : [...DEFAULT_PALETTE_HEX],
        perKey:
          Object.keys(activeProf.perKey).length > 0
            ? { ...activeProf.perKey }
            : generatePerKeyDesign('Cyberpunk 2077'),
        activeThemeName: activeProf.name,
      });
    }

    // Optional silent auto-reconnect to already-authorized WebHID GK-37 (0 flash writes)
    if (loadedPrefs.autoReconnect && controllerRef.current && !controllerRef.current.isConnected()) {
      try {
        const status = await controllerRef.current.reconnect();
        if (status) {
          setDeviceStatus(status);
          setConnectionState('connected');
          setIsSimulated(false);
          setPacketLog([...controllerRef.current.packetLog]);
        }
      } catch {
        // Silent ignore if device isn't plugged in
      }
    }
  }, [syncLedState]);

  useEffect(() => {
    let alive = true;
    const wm = writeManagerRef.current!;
    const unsub = wm.subscribe((snap) => {
      if (alive) setFlashStats(snap);
    });

    void hydrateAll().catch((err) => console.warn('IndexedDB hydration warning:', err));

    return () => {
      alive = false;
      unsub();
    };
  }, [hydrateAll]);

  const needsFlashTicker =
    flashStats.secondsUntilNextWrite > 0 ||
    flashStats.phase === 'queued' ||
    flashStats.phase === 'rate_limited';

  useEffect(() => {
    if (!needsFlashTicker) return;
    const wm = writeManagerRef.current!;
    const ticker = setInterval(() => {
      setFlashStats(wm.getSnapshot());
    }, 150);
    return () => clearInterval(ticker);
  }, [needsFlashTicker]);

  const syncPacketLog = useCallback(() => {
    if (controllerRef.current) {
      setPacketLog([...controllerRef.current.packetLog]);
    }
  }, []);

  const clearPacketLog = useCallback(() => {
    controllerRef.current?.clearPacketLog();
    setPacketLog([]);
  }, []);

  const connectWebHid = useCallback(async () => {
    const ctrl = controllerRef.current!;
    setConnectionState('connecting');
    setConnectionError(null);
    try {
      await ctrl.disconnect();
      ctrl.useWebHid(() => {
        setConnectionState('disconnected');
        setDeviceStatus(null);
        setApplied(null);
        notify('Keyboard disconnected from USB.', 'warning');
      });
      setIsSimulated(false);
      const status = await ctrl.connect();
      setDeviceStatus(status);
      setConnectionState('connected');
      if (!writeManagerRef.current!.lastStateHash) setApplied(null);
      syncPacketLog();
      notify(`Connected to GK-37 (FW ${status.firmwareVersion ?? 'Unknown'})`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect via WebHID.';
      setConnectionError(msg);
      setConnectionState('error');
      notify(msg, 'error');
    }
  }, [notify, syncPacketLog]);

  const connectSimulated = useCallback(async () => {
    const ctrl = controllerRef.current!;
    setConnectionState('connecting');
    setConnectionError(null);
    try {
      await ctrl.disconnect();
      ctrl.useSimulator(new SimulatedFireflyDevice());
      setIsSimulated(true);
      setApplied(null);
      const status = await ctrl.connect();
      setDeviceStatus(status);
      setConnectionState('connected');
      syncPacketLog();
      notify('Connected to Simulated CB-GK-37 (Dry-Run Mode).', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Simulator error.';
      setConnectionError(msg);
      setConnectionState('error');
    }
  }, [notify, syncPacketLog]);

  const reconnectDevice = useCallback(async () => {
    const ctrl = controllerRef.current!;
    setConnectionState('connecting');
    setConnectionError(null);
    try {
      const status = await ctrl.reconnect();
      if (!status) {
        setConnectionState('disconnected');
        notify('No previously authorized GK-37 found. Click Connect Keyboard.', 'warning');
        return;
      }
      setDeviceStatus(status);
      setConnectionState('connected');
      setIsSimulated(ctrl.isSimulated());
      if (!ctrl.isSimulated() && !writeManagerRef.current!.lastStateHash) setApplied(null);
      syncPacketLog();
      notify('Reconnected to Cosmic Byte Firefly GK-37.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Reconnection failed.';
      setConnectionError(msg);
      setConnectionState('error');
      notify(msg, 'error');
    }
  }, [notify, syncPacketLog]);

  const disconnectDevice = useCallback(async () => {
    const ctrl = controllerRef.current!;
    await ctrl.disconnect();
    setConnectionState('disconnected');
    setDeviceStatus(null);
    setConnectionError(null);
    setApplied(null);
    notify('Disconnected keyboard.', 'info');
  }, [notify]);

  const refreshStatus = useCallback(async () => {
    const ctrl = controllerRef.current!;
    if (!ctrl.isConnected()) return;
    try {
      const status = await ctrl.probe();
      setDeviceStatus(status);
      if (!ctrl.isSimulated() && !writeManagerRef.current!.lastStateHash) {
        setApplied(null);
      }
      syncPacketLog();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to probe device.';
      notify(msg, 'error');
    }
  }, [notify, syncPacketLog]);

  /** Send a single-LED calibration pulse via verified 0x12 + 0x33 (respects FlashGuard). */
  const testSingleLedPulse = useCallback(
    async (ledIndex: number, rgb: RGBTuple = [0, 229, 255]): Promise<boolean> => {
      const ctrl = controllerRef.current!;
      if (!ctrl.isConnected()) {
        notify('Connect your GK-37 (or Simulator) to pulse a single LED.', 'warning');
        return false;
      }
      try {
        const res = await ctrl.uploadPerKey({ [ledIndex]: rgb }, 63, false);
        syncPacketLog();
        setFlashStats(writeManagerRef.current!.getSnapshot());
        return res.written || res.skippedReason === 'unchanged' || res.skippedReason === 'coalesced';
      } catch (err) {
        if (err instanceof FlashWearLimitError) {
          notify(err.message, 'warning');
        } else {
          notify(err instanceof Error ? err.message : 'LED pulse failed.', 'warning');
        }
        return false;
      }
    },
    [notify, syncPacketLog]
  );

  // Staged edits with 50-step Undo/Redo history
  const updateStaged = useCallback((patch: Partial<StagedLightingState>, recordUndo = true) => {
    setStaged((prev) => {
      if (recordUndo) {
        setUndoStack((hist) => [...hist.slice(-(MAX_UNDO_HISTORY - 1)), cloneStaged(prev)]);
        setRedoStack([]);
      }
      return { ...prev, ...patch };
    });
  }, []);

  const selectHardwareMode = useCallback(
    (
      mode: ModeName,
      options?: {
        activeThemeName?: string;
        palette?: string[];
        colorSlot?: ColorSlotName;
        speed?: number;
        direction?: number;
        brightness?: number;
      }
    ) => {
      setStaged((prev) => {
        setUndoStack((hist) => [...hist.slice(-(MAX_UNDO_HISTORY - 1)), cloneStaged(prev)]);
        setRedoStack([]);

        const nextBrightness =
          options?.brightness !== undefined
            ? options.brightness
            : prev.brightness > 0
            ? prev.brightness
            : preferences.defaultBrightness || 56;

        let nextColorSlot = options?.colorSlot ?? prev.colorSlot;
        if (!options?.colorSlot) {
          if (mode === 'static') {
            if (prev.colorSlot === 'rainbow') nextColorSlot = 'custom';
          } else if (mode !== 'per_key') {
            if (prev.colorSlot === 'custom' && prev.mode !== mode) {
              nextColorSlot = 'rainbow';
            }
          }
        }

        const nextPalette = options?.palette
          ? [...options.palette.slice(0, 7)]
          : mode !== 'static' && mode !== 'per_key'
          ? ensureVibrantPalette(prev.palette, DEFAULT_PALETTE_HEX)
          : prev.palette;

        const nextDirection =
          options?.direction !== undefined
            ? resolveModeDirection(MODES[mode], options.direction)
            : resolveModeDirection(MODES[mode], prev.direction);

        return {
          ...prev,
          mode,
          brightness: nextBrightness,
          speed: options?.speed ?? prev.speed,
          direction: nextDirection,
          colorSlot: nextColorSlot,
          palette: nextPalette,
          activeThemeName: options?.activeThemeName ?? MODE_LABELS[mode],
        };
      });
    },
    [preferences.defaultBrightness]
  );

  const stageSolidColor = useCallback(
    (hex: string, options?: { activeThemeName?: string; brightness?: number }) => {
      const cleanHex = hex.toUpperCase();
      setStaged((prev) => {
        setUndoStack((hist) => [...hist.slice(-(MAX_UNDO_HISTORY - 1)), cloneStaged(prev)]);
        setRedoStack([]);
        const nextPalette = ensureVibrantPalette(prev.palette, DEFAULT_PALETTE_HEX);
        nextPalette[6] = cleanHex;
        return {
          ...prev,
          mode: 'static',
          colorSlot: 'custom',
          customHex: cleanHex,
          palette: nextPalette,
          brightness:
            options?.brightness !== undefined
              ? options.brightness
              : prev.brightness > 0
              ? prev.brightness
              : preferences.defaultBrightness || 56,
          activeThemeName: options?.activeThemeName ?? `Solid ${cleanHex}`,
        };
      });
    },
    [preferences.defaultBrightness]
  );

  const undo = useCallback(() => {
    setUndoStack((hist) => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1];
      setStaged((cur) => {
        setRedoStack((r) => [...r.slice(-(MAX_UNDO_HISTORY - 1)), cloneStaged(cur)]);
        return previous;
      });
      return hist.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setStaged((cur) => {
        setUndoStack((hist) => [...hist.slice(-(MAX_UNDO_HISTORY - 1)), cloneStaged(cur)]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const revertStaged = useCallback(() => {
    if (applied) {
      updateStaged(cloneStaged(applied), true);
      notify('Reverted staged changes to last applied hardware state.', 'info');
    }
  }, [applied, notify, updateStaged]);

  const stagedHardwareHash = useMemo(
    () => computeStagedHardwareHash(staged, ledMapping),
    [staged, ledMapping]
  );

  const appliedHardwareHash = useMemo(() => {
    if (!isSimulated && flashStats.lastStateHash) {
      return flashStats.lastStateHash;
    }
    return applied ? computeStagedHardwareHash(applied, ledMapping) : null;
  }, [isSimulated, flashStats.lastStateHash, applied, ledMapping]);

  const hasUnappliedChanges = useMemo(() => {
    if (!appliedHardwareHash) return true;
    return stagedHardwareHash !== appliedHardwareHash;
  }, [stagedHardwareHash, appliedHardwareHash]);

  const applyToKeyboard = useCallback(
    async (force = false, stateOverride?: StagedLightingState): Promise<boolean> => {
      const ctrl = controllerRef.current!;
      if (!ctrl.isConnected()) {
        notify('Connect your GK-37 (or Simulator) before applying changes.', 'warning');
        setDeviceModalOpen(true);
        return false;
      }

      const target = stateOverride ?? staged;
      activeApplyCountRef.current += 1;
      setIsApplying(true);

      try {
        if (target.mode === 'per_key') {
          const { ledHexMap, uncalibratedKeys } = ledManagerRef.current!.mapKeyColorsToLeds(
            target.perKey
          );
          const calibratedRgb: Record<number, RGBTuple> = {};
          for (const [ledIdx, hex] of Object.entries(ledHexMap)) {
            calibratedRgb[Number(ledIdx)] = hexToRgb8(hex);
          }

          if (Object.keys(calibratedRgb).length === 0) {
            notify(
              'Per-key upload requires calibrated keys. Open Guided LED Calibration first.',
              'warning'
            );
            setCalibrationModalOpen(true);
            return false;
          }

          const res = await ctrl.uploadPerKey(calibratedRgb, target.brightness, force);
          syncPacketLog();
          if (res.skippedReason === 'coalesced' || res.skippedReason === 'cancelled') {
            return false;
          }
          setApplied(cloneStaged(target));
          if (!res.written) {
            return false;
          }
          setLastSyncAt(Date.now());
          const extra =
            uncalibratedKeys.length > 0
              ? ` (${uncalibratedKeys.length} uncalibrated skipped)`
              : '';
          notify(
            `Applied "${target.activeThemeName}" (${Object.keys(calibratedRgb).length} LEDs)${extra}.`,
            'success'
          );
          return true;
        }

        const paletteRgb8 = target.palette.map((hx) => hexToRgb8(hx));
        const customRgb8 = hexToRgb8(target.customHex);
        const slotIndex =
          target.colorSlot === 'rainbow'
            ? 7
            : target.colorSlot === 'custom'
            ? 6
            : ['red', 'green', 'yellow', 'blue', 'cyan', 'magenta'].indexOf(target.colorSlot);

        const res = await ctrl.setEffect({
          mode: MODES[target.mode],
          brightness: target.brightness,
          speed: target.speed,
          direction: target.direction,
          colorSlot: slotIndex >= 0 ? slotIndex : 6,
          customRgb8,
          paletteRgb8,
          force,
        });

        syncPacketLog();
        if (res.skippedReason === 'coalesced' || res.skippedReason === 'cancelled') {
          return false;
        }
        setApplied(cloneStaged(target));
        if (!res.written) {
          return false;
        }

        setLastSyncAt(Date.now());
        notify(
          `Applied "${target.activeThemeName}" to ${ctrl.isSimulated() ? 'Simulated GK-37' : 'GK-37'}.`,
          'success'
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'HID write failed.';
        notify(msg, err instanceof FlashWearLimitError ? 'warning' : 'error');
        return false;
      } finally {
        activeApplyCountRef.current = Math.max(0, activeApplyCountRef.current - 1);
        setIsApplying(activeApplyCountRef.current > 0);
        setFlashStats(writeManagerRef.current!.getSnapshot());
      }
    },
    [staged, notify, syncPacketLog]
  );

  const resetFlashDedupe = useCallback(() => {
    writeManagerRef.current?.resetDedupe();
    setApplied(null);
    setFlashStats(writeManagerRef.current!.getSnapshot());
    notify('Cleared cached hardware state.', 'info');
  }, [notify]);

  // LED Mapping operations
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem('fireflyctrl_staged_draft_v1', JSON.stringify(staged));
      } catch {
        // ignore quota errors
      }
    }, 400);
    return () => clearTimeout(t);
  }, [staged]);

  const setKeyLedIndex = useCallback(
    (keyId: string, ledIndex: number, verified = true) => {
      ledManagerRef.current!.setLedIndex(keyId, ledIndex, 'guided_sweep', verified);
      syncLedState();
    },
    [syncLedState]
  );

  const markLedKeyVerified = useCallback(
    (keyId: string) => {
      ledManagerRef.current!.markKeyVerified(keyId);
      syncLedState();
    },
    [syncLedState]
  );

  const markBlankLedIndex = useCallback(
    (ledIndex: number, isBlank = true) => {
      ledManagerRef.current!.markBlankIndex(ledIndex, isBlank);
      syncLedState();
    },
    [syncLedState]
  );

  const predictRowLedMapping = useCallback(
    (rowIndex: number) => {
      const count = ledManagerRef.current!.predictRowKeys(rowIndex);
      syncLedState();
      if (count > 0) {
        notify(`Auto-predicted ${count} keys in Row ${rowIndex + 1}. Pulse to verify!`, 'success');
      } else {
        notify(`Calibrate at least 1 anchor key in Row ${rowIndex + 1} first.`, 'warning');
      }
      return count;
    },
    [notify, syncLedState]
  );

  const predictAllLedRows = useCallback(() => {
    const count = ledManagerRef.current!.predictAllUncalibratedRows();
    syncLedState();
    if (count > 0) {
      notify(`Auto-predicted ${count} unmapped keys across anchored rows! Verify with Test Pulse.`, 'success');
    } else {
      notify('Map at least 1–2 anchor keys per row before running Smart Auto-Predict.', 'warning');
    }
    return count;
  }, [notify, syncLedState]);

  const resolveLedCollisions = useCallback(() => {
    const cleared = ledManagerRef.current!.resolveCollisions();
    syncLedState();
    if (cleared > 0) notify(`Resolved ${cleared} duplicate LED index collision(s).`, 'success');
    return cleared;
  }, [notify, syncLedState]);

  const clearUnverifiedLedMappings = useCallback(() => {
    const removed = ledManagerRef.current!.clearUnverified();
    syncLedState();
    if (removed > 0) notify(`Cleared ${removed} unverified predicted key(s).`, 'info');
    return removed;
  }, [notify, syncLedState]);

  const randomizeCohesiveTheme = useCallback(() => {
    const { baseHex, harmony, palette } = generateSmartRandomPalette();
    const modes: ModeName[] = ['wave', 'wave_diagonal', 'breathe', 'swirl', 'neon', 'ripple'];
    const mode = modes[Math.floor(Math.random() * modes.length)];
    updateStaged({
      mode,
      colorSlot: 'rainbow',
      customHex: baseHex,
      palette,
      activeThemeName: `Random ${harmony.replace('_', ' ')}`,
    });
    notify(`Generated cohesive ${harmony.replace('_', ' ')} palette (${mode}).`, 'info');
  }, [notify, updateStaged]);

  const clearKeyLedIndex = useCallback(
    (keyId: string) => {
      ledManagerRef.current!.clearKey(keyId);
      syncLedState();
    },
    [syncLedState]
  );

  const resetAllLedMappings = useCallback(() => {
    ledManagerRef.current!.resetAll();
    syncLedState();
    notify('All LED index calibrations cleared.', 'info');
  }, [notify, syncLedState]);

  const importLedMapping = useCallback(
    (map: Record<string, number>) => {
      ledManagerRef.current!.loadFromData({ version: 1, calibrated: map, source: 'imported' });
      void fireflyDb.saveLedMapping(ledManagerRef.current!.toData());
      syncLedState();
      notify(`Imported ${Object.keys(map).length} LED mappings.`, 'success');
    },
    [notify, syncLedState]
  );

  const applyStandardLedTemplate = useCallback(() => {
    ledManagerRef.current!.applyTemplate(STANDARD_HOLTEK_TKL_TEMPLATE);
    syncLedState();
    notify(
      'Loaded 87-key Holtek TKL reference template. Verify indices on your board using Test Pulse.',
      'warning'
    );
  }, [notify, syncLedState]);

  // Preferences
  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      if (patch.accentHex) applyAccentCssVar(patch.accentHex);
      void fireflyDb.savePreferences(next);
      return next;
    });
  }, []);

  const resetPreferences = useCallback(() => {
    const next = { ...DEFAULT_PREFERENCES, onboardingCompleted: true };
    setPreferences(next);
    applyAccentCssVar(next.accentHex);
    void fireflyDb.savePreferences(next);
    notify('Studio preferences reset to factory defaults.', 'info');
  }, [notify]);

  const pushRecentColor = useCallback((hex: string) => {
    const upper = hex.toUpperCase();
    setPreferences((prev) => {
      const nextRecent = [
        upper,
        ...prev.recentColors.filter((c) => c.toUpperCase() !== upper),
      ].slice(0, 12);
      const next = { ...prev, recentColors: nextRecent };
      void fireflyDb.savePreferences(next);
      return next;
    });
  }, []);

  const toggleFavoriteColor = useCallback((hex: string) => {
    const upper = hex.toUpperCase();
    setPreferences((prev) => {
      const exists = prev.favoriteColors.some((c) => c.toUpperCase() === upper);
      const nextFav = exists
        ? prev.favoriteColors.filter((c) => c.toUpperCase() !== upper)
        : [upper, ...prev.favoriteColors].slice(0, 16);
      const next = { ...prev, favoriteColors: nextFav };
      void fireflyDb.savePreferences(next);
      return next;
    });
  }, []);

  const toggleFavoriteEffect = useCallback((effectId: string) => {
    setPreferences((prev) => {
      const exists = prev.favoriteEffects.includes(effectId);
      const nextFav = exists
        ? prev.favoriteEffects.filter((e) => e !== effectId)
        : [...prev.favoriteEffects, effectId];
      const next = { ...prev, favoriteEffects: nextFav };
      void fireflyDb.savePreferences(next);
      return next;
    });
  }, []);

  // Profiles
  const loadProfileToStage = useCallback(
    (profile: FireflyProfile) => {
      updateStaged(profileToStaged(profile, staged.perKey));
      updatePreferences({ activeProfileId: profile.id });
    },
    [staged.perKey, updatePreferences, updateStaged]
  );

  const applyProfile = useCallback(
    async (profile: FireflyProfile): Promise<boolean> => {
      const target = profileToStaged(profile, staged.perKey);
      updateStaged(target);
      updatePreferences({ activeProfileId: profile.id });
      return applyToKeyboard(false, target);
    },
    [applyToKeyboard, staged.perKey, updatePreferences, updateStaged]
  );

  const saveCurrentAsProfile = useCallback(
    async (name: string): Promise<FireflyProfile> => {
      const cleanName = name.trim() || 'Custom Profile';
      const prof: FireflyProfile = {
        id: `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        version: 2,
        name: cleanName,
        type: staged.mode === 'per_key' ? 'per_key' : 'effect',
        mode: staged.mode,
        brightness: staged.brightness,
        speed: staged.speed,
        direction: staged.direction,
        colorSlot: staged.colorSlot,
        customHex: staged.customHex,
        palette: [...staged.palette],
        perKey: { ...staged.perKey },
        favorite: false,
        updatedAt: Date.now(),
      };
      const saved = await fireflyDb.saveProfile(prof);
      setProfiles(await fireflyDb.listProfiles());
      updatePreferences({ activeProfileId: saved.id });
      setStaged((prev) => ({ ...prev, activeThemeName: saved.name }));
      notify(`Saved profile "${saved.name}" to IndexedDB.`, 'success');
      return saved;
    },
    [staged, notify, updatePreferences]
  );

  const renameProfile = useCallback(
    async (id: string, newName: string) => {
      const target = profiles.find((p) => p.id === id);
      if (!target || !newName.trim()) return;
      await fireflyDb.saveProfile({ ...target, name: newName.trim() });
      setProfiles(await fireflyDb.listProfiles());
      notify(`Renamed profile to "${newName.trim()}".`, 'success');
    },
    [profiles, notify]
  );

  const duplicateProfile = useCallback(
    async (id: string) => {
      const target = profiles.find((p) => p.id === id);
      if (!target) return;
      await fireflyDb.saveProfile({
        ...target,
        id: `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name: `${target.name} (Copy)`,
        favorite: false,
      });
      setProfiles(await fireflyDb.listProfiles());
      notify(`Duplicated "${target.name}".`, 'success');
    },
    [profiles, notify]
  );

  const deleteProfile = useCallback(
    async (id: string) => {
      await fireflyDb.deleteProfile(id);
      setProfiles(await fireflyDb.listProfiles());
      notify('Deleted profile.', 'info');
    },
    [notify]
  );

  const toggleFavoriteProfile = useCallback(
    async (id: string) => {
      const target = profiles.find((p) => p.id === id);
      if (!target) return;
      await fireflyDb.saveProfile({ ...target, favorite: !target.favorite });
      setProfiles(await fireflyDb.listProfiles());
    },
    [profiles]
  );

  const importProfileObj = useCallback(
    async (profile: FireflyProfile) => {
      await fireflyDb.saveProfile(profile);
      setProfiles(await fireflyDb.listProfiles());
      notify(`Imported profile "${profile.name}".`, 'success');
    },
    [notify]
  );

  const saveAnimationProject = useCallback(
    async (proj: AnimationProjectData) => {
      await fireflyDb.saveAnimation(proj);
      setAnimations(await fireflyDb.listAnimations());
      notify(`Saved animation "${proj.name}" to IndexedDB.`, 'success');
    },
    [notify]
  );

  const deleteAnimationProject = useCallback(
    async (id: string) => {
      await fireflyDb.deleteAnimation(id);
      setAnimations(await fireflyDb.listAnimations());
      notify('Deleted animation project.', 'info');
    },
    [notify]
  );

  const exportWorkspaceBackup = useCallback(() => fireflyDb.exportFullBackup(), []);

  const restoreWorkspaceBackup = useCallback(
    async (backup: FullWorkspaceBackup) => {
      await fireflyDb.importFullBackup(backup);
      await hydrateAll();
      notify('Full workspace backup restored from JSON.', 'success');
    },
    [hydrateAll, notify]
  );

  const value: StudioContextValue = {
    nav,
    setNav,
    sidebarCollapsed,
    setSidebarCollapsed,
    deviceModalOpen,
    setDeviceModalOpen,
    calibrationModalOpen,
    setCalibrationModalOpen,
    commandPaletteOpen,
    setCommandPaletteOpen,
    shortcutsModalOpen,
    setShortcutsModalOpen,
    connectionState,
    deviceStatus,
    connectionError,
    isSimulated,
    packetLog,
    clearPacketLog,
    connectWebHid,
    connectSimulated,
    reconnectDevice,
    disconnectDevice,
    refreshStatus,
    testSingleLedPulse,
    staged,
    applied,
    hasUnappliedChanges,
    isApplying,
    lastSyncAt,
    updateStaged,
    selectHardwareMode,
    stageSolidColor,
    undo,
    redo,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    revertStaged,
    applyToKeyboard,
    applyProfile,
    flashStats,
    resetFlashDedupe,
    ledMapping,

    ledCollisions,

    verifiedLedKeys,

    blankLedIndices,

    calibrationStats,

    setKeyLedIndex,

    markLedKeyVerified,

    markBlankLedIndex,

    predictRowLedMapping,

    predictAllLedRows,

    resolveLedCollisions,

    clearUnverifiedLedMappings,

    randomizeCohesiveTheme,
    clearKeyLedIndex,
    resetAllLedMappings,
    importLedMapping,
    applyStandardLedTemplate,
    profiles,
    activeProfileId: preferences.activeProfileId,
    loadProfileToStage,
    saveCurrentAsProfile,
    renameProfile,
    duplicateProfile,
    deleteProfile,
    toggleFavoriteProfile,
    importProfileObj,
    animations,
    saveAnimationProject,
    deleteAnimationProject,
    exportWorkspaceBackup,
    restoreWorkspaceBackup,
    resetPreferences,
    preferences,
    updatePreferences,
    pushRecentColor,
    toggleFavoriteColor,
    toggleFavoriteEffect,
    toasts,
    notify,
    dismissToast,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
};

export function useStudio(): StudioContextValue {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
