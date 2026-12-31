import { toDateKey } from './date-utils';
import { DEFAULT_REMINDERS, SCHEMA_VERSION } from './routine-data';
import type {
  ActiveTimerState,
  ActivityLog,
  AppData,
  DayRecord,
  MealEntry,
  Measurement,
  Reminder,
} from './types';

const STORAGE_KEY = 'steady_journal_v1';
const SNAPSHOT_KEY = 'steady_journal_v1_last_snapshot';
const CORRUPT_BACKUP_KEY = 'steady_journal_v1_corrupt_latest';

interface CapacitorPreferencesPlugin {
  get: (options: { key: string }) => Promise<{ value: string | null }>;
  set: (options: { key: string; value: string }) => Promise<void>;
  remove: (options: { key: string }) => Promise<void>;
}

interface CapacitorFilesystemPlugin {
  writeFile: (options: {
    path: string;
    data: string;
    directory: string;
    encoding?: string;
  }) => Promise<{ uri: string }>;
}

interface CapacitorSharePlugin {
  share: (options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }) => Promise<unknown>;
}

function getCapacitorPlugins(): {
  Preferences?: CapacitorPreferencesPlugin;
  Filesystem?: CapacitorFilesystemPlugin;
  Share?: CapacitorSharePlugin;
} {
  if (typeof window === 'undefined') return {};
  const w = window as unknown as {
    Capacitor?: {
      Plugins?: {
        Preferences?: CapacitorPreferencesPlugin;
        Filesystem?: CapacitorFilesystemPlugin;
        Share?: CapacitorSharePlugin;
      };
    };
  };
  return w.Capacitor?.Plugins ?? {};
}

function getCapacitorPreferences(): CapacitorPreferencesPlugin | null {
  return getCapacitorPlugins().Preferences ?? null;
}

async function readRawKey(key: string): Promise<string | null> {
  const capPrefs = getCapacitorPreferences();
  if (capPrefs) {
    const result = await capPrefs.get({ key });
    return result.value;
  }
  return window.localStorage.getItem(key);
}

async function writeRawKey(key: string, value: string): Promise<void> {
  const capPrefs = getCapacitorPreferences();
  if (capPrefs) {
    await capPrefs.set({ key, value });
    return;
  }
  window.localStorage.setItem(key, value);
}

async function removeRawKey(key: string): Promise<void> {
  const capPrefs = getCapacitorPreferences();
  if (capPrefs) {
    await capPrefs.remove({ key });
    return;
  }
  window.localStorage.removeItem(key);
}

// Serialized write queue so rapid consecutive taps never persist out of order.
let writeQueue: Promise<unknown> = Promise.resolve();

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export interface LoadDetailedResult {
  data: AppData;
  recoveredFromCorruption: boolean;
  corruptBackupRaw?: string;
  errorMessage?: string;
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
      timerSoundEnabled: true,
      timerVibrateEnabled: true,
      userName: '',
      onboardingCompleted: false,
    },
    days: {},
    activities: [],
    measurements: [],
    reminders: DEFAULT_REMINDERS.map((r) => ({ ...r })),
    activeTimer: null,
    checkedStrengthMoves: [],
    strengthRounds: undefined,
  };
}

function sanitizeActiveTimer(raw: unknown): ActiveTimerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Partial<ActiveTimerState>;
  const mode = t.mode === 'stopwatch' ? 'stopwatch' : 'countdown';
  const timerType =
    t.timerType === 'walk' ||
    t.timerType === 'strength' ||
    t.timerType === 'stretch' ||
    t.timerType === 'other'
      ? t.timerType
      : 'walk';
  const targetMinutes =
    typeof t.targetMinutes === 'number' && Number.isFinite(t.targetMinutes)
      ? Math.max(1, Math.min(240, Math.round(t.targetMinutes)))
      : 15;
  const baseElapsedMs =
    typeof t.baseElapsedMs === 'number' && Number.isFinite(t.baseElapsedMs)
      ? Math.max(0, t.baseElapsedMs)
      : 0;
  const startedAtMs =
    typeof t.startedAtMs === 'number' && Number.isFinite(t.startedAtMs)
      ? t.startedAtMs
      : null;
  const isRunning = Boolean(t.isRunning) && startedAtMs !== null;
  const dateKey =
    typeof t.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.dateKey)
      ? t.dateKey
      : toDateKey();

  return {
    mode,
    targetMinutes,
    timerType,
    isRunning,
    startedAtMs: isRunning ? startedAtMs : null,
    baseElapsedMs,
    finishedNotified: Boolean(t.finishedNotified),
    dateKey,
  };
}

interface MigrationStats {
  skippedDays: number;
  skippedActivities: number;
  skippedMeasurements: number;
  clampedWaterCount: number;
}

function migrateAppDataWithStats(raw: unknown): { data: AppData; stats: MigrationStats } {
  const stats: MigrationStats = {
    skippedDays: 0,
    skippedActivities: 0,
    skippedMeasurements: 0,
    clampedWaterCount: 0,
  };

  if (!raw || typeof raw !== 'object') {
    return { data: createDefaultData(), stats };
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
  if (!profile.programStartDate || typeof profile.programStartDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(profile.programStartDate)) {
    profile.programStartDate = toDateKey();
  }
  if (profile.waistUnit !== 'cm' && profile.waistUnit !== 'in') {
    profile.waistUnit = 'cm';
  }
  if (typeof profile.waterGoalGlasses !== 'number' || profile.waterGoalGlasses < 4 || profile.waterGoalGlasses > 16) {
    profile.waterGoalGlasses = 8;
  }
  if (typeof profile.timerSoundEnabled !== 'boolean') {
    profile.timerSoundEnabled = true;
  }
  if (typeof profile.timerVibrateEnabled !== 'boolean') {
    profile.timerVibrateEnabled = true;
  }
  profile.userName =
    typeof profile.userName === 'string' ? profile.userName.trim().slice(0, 40) : '';
  profile.onboardingCompleted = Boolean(profile.onboardingCompleted);

  const days: Record<string, DayRecord> = {};
  if (candidate.days && typeof candidate.days === 'object') {
    for (const [dateKey, value] of Object.entries(candidate.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !value || typeof value !== 'object') {
        stats.skippedDays += 1;
        continue;
      }
      const d = value as Partial<DayRecord>;
      const rawWater = typeof d.waterGlasses === 'number' && Number.isFinite(d.waterGlasses) ? d.waterGlasses : 0;
      const clampedWater = Math.max(0, Math.min(20, Math.round(rawWater)));
      if (clampedWater !== rawWater && rawWater > 20) stats.clampedWaterCount += 1;

      days[dateKey] = {
        ...createEmptyDay(dateKey),
        ...d,
        date: dateKey,
        waterGlasses: clampedWater,
        meals: {
          breakfast: { ...createEmptyMeal(), ...(d.meals?.breakfast ?? {}) },
          lunch: { ...createEmptyMeal(), ...(d.meals?.lunch ?? {}) },
          supper: { ...createEmptyMeal(), ...(d.meals?.supper ?? {}) },
        },
        note: typeof d.note === 'string' ? d.note : '',
      };
    }
  }

  const activities: ActivityLog[] = [];
  if (Array.isArray(candidate.activities)) {
    for (const item of candidate.activities) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
        typeof item.minutes !== 'number' ||
        !Number.isFinite(item.minutes) ||
        item.minutes <= 0
      ) {
        stats.skippedActivities += 1;
        continue;
      }
      activities.push({
        id: typeof item.id === 'string' && item.id ? item.id : generateId(),
        date: item.date,
        type:
          item.type === 'walk' ||
          item.type === 'strength' ||
          item.type === 'stretch' ||
          item.type === 'other'
            ? item.type
            : 'walk',
        minutes: Math.max(1, Math.min(600, Math.round(item.minutes))),
        rounds: typeof item.rounds === 'number' && item.rounds > 0 ? Math.round(item.rounds) : undefined,
        note: typeof item.note === 'string' ? item.note : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      });
    }
  }

  const measurements: Measurement[] = [];
  if (Array.isArray(candidate.measurements)) {
    for (const item of candidate.measurements) {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(item.date) ||
        (typeof item.waistCm !== 'number' && typeof item.weightKg !== 'number')
      ) {
        stats.skippedMeasurements += 1;
        continue;
      }
      measurements.push({
        id: typeof item.id === 'string' && item.id ? item.id : generateId(),
        date: item.date,
        waistCm:
          typeof item.waistCm === 'number' && Number.isFinite(item.waistCm) && item.waistCm > 0
            ? Number(item.waistCm.toFixed(1))
            : undefined,
        weightKg:
          typeof item.weightKg === 'number' && Number.isFinite(item.weightKg) && item.weightKg > 0
            ? Number(item.weightKg.toFixed(1))
            : undefined,
        note: typeof item.note === 'string' ? item.note : undefined,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
      });
    }
  }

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

  const checkedStrengthMoves = Array.isArray(candidate.checkedStrengthMoves)
    ? candidate.checkedStrengthMoves.filter((id): id is string => typeof id === 'string')
    : [];

  const strengthRounds =
    typeof candidate.strengthRounds === 'number' &&
    candidate.strengthRounds >= 1 &&
    candidate.strengthRounds <= 5
      ? Math.round(candidate.strengthRounds)
      : undefined;

  return {
    data: {
      schemaVersion: SCHEMA_VERSION,
      profile,
      days,
      activities,
      measurements,
      reminders,
      activeTimer: sanitizeActiveTimer(candidate.activeTimer),
      checkedStrengthMoves,
      strengthRounds,
    },
    stats,
  };
}

/** Migrate older saved envelopes forward cleanly instead of discarding data. */
export function migrateAppData(raw: unknown): AppData {
  return migrateAppDataWithStats(raw).data;
}

export async function loadAppDataDetailed(): Promise<LoadDetailedResult> {
  if (typeof window === 'undefined') {
    return { data: createDefaultData(), recoveredFromCorruption: false };
  }

  let rawString: string | null = null;
  try {
    rawString = await readRawKey(STORAGE_KEY);
  } catch (err) {
    return {
      data: createDefaultData(),
      recoveredFromCorruption: true,
      errorMessage:
        err instanceof Error
          ? `Could not read saved data (${err.message}). Changes may not save until storage is available.`
          : 'Could not read saved data from this device.',
    };
  }

  if (!rawString) {
    const fresh = createDefaultData();
    await saveAppData(fresh);
    return { data: fresh, recoveredFromCorruption: false };
  }

  try {
    const parsed = JSON.parse(rawString);
    return {
      data: migrateAppData(parsed),
      recoveredFromCorruption: false,
    };
  } catch {
    // Preserve raw unreadable data under a single fixed key so repeated reloads never fill storage!
    try {
      await writeRawKey(CORRUPT_BACKUP_KEY, rawString);
    } catch {
      // Ignore secondary failure; rawString is also returned to UI for recovery download
    }
    return {
      data: createDefaultData(),
      recoveredFromCorruption: true,
      corruptBackupRaw: rawString,
      errorMessage:
        'Saved journal data could not be read cleanly. A safety copy was kept so you can download it before making new entries.',
    };
  }
}

export async function loadAppData(): Promise<AppData> {
  const res = await loadAppDataDetailed();
  return res.data;
}

export function saveAppData(data: AppData): Promise<SaveResult> {
  if (typeof window === 'undefined') return Promise.resolve({ ok: true });
  const serialized = JSON.stringify({
    ...data,
    schemaVersion: SCHEMA_VERSION,
  });

  const task = writeQueue.then(async (): Promise<SaveResult> => {
    try {
      await writeRawKey(STORAGE_KEY, serialized);
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'QuotaExceededError'
          ? 'Device storage is full — export a JSON backup and free some space.'
          : 'Could not save this change on device storage. Please export a backup if this continues.';
      return { ok: false, error: msg };
    }
  });

  // Never let a rejected promise poison future writes in the queue
  writeQueue = task.catch(() => ({ ok: false }));
  return task;
}

export async function saveUndoSnapshot(data: AppData): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await writeRawKey(SNAPSHOT_KEY, JSON.stringify({ ...data, schemaVersion: SCHEMA_VERSION }));
  } catch {
    // Best-effort safety net
  }
}

export async function loadUndoSnapshot(): Promise<AppData | null> {
  if (typeof window === 'undefined') return null;
  try {
    const raw = await readRawKey(SNAPSHOT_KEY);
    if (!raw) return null;
    return migrateAppData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function clearUndoSnapshot(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await removeRawKey(SNAPSHOT_KEY);
  } catch {
    // Ignore
  }
}

export interface ExportResult {
  method: 'native' | 'share' | 'download' | 'failed';
  filename: string;
  jsonText: string;
  error?: string;
}

export async function exportTextFile(
  filename: string,
  text: string,
  mimeType: string = 'application/json',
  shareTitle: string = 'Steady Journal Backup'
): Promise<ExportResult> {
  const { Filesystem, Share } = getCapacitorPlugins();

  // 1. Native Android APK path: write to Cache and open the native Share sheet
  if (Filesystem && Share) {
    try {
      const fileResult = await Filesystem.writeFile({
        path: filename,
        data: text,
        directory: 'CACHE',
        encoding: 'utf8',
      });
      await Share.share({
        title: shareTitle,
        text: `Saved ${toDateKey()}`,
        url: fileResult.uri,
        dialogTitle: 'Save or share your Steady file',
      });
      return { method: 'native', filename, jsonText: text };
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/cancel/i.test(msg)) {
        return { method: 'native', filename, jsonText: text };
      }
    }
  }

  // 2. Try standard browser file download
  try {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { method: 'download', filename, jsonText: text };
  } catch {
    // Fall through to Web Share
  }

  // 3. Fallback: Web Share API with file if supported
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([text], filename, { type: mimeType });
      await navigator.share({ files: [file], title: shareTitle });
      return { method: 'share', filename, jsonText: text };
    }
  } catch {
    // Fall through to failed/copy-text fallback
  }

  return {
    method: 'failed',
    filename,
    jsonText: text,
    error: 'Direct file download was blocked on this device. Copy the text instead.',
  };
}

export async function exportBackupFile(data: AppData): Promise<ExportResult> {
  const filename = `steady-backup-${toDateKey()}.json`;
  const jsonText = JSON.stringify({ ...data, schemaVersion: SCHEMA_VERSION }, null, 2);
  return exportTextFile(filename, jsonText, 'application/json', 'Steady Journal Backup');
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
    skippedCount: number;
    clampedWaterCount: number;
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
    const { data: migrated, stats } = migrateAppDataWithStats(parsed);
    const skippedCount =
      stats.skippedDays + stats.skippedActivities + stats.skippedMeasurements;
    return {
      valid: true,
      data: migrated,
      summary: {
        daysCount: Object.keys(migrated.days).length,
        activitiesCount: migrated.activities.length,
        measurementsCount: migrated.measurements.length,
        remindersCount: migrated.reminders.length,
        skippedCount,
        clampedWaterCount: stats.clampedWaterCount,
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
      const combinedNote =
        cur.note && incDay.note && cur.note.trim() !== incDay.note.trim()
          ? `${cur.note.trim()}\n${incDay.note.trim()}`
          : cur.note || incDay.note;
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
        note: combinedNote,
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

  const mergedUserName = (current.profile.userName?.trim() || incoming.profile.userName?.trim() || '').slice(0, 40);
  const mergedOnboarding = Boolean(
    current.profile.onboardingCompleted || incoming.profile.onboardingCompleted
  );

  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      ...current.profile,
      userName: mergedUserName,
      onboardingCompleted: mergedOnboarding,
    },
    days: mergedDays,
    activities: mergedActivities,
    measurements: mergedMeasurements,
    reminders: current.reminders,
    activeTimer: current.activeTimer ?? incoming.activeTimer ?? null,
    checkedStrengthMoves: current.checkedStrengthMoves ?? incoming.checkedStrengthMoves ?? [],
    strengthRounds: current.strengthRounds ?? incoming.strengthRounds,
  };
}
