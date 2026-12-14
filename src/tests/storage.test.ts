import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import {
  exportProfileToJson,
  fireflyDb,
  importProfileFromJson,
} from '../storage/db';

describe('IndexedDB Profile Persistence & JSON Import/Export', () => {
  it('seeds default profiles, saves updates, and persists across queries', async () => {
    const defaults = await fireflyDb.listProfiles();
    expect(defaults.length).toBeGreaterThanOrEqual(8);

    const saved = await fireflyDb.saveProfile({
      ...defaults[0],
      id: 'prof_test_custom',
      name: 'Test Neon Studio',
      brightness: 55,
    });
    expect(saved.name).toBe('Test Neon Studio');

    const reloaded = await fireflyDb.listProfiles();
    expect(reloaded.some((p) => p.id === 'prof_test_custom')).toBe(true);

    await fireflyDb.deleteProfile('prof_test_custom');
    const afterDelete = await fireflyDb.listProfiles();
    expect(afterDelete.some((p) => p.id === 'prof_test_custom')).toBe(false);
  });

  it('exports and imports JSON including legacy Python FireflyCtrl v2 snake_case profiles', () => {
    const legacyPythonJson = JSON.stringify({
      version: 2,
      name: 'Kali Legacy',
      type: 'effect',
      mode: 'breathe',
      brightness: 50,
      speed: 3,
      direction: 0,
      color_slot: 'custom',
      custom_hex: '#A855F7',
      palette: ['#A855F7', '#7C3AED', '#C084FC', '#00E5FF', '#EC4899', '#6366F1', '#A855F7'],
      favorite: true,
    });

    const imported = importProfileFromJson(legacyPythonJson);
    expect(imported.name).toBe('Kali Legacy');
    expect(imported.colorSlot).toBe('custom');
    expect(imported.customHex).toBe('#A855F7');

    const roundTrip = importProfileFromJson(exportProfileToJson(imported));
    expect(roundTrip.name).toBe('Kali Legacy');
    expect(roundTrip.brightness).toBe(50);
  });

  it('strips legacy flashGuardBypass from persisted preferences and backups', async () => {
    await fireflyDb.setKv('preferences', {
      accentHex: '#00E5FF',
      flashGuardBypass: true,
    });
    const prefs = await fireflyDb.getPreferences();
    expect('flashGuardBypass' in prefs).toBe(false);
  });
});
