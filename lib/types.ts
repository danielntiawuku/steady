export type ActiveTab = 'today' | 'meals' | 'exercise' | 'progress' | 'settings';

export type WaistUnit = 'cm' | 'in';

export type MealSlot = 'breakfast' | 'lunch' | 'supper';

export type ActivityType = 'walk' | 'strength' | 'stretch' | 'other';

export type ReminderType =
  | 'morning_water'
  | 'breakfast'
  | 'lunch'
  | 'supper'
  | 'exercise'
  | 'stretch'
  | 'sleep';

export interface Profile {
  id: string;
  createdAt: string;
  schemaVersion: number;
  programStartDate: string; // YYYY-MM-DD
  waistUnit: WaistUnit;
  showWeightTracking: boolean;
  waterGoalGlasses: number;
  timerSoundEnabled: boolean;
  timerVibrateEnabled: boolean;
  userName?: string;
  onboardingCompleted?: boolean;
}

export interface ActiveTimerState {
  mode: 'countdown' | 'stopwatch';
  targetMinutes: number;
  timerType: ActivityType;
  isRunning: boolean;
  startedAtMs: number | null;
  baseElapsedMs: number;
  finishedNotified: boolean;
  dateKey: string;
}

export interface MealEntry {
  completed: boolean;
  optionId?: string;
  name: string;
  note?: string;
  hasProtein: boolean;
  hasVegetables: boolean;
  loggedAt?: string;
}

export interface DayRecord {
  date: string; // YYYY-MM-DD
  morningWater: boolean;
  waterGlasses: number;
  meals: {
    breakfast: MealEntry;
    lunch: MealEntry;
    supper: MealEntry;
  };
  stretched: boolean;
  sleptWell: boolean;
  avoidedSugaryDrinks: boolean;
  moderateOil: boolean;
  note: string;
}

export interface ActivityLog {
  id: string;
  date: string; // YYYY-MM-DD
  type: ActivityType;
  minutes: number;
  rounds?: number;
  note?: string;
  createdAt: string;
}

export interface Measurement {
  id: string;
  date: string; // YYYY-MM-DD
  waistCm?: number; // Stored internally in cm for lossless unit switching
  weightKg?: number; // Optional — never required, no hard-coded target
  note?: string;
  createdAt: string;
}

export interface Reminder {
  id: string;
  type: ReminderType;
  label: string;
  description: string;
  time: string; // HH:MM (24h)
  enabled: boolean;
}

export interface AppData {
  schemaVersion: number;
  profile: Profile;
  days: Record<string, DayRecord>;
  activities: ActivityLog[];
  measurements: Measurement[];
  reminders: Reminder[];
  activeTimer?: ActiveTimerState | null;
  checkedStrengthMoves?: string[];
  strengthRounds?: number;
}

export interface MealOption {
  id: string;
  slot: MealSlot;
  name: string;
  portionNote: string;
  defaultProtein: boolean;
  defaultVegetables: boolean;
  tags: string[];
  description: string;
}

export interface ExercisePhase {
  id: string;
  weeksLabel: string;
  minWeek: number;
  maxWeek: number;
  walkingTarget: string;
  walkingMinutes: number;
  walkingDaysPerWeek: number;
  strengthDaysPerWeek: number;
  strengthRounds: string;
  defaultRounds: number;
  guidance: string;
}

export interface StrengthMove {
  id: string;
  name: string;
  reps: string;
  tip: string;
}
