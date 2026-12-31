import { addDays, getProgramWeekNumber, getWeekDays, getWeekStart, toDateKey } from './date-utils';
import { EXERCISE_PHASES, WEEKLY_ACTIVE_GOAL_MINUTES } from './routine-data';
import type { ActivityLog, AppData, DayRecord, ExercisePhase, WaistUnit } from './types';

export function cmToInches(cm: number): number {
  return Number((cm / 2.54).toFixed(1));
}

export function inchesToCm(inches: number): number {
  return Number((inches * 2.54).toFixed(1));
}

export function formatWaist(cm: number, unit: WaistUnit): string {
  const val = unit === 'in' ? cmToInches(cm) : cm;
  return `${val.toFixed(1)} ${unit}`;
}

export function getPhaseForWeek(weekNumber: number): ExercisePhase {
  if (weekNumber <= 2) return EXERCISE_PHASES[0];
  if (weekNumber <= 4) return EXERCISE_PHASES[1];
  return EXERCISE_PHASES[2];
}

export function getCurrentPhase(programStartDate: string, todayKey: string = toDateKey()): {
  weekNumber: number;
  phase: ExercisePhase;
} {
  const weekNumber = getProgramWeekNumber(programStartDate, todayKey);
  return {
    weekNumber,
    phase: getPhaseForWeek(weekNumber),
  };
}

export function getWeeklyMinutes(activities: ActivityLog[], referenceDateKey: string): number {
  const weekDays = new Set(getWeekDays(referenceDateKey));
  return activities
    .filter((act) => weekDays.has(act.date))
    .reduce((sum, act) => sum + act.minutes, 0);
}

export function getWeeklyActivityBreakdown(activities: ActivityLog[], referenceDateKey: string): {
  totalMinutes: number;
  walkMinutes: number;
  strengthSessions: number;
  stretchMinutes: number;
  progressRatio: number;
} {
  const weekDays = new Set(getWeekDays(referenceDateKey));
  let walkMinutes = 0;
  let strengthSessions = 0;
  let stretchMinutes = 0;
  let totalMinutes = 0;

  for (const act of activities) {
    if (!weekDays.has(act.date)) continue;
    totalMinutes += act.minutes;
    if (act.type === 'walk') walkMinutes += act.minutes;
    if (act.type === 'strength') strengthSessions += 1;
    if (act.type === 'stretch') stretchMinutes += act.minutes;
  }

  return {
    totalMinutes,
    walkMinutes,
    strengthSessions,
    stretchMinutes,
    progressRatio: Math.min(1, totalMinutes / WEEKLY_ACTIVE_GOAL_MINUTES),
  };
}

export function getRecentWeeklyTotals(
  activities: ActivityLog[],
  endDateKey: string,
  weeksCount: number = 6
): Array<{ weekStart: string; label: string; minutes: number }> {
  const currentWeekStart = getWeekStart(endDateKey);
  return Array.from({ length: weeksCount }, (_, idx) => {
    const offsetWeeks = idx - (weeksCount - 1);
    const weekStart = addDays(currentWeekStart, offsetWeeks * 7);
    const weekDays = new Set(getWeekDays(weekStart));
    const minutes = activities
      .filter((a) => weekDays.has(a.date))
      .reduce((sum, a) => sum + a.minutes, 0);

    const [y, m, d] = weekStart.split('-').map(Number);
    const label = new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });

    return {
      weekStart,
      label: idx === weeksCount - 1 ? 'This wk' : label,
      minutes,
    };
  });
}

/** Counts calm daily routine check-ins (out of 8 gentle signals — never framed as pass/fail). */
export function getDayHabitScore(day: DayRecord | undefined, activitiesForDay: ActivityLog[]): {
  completed: number;
  total: number;
} {
  const total = 8;
  if (!day && activitiesForDay.length === 0) return { completed: 0, total };
  let completed = 0;
  if (day?.morningWater) completed += 1;
  if ((day?.waterGlasses ?? 0) >= 6) completed += 1;
  if (day?.meals.breakfast.completed) completed += 1;
  if (day?.meals.lunch.completed) completed += 1;
  if (day?.meals.supper.completed) completed += 1;
  if (activitiesForDay.length > 0) completed += 1;
  if (day?.stretched) completed += 1;
  if (day?.sleptWell) completed += 1;
  return { completed, total };
}

export function getDayMealCount(day: DayRecord | undefined): number {
  if (!day) return 0;
  return [day.meals.breakfast.completed, day.meals.lunch.completed, day.meals.supper.completed].filter(
    Boolean
  ).length;
}

export function getConsistentDaysCount(data: AppData, dateKeys: string[]): number {
  let count = 0;
  for (const key of dateKeys) {
    const acts = data.activities.filter((a) => a.date === key);
    const { completed } = getDayHabitScore(data.days[key], acts);
    if (completed >= 1) count += 1;
  }
  return count;
}

export function getActivityTypeLabel(type: ActivityLog['type']): string {
  switch (type) {
    case 'walk':
      return 'Walk';
    case 'strength':
      return 'Strength round';
    case 'stretch':
      return 'Stretching';
    case 'other':
      return 'Gentle movement';
  }
}
