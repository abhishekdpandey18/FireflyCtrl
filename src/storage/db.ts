import { APP_VERSION } from '../version';
/**
 * Pure frontend IndexedDB persistence layer for FireflyCtrl Web.
 * Persists profiles, animations, LED mapping, flash write history, and user preferences,
 * plus full-workspace JSON backup & restore.
 */

import type { AnimationProjectData } from '../effects/animationEngine';
import type { ColorSlotName, ModeName } from '../hardware/protocol';
import type { LedMappingData } from '../hardware/ledMapping';
import type { FlashPersistenceData } from '../hardware/writeManager';
import { DEFAULT_PALETTE_HEX } from '../effects/presets';

export interface FireflyProfile {
  id: string;
  version: number;
  name: string;
  type: 'effect' | 'per_key';
  mode: ModeName;
  brightness: number; // 0..63
  speed: number; // 1..7
  direction: number; // 0 | 1
  colorSlot: ColorSlotName;
  customHex: string;
  palette: string[]; // 7 HEX entries
  perKey: Record<string, string>; // keyId -> #RRGGBB
  favorite: boolean;
  updatedAt: number;
}

export interface UserPreferences {
  accentHex: string;
  recentColors: string[];
  favoriteColors: string[];
  favoriteEffects: string[];
  defaultBrightness: number;
  defaultSpeed: number;
  activeProfileId: string | null;
  uiDensity: 'comfortable' | 'compact';
  highContrastLegends: boolean;
  reducedMotion: boolean;
  autoReconnect: boolean;
  showBeginnerTips: boolean;
  onboardingCompleted: boolean;
  previewHeight: number;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  accentHex: '#00E5FF',
  recentColors: ['#00E5FF', '#A855F7', '#FF007F', '#22C55E', '#F97316', '#FFFFFF'],
  favoriteColors: ['#00E5FF', '#A855F7', '#EF4444', '#22C55E', '#FACC15', '#EC4899'],
  favoriteEffects: ['rainbow_wave', 'theme_cyberpunk', 'theme_matrix'],
  defaultBrightness: 56,
  defaultSpeed: 4,
  activeProfileId: 'prof_cyberpunk',
  uiDensity: 'comfortable',
  highContrastLegends: false,
  reducedMotion: false,
  autoReconnect: true,
  showBeginnerTips: false,
  onboardingCompleted: true,
  previewHeight: 195,
};

function sanitizePreferences(raw: (Partial<UserPreferences> & Record<string, unknown>) | null | undefined): UserPreferences {
  if (!raw) return { ...DEFAULT_PREFERENCES };
  const clean = { ...raw };
  delete clean.flashGuardBypass;
  return { ...DEFAULT_PREFERENCES, ...(clean as Partial<UserPreferences>) };
}

export const DEFAULT_PROFILES: FireflyProfile[] = [
  {
    id: 'prof_kali_purple',
    version: 2,
    name: 'Kali Purple',
    type: 'effect',
    mode: 'breathe',
    brightness: 56,
    speed: 3,
    direction: 0,
    colorSlot: 'custom',
    customHex: '#A855F7',
    palette: ['#A855F7', '#7C3AED', '#C084FC', '#00E5FF', '#EC4899', '#6366F1', '#A855F7'],
    perKey: {},
    favorite: true,
    updatedAt: 1734170000000,
  },
  {
    id: 'prof_cyberpunk',
    version: 2,
    name: 'Cyberpunk',
    type: 'effect',
    mode: 'wave_diagonal',
    brightness: 63,
    speed: 7,
    direction: 0,
    colorSlot: 'rainbow',
    customHex: '#00E5FF',
    palette: ['#FF007F', '#00F0FF', '#FCE803', '#A855F7', '#00E5FF', '#FF2A85', '#FFFFFF'],
    perKey: {},
    favorite: true,
    updatedAt: 1734170000001,
  },
  {
    id: 'prof_minimal_white',
    version: 2,
    name: 'Minimal White',
    type: 'effect',
    mode: 'static',
    brightness: 42,
    speed: 1,
    direction: 0,
    colorSlot: 'custom',
    customHex: '#FFFFFF',
    palette: [...DEFAULT_PALETTE_HEX.slice(0, 6), '#FFFFFF'],
    perKey: {},
    favorite: true,
    updatedAt: 1734170000002,
  },
  {
    id: 'prof_matrix_green',
    version: 2,
    name: 'Matrix Green',
    type: 'effect',
    mode: 'raindrop',
    brightness: 63,
    speed: 6,
    direction: 0,
    colorSlot: 'rainbow',
    customHex: '#00FF41',
    palette: ['#00FF41', '#008F11', '#39FF14', '#00C853', '#69F0AE', '#00E676', '#CCFF90'],
    perKey: {},
    favorite: true,
    updatedAt: 1734170000003,
  },
  {
    id: 'prof_ocean_blue',
    version: 2,
    name: 'Ocean Blue',
    type: 'effect',
    mode: 'wave',
    brightness: 54,
    speed: 4,
    direction: 0,
    colorSlot: 'rainbow',
    customHex: '#00B4D8',
    palette: ['#001F54', '#034078', '#0077B6', '#00B4D8', '#48CAE4', '#90E0EF', '#00E5FF'],
    perKey: {},
    favorite: false,
    updatedAt: 1734170000004,
  },
  {
    id: 'prof_blood_red',
    version: 2,
    name: 'Blood Red',
    type: 'effect',
    mode: 'reactive',
    brightness: 63,
    speed: 6,
    direction: 0,
    colorSlot: 'rainbow',
    customHex: '#EF4444',
    palette: ['#B71C1C', '#D50000', '#FF1744', '#FF5252', '#880E4F', '#FF0033', '#FF8A80'],
    perKey: {},
    favorite: false,
    updatedAt: 1734170000005,
  },
  {
    id: 'prof_gaming_mode',
    version: 2,
    name: 'Gaming Mode',
    type: 'effect',
    mode: 'swirl',
    brightness: 63,
    speed: 7,
    direction: 0,
    colorSlot: 'rainbow',
    customHex: '#00E5FF',
    palette: ['#FF0000', '#FF8800', '#FFFF00', '#00FF00', '#00FFFF', '#0044FF', '#FF00FF'],
    perKey: {},
    favorite: false,
    updatedAt: 1734170000006,
  },
  {
    id: 'prof_night_mode',
    version: 2,
    name: 'Night Mode',
    type: 'effect',
    mode: 'static',
    brightness: 14,
    speed: 1,
    direction: 0,
    colorSlot: 'custom',
    customHex: '#F59E0B',
    palette: [...DEFAULT_PALETTE_HEX.slice(0, 6), '#F59E0B'],
    perKey: {},
    favorite: false,
    updatedAt: 1734170000007,
  },
];

const DB_NAME = 'fireflyctrl_web_db';
const DB_VERSION = 1;

const STORES = {
  PROFILES: 'profiles',
  ANIMATIONS: 'animations',
  KV: 'kv_store',
} as const;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.PROFILES)) {
        db.createObjectStore(STORES.PROFILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ANIMATIONS)) {
        db.createObjectStore(STORES.ANIMATIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.KV)) {
        db.createObjectStore(STORES.KV, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export function migrateProfile(raw: Partial<FireflyProfile>): FireflyProfile {
  return {
    id: raw.id || `prof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    version: 2,
    name: String(raw.name || 'Imported Profile').trim(),
    type: raw.type === 'per_key' ? 'per_key' : 'effect',
    mode: (raw.mode as ModeName) || 'wave',
    brightness: Number.isFinite(raw.brightness)
      ? Math.max(0, Math.min(63, Number(raw.brightness)))
      : 48,
    speed: Number.isFinite(raw.speed) ? Math.max(1, Math.min(7, Number(raw.speed))) : 4,
    direction: raw.direction ? 1 : 0,
    colorSlot: (raw.colorSlot as ColorSlotName) || 'rainbow',
    customHex: raw.customHex || '#00E5FF',
    palette:
      Array.isArray(raw.palette) && raw.palette.length === 7
        ? [...raw.palette]
        : [...DEFAULT_PALETTE_HEX],
    perKey: raw.perKey && typeof raw.perKey === 'object' ? { ...raw.perKey } : {},
    favorite: Boolean(raw.favorite),
    updatedAt: raw.updatedAt || Date.now(),
  };
}

export interface FullWorkspaceBackup {
  appVersion?: string;
  schema: 'fireflyctrl-web-backup';
  version: 1;
  exportedAt: number;
  profiles: FireflyProfile[];
  animations: AnimationProjectData[];
  ledMapping: LedMappingData | null;
  preferences: UserPreferences;
}

export const fireflyDb = {
  async listProfiles(): Promise<FireflyProfile[]> {
    const all = await withStore<FireflyProfile[]>(STORES.PROFILES, 'readonly', (s) => s.getAll());
    if (all.length === 0) {
      for (const p of DEFAULT_PROFILES) {
        await this.saveProfile(p);
      }
      return [...DEFAULT_PROFILES];
    }
    return all
      .map(migrateProfile)
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
  },

  async saveProfile(profile: FireflyProfile): Promise<FireflyProfile> {
    const clean = migrateProfile({ ...profile, updatedAt: Date.now() });
    await withStore(STORES.PROFILES, 'readwrite', (s) => s.put(clean));
    return clean;
  },

  async deleteProfile(id: string): Promise<void> {
    await withStore(STORES.PROFILES, 'readwrite', (s) => s.delete(id));
  },

  async listAnimations(): Promise<AnimationProjectData[]> {
    const all = await withStore<AnimationProjectData[]>(STORES.ANIMATIONS, 'readonly', (s) =>
      s.getAll()
    );
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  },

  async saveAnimation(project: AnimationProjectData): Promise<AnimationProjectData> {
    const clean = { ...project, updatedAt: Date.now() };
    await withStore(STORES.ANIMATIONS, 'readwrite', (s) => s.put(clean));
    return clean;
  },

  async deleteAnimation(id: string): Promise<void> {
    await withStore(STORES.ANIMATIONS, 'readwrite', (s) => s.delete(id));
  },

  async getKv<T>(key: string): Promise<T | null> {
    const row = await withStore<{ key: string; value: T } | undefined>(STORES.KV, 'readonly', (s) =>
      s.get(key)
    );
    return row ? row.value : null;
  },

  async setKv<T>(key: string, value: T): Promise<void> {
    await withStore(STORES.KV, 'readwrite', (s) => s.put({ key, value }));
  },

  async getPreferences(): Promise<UserPreferences> {
    const saved = await this.getKv<Partial<UserPreferences> & Record<string, unknown>>('preferences');
    return sanitizePreferences(saved);
  },

  async savePreferences(prefs: UserPreferences): Promise<void> {
    await this.setKv('preferences', sanitizePreferences(prefs as UserPreferences & Record<string, unknown>));
  },

  async getLedMapping(): Promise<LedMappingData | null> {
    return this.getKv<LedMappingData>('led_mapping');
  },

  async saveLedMapping(data: LedMappingData): Promise<void> {
    await this.setKv('led_mapping', data);
  },

  async getFlashHistory(): Promise<FlashPersistenceData | null> {
    return this.getKv<FlashPersistenceData>('flash_history');
  },

  async saveFlashHistory(data: FlashPersistenceData): Promise<void> {
    await this.setKv('flash_history', data);
  },

  async exportFullBackup(): Promise<FullWorkspaceBackup> {
    const [profiles, animations, ledMapping, preferences] = await Promise.all([
      this.listProfiles(),
      this.listAnimations(),
      this.getLedMapping(),
      this.getPreferences(),
    ]);
    return {
      schema: 'fireflyctrl-web-backup',
      version: 1,
      appVersion: APP_VERSION,
      exportedAt: Date.now(),
      profiles,
      animations,
      ledMapping,
      preferences,
    };
  },

  async importFullBackup(backup: FullWorkspaceBackup): Promise<void> {
    if (!backup || backup.schema !== 'fireflyctrl-web-backup') {
      throw new Error('Invalid FireflyCtrl Web backup file.');
    }
    if (Array.isArray(backup.profiles)) {
      for (const p of backup.profiles) {
        await this.saveProfile(migrateProfile(p));
      }
    }
    if (Array.isArray(backup.animations)) {
      for (const a of backup.animations) {
        await this.saveAnimation(a);
      }
    }
    if (backup.ledMapping) {
      await this.saveLedMapping(backup.ledMapping);
    }
    if (backup.preferences) {
      await this.savePreferences(sanitizePreferences(backup.preferences as Partial<UserPreferences> & Record<string, unknown>));
    }
  },
};

export function exportProfileToJson(profile: FireflyProfile): string {
  return JSON.stringify(migrateProfile(profile), null, 2);
}

export function importProfileFromJson(jsonText: string): FireflyProfile {
  const parsed = JSON.parse(jsonText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || typeof parsed.name !== 'string' || !parsed.name.trim()) {
    throw new Error('Invalid FireflyCtrl profile JSON: missing "name" field.');
  }
  const mapped: Partial<FireflyProfile> = {
    name: String(parsed.name),
    type: parsed.type === 'per_key' ? 'per_key' : 'effect',
    mode: (parsed.mode as ModeName) || 'wave',
    brightness: Number(parsed.brightness ?? 48),
    speed: Number(parsed.speed ?? 4),
    direction: Number(parsed.direction ?? 0),
    colorSlot: ((parsed.colorSlot ?? parsed.color_slot) as ColorSlotName) || 'rainbow',
    customHex: String(parsed.customHex ?? parsed.custom_hex ?? '#00E5FF'),
    palette: Array.isArray(parsed.palette) ? (parsed.palette as string[]) : undefined,
    perKey: ((parsed.perKey ?? parsed.per_key) as Record<string, string>) || {},
    favorite: Boolean(parsed.favorite),
  };
  return migrateProfile(mapped);
}
