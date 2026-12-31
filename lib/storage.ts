import { toDateKey } from './date-utils';
import { DEFAULT_REMINDERS, SCHEMA_VERSION } from './routine-data';
import type { ActivityLog, AppData, DayRecord, MealEntry, Measurement, Reminder } from './types';

const STORAGE_KEY = 'steady_journal_v1';

interface CapacitorPreferencesPlugin {
  get: (options: { key: string }) => Promise<{ value: string | null }>;
  set: (options: { key: string; value: string }) => Promise<void>;
  remove: (options: { key: string }) => Promise<void>;
}

function getCapacitorPreferences(): CapacitorPreferencesPlugin | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    Capacitor?: { Plugins?: { Preferences?: CapacitorPreferencesPlugin } };
  };
  return w.Capacitor?.Plugins?.Preferences ?? null;
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyMeal(): MealEntry {
  return {
    completed: false,
    name: '',
    note: '',
    hasProtein: false,
    hasVegetables: false,
  };
}

export function createEmptyDay(date: string): DayRecord {
  return {
    date,
    morningWater: false,
    waterGlasses: 0,
    meals: {
      breakfast: createEmptyMeal(),
      lunch: createEmptyMeal(),
      supper: createEmptyMeal(),
    },
    stretched: false,
    sleptWell: false,
    avoidedSugaryDrinks: false,
    moderateOil: false,
    note: '',
  };
}

export function createDefaultData(): AppData {
  const today = toDateKey();
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      id: generateId(),
      createdAt: new Date().toISOString(),
      schemaVersion: SCHEMA_VERSION,
      programStartDate: today,
      waistUnit: 'cm',
      showWeightTracking: false,
      waterGoalGlasses: 8,
    },
    days: {},
    activities: [],
    measurements: [],
    reminders: DEFAULT_REMINDERS.map((r) => ({ ...r })),
  };
}

/** Migrate older saved envelopes forward cleanly instead of discarding data. */
export function migrateAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') {
    return createDefaultData();
  }
  const candidate = raw as Partial<AppData>;
  const base = createDefaultData();

  const profile = {
    ...base.profile,
    ...(candidate.profile && typeof candidate.profile === 'object' ? candidate.profile : {}),
    schemaVersion: SCHEMA_VERSION,
  };
  if (!profile.id || typeof profile.id !== 'string') {
    profile.id = generateId();
  }
  if (!profile.programStartDate || typeof profile.programStartDate !== 'string') {
    profile.programStartDate = toDateKey();
  }
  if (profile.waistUnit !== 'cm' && profile.waistUnit !== 'in') {
    profile.waistUnit = 'cm';
  }
  if (typeof profile.waterGoalGlasses !== 'number' || profile.waterGoalGlasses < 4 || profile.waterGoalGlasses > 16) {
    profile.waterGoalGlasses = 8;
  }

  const days: Record<string, DayRecord> = {};
  if (candidate.days && typeof candidate.days === 'object') {
    for (const [dateKey, value] of Object.entries(candidate.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !value || typeof value !== 'object') continue;
      const d = value as Partial<DayRecord>;
      days[dateKey] = {
        ...createEmptyDay(dateKey),
        ...d,
        date: dateKey,
        waterGlasses: typeof d.waterGlasses === 'number' && d.waterGlasses >= 0 ? Math.min(20, d.waterGlasses) : 0,
        meals: {
          breakfast: { ...createEmptyMeal(), ...(d.meals?.breakfast ?? {}) },
          lunch: { ...createEmptyMeal(), ...(d.meals?.lunch ?? {}) },
          supper: { ...createEmptyMeal(), ...(d.meals?.supper ?? {}) },
        },
        note: typeof d.note === 'string' ? d.note : '',
      };
    }
  }

  const activities: ActivityLog[] = Array.isArray(candidate.activities)
    ? candidate.activities
        .filter((item): item is ActivityLog => {
          return (
            Boolean(item) &&
            typeof item === 'object' &&
            typeof item.date === 'string' &&
            typeof item.minutes === 'number' &&
            item.minutes > 0
          );
        })
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : generateId(),
          date: item.date,
          type:
            item.type === 'walk' ||
            item.type === 'strength' ||
            item.type === 'stretch' ||
            item.type === 'other'
              ? item.type
              : 'walk',
          minutes: Math.round(item.minutes),
          rounds: typeof item.rounds === 'number' && item.rounds > 0 ? item.rounds : undefined,
          note: typeof item.note === 'string' ? item.note : undefined,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        }))
    : [];

  const measurements: Measurement[] = Array.isArray(candidate.measurements)
    ? candidate.measurements
        .filter((item): item is Measurement => {
          return (
            Boolean(item) &&
            typeof item === 'object' &&
            typeof item.date === 'string' &&
            (typeof item.waistCm === 'number' || typeof item.weightKg === 'number')
          );
        })
        .map((item) => ({
          id: typeof item.id === 'string' && item.id ? item.id : generateId(),
          date: item.date,
          waistCm: typeof item.waistCm === 'number' && item.waistCm > 0 ? Number(item.waistCm.toFixed(1)) : undefined,
          weightKg: typeof item.weightKg === 'number' && item.weightKg > 0 ? Number(item.weightKg.toFixed(1)) : undefined,
          note: typeof item.note === 'string' ? item.note : undefined,
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        }))
    : [];

  const reminders: Reminder[] =
    Array.isArray(candidate.reminders) && candidate.reminders.length > 0
      ? DEFAULT_REMINDERS.map((def) => {
          const existing = candidate.reminders?.find((r) => r && r.type === def.type);
          if (!existing) return { ...def };
          return {
            ...def,
            id: typeof existing.id === 'string' ? existing.id : def.id,
            time:
              typeof existing.time === 'string' && /^\d{2}:\d{2}$/.test(existing.time)
                ? existing.time
                : def.time,
            enabled: typeof existing.enabled === 'boolean' ? existing.enabled : def.enabled,
          };
        })
      : base.reminders;

  return {
    schemaVersion: SCHEMA_VERSION,
    profile,
    days,
    activities,
    measurements,
    reminders,
  };
}

export async function loadAppData(): Promise<AppData> {
  if (typeof window === 'undefined') {
    return createDefaultData();
  }

  try {
    const capPrefs = getCapacitorPreferences();
    let rawString: string | null = null;

    if (capPrefs) {
      const result = await capPrefs.get({ key: STORAGE_KEY });
      rawString = result.value;
    } else {
      rawString = window.localStorage.getItem(STORAGE_KEY);
    }

    if (!rawString) {
      const fresh = createDefaultData();
      await saveAppData(fresh);
      return fresh;
    }

    const parsed = JSON.parse(rawString);
    return migrateAppData(parsed);
  } catch {
    return createDefaultData();
  }
}

export async function saveAppData(data: AppData): Promise<void> {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify({
    ...data,
    schemaVersion: SCHEMA_VERSION,
  });

  const capPrefs = getCapacitorPreferences();
  if (capPrefs) {
    await capPrefs.set({ key: STORAGE_KEY, value: serialized });
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, serialized);
}

export function getStorageBackendLabel(): 'Capacitor Preferences (on-device)' | 'Browser local storage (on-device)' {
  return getCapacitorPreferences()
    ? 'Capacitor Preferences (on-device)'
    : 'Browser local storage (on-device)';
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  data?: AppData;
  summary?: {
    daysCount: number;
    activitiesCount: number;
    measurementsCount: number;
    remindersCount: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'That file does not look like a Steady backup.' };
    }
    const obj = parsed as Record<string, unknown>;
    if (!('profile' in obj) && !('days' in obj) && !('activities' in obj)) {
      return {
        valid: false,
        error: 'This JSON file is missing expected journal records (profile, days, or activities).',
      };
    }
    const migrated = migrateAppData(parsed);
    return {
      valid: true,
      data: migrated,
      summary: {
        daysCount: Object.keys(migrated.days).length,
        activitiesCount: migrated.activities.length,
        measurementsCount: migrated.measurements.length,
        remindersCount: migrated.reminders.length,
      },
    };
  } catch {
    return {
      valid: false,
      error: 'Could not read that file. Please choose a valid .json backup exported from Steady.',
    };
  }
}

export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const mergedDays: Record<string, DayRecord> = { ...current.days };
  for (const [dateKey, incDay] of Object.entries(incoming.days)) {
    const cur = mergedDays[dateKey];
    if (!cur) {
      mergedDays[dateKey] = incDay;
    } else {
      mergedDays[dateKey] = {
        ...cur,
        morningWater: cur.morningWater || incDay.morningWater,
        waterGlasses: Math.max(cur.waterGlasses, incDay.waterGlasses),
        stretched: cur.stretched || incDay.stretched,
        sleptWell: cur.sleptWell || incDay.sleptWell,
        avoidedSugaryDrinks: cur.avoidedSugaryDrinks || incDay.avoidedSugaryDrinks,
        moderateOil: cur.moderateOil || incDay.moderateOil,
        meals: {
          breakfast: cur.meals.breakfast.completed ? cur.meals.breakfast : incDay.meals.breakfast,
          lunch: cur.meals.lunch.completed ? cur.meals.lunch : incDay.meals.lunch,
          supper: cur.meals.supper.completed ? cur.meals.supper : incDay.meals.supper,
        },
        note: cur.note || incDay.note,
      };
    }
  }

  const activityIds = new Set(current.activities.map((a) => a.id));
  const mergedActivities = [...current.activities];
  for (const act of incoming.activities) {
    if (!activityIds.has(act.id)) {
      mergedActivities.push(act);
    }
  }

  const measurementIds = new Set(current.measurements.map((m) => m.id));
  const mergedMeasurements = [...current.measurements];
  for (const m of incoming.measurements) {
    if (!measurementIds.has(m.id)) {
      mergedMeasurements.push(m);
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: current.profile,
    days: mergedDays,
    activities: mergedActivities,
    measurements: mergedMeasurements,
    reminders: current.reminders,
  };
}
