'use client';

import {
  Droplets,
  Minus,
  Plus,
  Utensils,
  Footprints,
  Leaf,
  ChevronRight,
} from 'lucide-react';
import {
  formatFriendlyDate,
  formatLongDate,
  getDayNumber,
  getGreetingByHour,
  getWeekDays,
  getWeekdayLetter,
  toDateKey,
} from '@/lib/date-utils';
import {
  getActivityTypeLabel,
  getCurrentPhase,
  getDayHabitScore,
  getDayMealCount,
  getWeeklyActivityBreakdown,
} from '@/lib/analytics';
import { APP_MOTTO, WEEKLY_ACTIVE_GOAL_MINUTES } from '@/lib/routine-data';
import type { ActivityLog, AppData, DayRecord, MealSlot } from '@/lib/types';
import { CheckRow, ProgressRing, ResilientImage } from './ui-primitives';

interface TodayViewProps {
  data: AppData;
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  onUpdateDay: (dateKey: string, updater: (prev: DayRecord) => DayRecord) => void;
  onOpenMealPicker: (slot: MealSlot) => void;
  onJumpToExercise: () => void;
  onJumpToMeals: (slot?: MealSlot) => void;
  dayRecord: DayRecord;
  activitiesForDay: ActivityLog[];
}

export function TodayView({
  data,
  selectedDate,
  onSelectDate,
  onUpdateDay,
  onOpenMealPicker,
  onJumpToExercise,
  onJumpToMeals,
  dayRecord,
  activitiesForDay,
}: TodayViewProps) {
  const todayKey = toDateKey();
  const weekDays = getWeekDays(selectedDate);
  const weeklyStats = getWeeklyActivityBreakdown(data.activities, selectedDate);
  const { weekNumber, phase } = getCurrentPhase(data.profile.programStartDate, todayKey);
  const mealsDone = getDayMealCount(dayRecord);
  const dayActiveMinutes = activitiesForDay.reduce((sum, a) => sum + a.minutes, 0);
  const { completed: checkCount, total: checkTotal } = getDayHabitScore(dayRecord, activitiesForDay);

  const adjustWater = (delta: number) => {
    onUpdateDay(selectedDate, (prev) => {
      const next = Math.max(0, Math.min(20, prev.waterGlasses + delta));
      return {
        ...prev,
        waterGlasses: next,
        morningWater: next > 0 && delta > 0 ? true : prev.morningWater,
      };
    });
  };

  const toggleMealComplete = (slot: MealSlot) => {
    const current = dayRecord.meals[slot];
    if (!current.completed && !current.name) {
      onOpenMealPicker(slot);
      return;
    }
    onUpdateDay(selectedDate, (prev) => ({
      ...prev,
      meals: {
        ...prev.meals,
        [slot]: {
          ...prev.meals[slot],
          completed: !prev.meals[slot].completed,
        },
      },
    }));
  };

  const displayName = data.profile.userName?.trim();
  const greeting =
    selectedDate === todayKey
      ? displayName
        ? `${getGreetingByHour()}, ${displayName}`
        : getGreetingByHour()
      : formatFriendlyDate(selectedDate, todayKey);

  return (
    <div className="space-y-6 lg:space-y-8">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
          <div>
            <p className="text-[13px] text-ink-muted">
              {formatLongDate(selectedDate)}
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span>Week {weekNumber}</span>
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span>{phase.weeksLabel}</span>
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink mt-2 text-balance">
              {greeting}
            </h1>
            <p className="text-[15px] text-ink-muted mt-2 max-w-[46ch] leading-relaxed">
              {APP_MOTTO} Focus on steady meals, water, gentle movement, and rest.
            </p>
          </div>

          {/* 7-day selector strip */}
          <div className="mt-6 pt-4 border-t border-hairline">
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {weekDays.map((key) => {
                const isSelected = key === selectedDate;
                const isToday = key === todayKey;
                const acts = data.activities.filter((a) => a.date === key);
                const score = getDayHabitScore(data.days[key], acts).completed;
                const hasActivity = score > 0;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectDate(key)}
                    className={`flex flex-col items-center justify-center min-h-[54px] rounded-2xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage ${
                      isSelected
                        ? 'bg-sage text-cream'
                        : 'hover:bg-linen text-ink'
                    }`}
                  >
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected ? 'text-cream/85' : 'text-ink-muted'
                      }`}
                    >
                      {getWeekdayLetter(key)}
                    </span>
                    <span
                      className={`text-[15px] font-semibold tabular-nums mt-0.5 ${
                        isSelected ? 'text-cream' : isToday ? 'text-sage' : 'text-ink'
                      }`}
                    >
                      {getDayNumber(key)}
                    </span>
                    <span
                      className={`w-1.5 h-1.5 rounded-full mt-1 ${
                        isSelected
                          ? hasActivity
                            ? 'bg-cream'
                            : 'bg-cream/30'
                          : hasActivity
                          ? 'bg-sage'
                          : 'bg-transparent'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-5 relative rounded-3xl overflow-hidden border border-hairline min-h-[240px]">
          <ResilientImage
            src="/images/morning-wellness.jpg"
            alt="Glass of chilled water beside an open cream journal and a sage eucalyptus sprig"
            fallbackLabel="Steady morning routine"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-ink/10 to-transparent flex flex-col justify-end p-6">
            <p className="text-[13px] text-cream/90 leading-relaxed max-w-[34ch]">
              Chilled water is perfectly fine. Drink steadily through classes and study time.
            </p>
          </div>
        </div>
      </section>

      {/* Summary Strip */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-paper border border-hairline rounded-2xl p-4 flex flex-col justify-between">
          <span className="text-[12px] font-medium text-ink-muted flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-sage shrink-0" />
            <span className="truncate">Water</span>
          </span>
          <div className="mt-2">
            <span className="text-2xl font-semibold tabular-nums text-ink">
              {dayRecord.waterGlasses}
            </span>
            <span className="text-[13px] text-ink-muted ml-1 tabular-nums">
              / {data.profile.waterGoalGlasses}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onJumpToMeals()}
          className="bg-paper border border-hairline rounded-2xl p-4 flex flex-col justify-between text-left hover:border-sage-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          <span className="text-[12px] font-medium text-ink-muted flex items-center gap-1.5">
            <Utensils className="w-3.5 h-3.5 text-sage shrink-0" />
            <span className="truncate">Meals</span>
          </span>
          <div className="mt-2">
            <span className="text-2xl font-semibold tabular-nums text-ink">{mealsDone}</span>
            <span className="text-[13px] text-ink-muted ml-1 tabular-nums">/ 3</span>
          </div>
        </button>

        <button
          type="button"
          onClick={onJumpToExercise}
          className="bg-paper border border-hairline rounded-2xl p-4 flex items-center justify-between gap-2 text-left hover:border-sage-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          <div className="min-w-0">
            <span className="text-[12px] font-medium text-ink-muted flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-sage shrink-0" />
              <span className="truncate">Week</span>
            </span>
            <div className="mt-2">
              <span className="text-xl sm:text-2xl font-semibold tabular-nums text-ink">
                {weeklyStats.totalMinutes}
              </span>
              <span className="text-[12px] text-ink-muted ml-1 hidden sm:inline tabular-nums">
                / {WEEKLY_ACTIVE_GOAL_MINUTES}m
              </span>
            </div>
          </div>
          <div className="hidden sm:block shrink-0">
            <ProgressRing
              value={weeklyStats.progressRatio}
              size={48}
              strokeWidth={5}
              centerLabel={`${Math.round(weeklyStats.progressRatio * 100)}%`}
            />
          </div>
        </button>
      </section>

      {/* Main Checklist Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Morning / Lunch / Supper */}
        <div className="lg:col-span-7 space-y-6">
          {/* Morning Rhythm */}
          <section className="bg-paper border border-hairline rounded-3xl px-5 py-4 sm:px-6 sm:py-5">
            <div className="flex items-baseline justify-between gap-3 pb-2">
              <h2 className="font-display text-xl font-medium text-ink">Morning</h2>
              <span className="text-[12px] text-ink-muted">Gentle start</span>
            </div>

            <CheckRow
              checked={dayRecord.morningWater}
              onToggle={() =>
                onUpdateDay(selectedDate, (prev) => {
                  const next = !prev.morningWater;
                  return {
                    ...prev,
                    morningWater: next,
                    waterGlasses: next && prev.waterGlasses === 0 ? 1 : prev.waterGlasses,
                  };
                })
              }
              title="Wake up and drink a glass of water"
              subtitle="Chilled or room temperature — both count"
            />

            <CheckRow
              checked={dayRecord.meals.breakfast.completed}
              onToggle={() => toggleMealComplete('breakfast')}
              title="Breakfast"
              subtitle={
                dayRecord.meals.breakfast.completed && dayRecord.meals.breakfast.name
                  ? dayRecord.meals.breakfast.name
                  : 'Tom Brown, boiled eggs & banana, or eggs with bread'
              }
              secondaryAction={{
                label: dayRecord.meals.breakfast.completed ? 'Change' : 'Choose',
                onClick: () => onOpenMealPicker('breakfast'),
              }}
            />

            <CheckRow
              checked={dayActiveMinutes > 0}
              onToggle={onJumpToExercise}
              title="10–20 min walk or gentle exercise"
              subtitle={
                dayActiveMinutes > 0
                  ? `${dayActiveMinutes} min logged · ${activitiesForDay
                      .map((a) => getActivityTypeLabel(a.type))
                      .join(', ')}`
                  : `Week ${weekNumber} pace: ${phase.walkingMinutes} min walk`
              }
              secondaryAction={{
                label: 'Open timer',
                onClick: onJumpToExercise,
              }}
            />
          </section>

          {/* Lunch & Supper */}
          <section className="bg-paper border border-hairline rounded-3xl px-5 py-4 sm:px-6 sm:py-5">
            <div className="flex items-baseline justify-between gap-3 pb-2">
              <h2 className="font-display text-xl font-medium text-ink">Main meals</h2>
              <span className="text-[12px] text-ink-muted tabular-nums">
                Moderate portions · No skipping
              </span>
            </div>

            <CheckRow
              checked={dayRecord.meals.lunch.completed}
              onToggle={() => toggleMealComplete('lunch')}
              title="Lunch"
              subtitle={
                dayRecord.meals.lunch.completed && dayRecord.meals.lunch.name
                  ? `${dayRecord.meals.lunch.name}${
                      dayRecord.meals.lunch.hasVegetables ? ' · with veggies' : ''
                    }`
                  : 'Rice with eggs/chicken/beans, or beans with plantain'
              }
              secondaryAction={{
                label: dayRecord.meals.lunch.completed ? 'Change' : 'Choose',
                onClick: () => onOpenMealPicker('lunch'),
              }}
            />

            <CheckRow
              checked={dayRecord.meals.supper.completed}
              onToggle={() => toggleMealComplete('supper')}
              title="Supper"
              subtitle={
                dayRecord.meals.supper.completed && dayRecord.meals.supper.name
                  ? `${dayRecord.meals.supper.name}${
                      dayRecord.meals.supper.hasVegetables ? ' · with veggies' : ''
                    }`
                  : 'Satisfying homemade meal with protein & vegetables'
              }
              secondaryAction={{
                label: dayRecord.meals.supper.completed ? 'Change' : 'Choose',
                onClick: () => onOpenMealPicker('supper'),
              }}
            />

            <button
              type="button"
              onClick={() => onJumpToMeals('lunch')}
              className="mt-2 pt-3 border-t border-hairline w-full flex items-center justify-between text-[13px] font-medium text-sage hover:text-sage-hover transition-colors min-h-[44px]"
            >
              <span>Browse all meal options & rules</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </section>
        </div>

        {/* Right Column: Throughout the Day & Wind Down */}
        <div className="lg:col-span-5 space-y-6">
          {/* Water Counter */}
          <section className="bg-paper border border-hairline rounded-3xl px-5 py-5 sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-ink">Water today</h2>
                <p className="text-[13px] text-ink-muted mt-0.5">
                  Chilled water is perfectly fine.
                </p>
              </div>
              <span className="text-[13px] font-medium tabular-nums text-sage">
                {dayRecord.waterGlasses} of {data.profile.waterGoalGlasses}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => adjustWater(-1)}
                disabled={dayRecord.waterGlasses === 0}
                aria-label="Remove one glass of water"
                className="w-11 h-11 rounded-2xl border border-hairline-strong bg-paper text-ink flex items-center justify-center hover:bg-linen disabled:opacity-40 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 grid grid-cols-8 gap-1.5" aria-hidden="true">
                {Array.from({ length: Math.min(8, data.profile.waterGoalGlasses) }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-7 rounded-lg transition-colors duration-150 ${
                      i < dayRecord.waterGlasses ? 'bg-sage' : 'bg-linen border border-hairline'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => adjustWater(1)}
                aria-label="Add one glass of water"
                className="w-11 h-11 rounded-2xl bg-sage text-cream flex items-center justify-center hover:bg-sage-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 pt-2 border-t border-hairline">
              <CheckRow
                checked={dayRecord.avoidedSugaryDrinks}
                onToggle={() =>
                  onUpdateDay(selectedDate, (prev) => ({
                    ...prev,
                    avoidedSugaryDrinks: !prev.avoidedSugaryDrinks,
                  }))
                }
                title="Skipped sugary drinks today"
                subtitle="Chose water or unsweetened options most of the day"
              />
              <CheckRow
                checked={dayRecord.moderateOil}
                onToggle={() =>
                  onUpdateDay(selectedDate, (prev) => ({
                    ...prev,
                    moderateOil: !prev.moderateOil,
                  }))
                }
                title="Kept oil moderate"
                subtitle="Balanced home-cooked style without excess oil"
              />
            </div>
          </section>

          {/* Wind Down & Reflection */}
          <section className="bg-paper border border-hairline rounded-3xl px-5 py-4 sm:px-6 sm:py-5">
            <div className="flex items-baseline justify-between gap-3 pb-2">
              <h2 className="font-display text-xl font-medium text-ink">Evening & rest</h2>
              <span className="text-[12px] text-ink-muted tabular-nums">
                {checkCount} / {checkTotal} gentle checks
              </span>
            </div>

            <CheckRow
              checked={dayRecord.stretched}
              onToggle={() =>
                onUpdateDay(selectedDate, (prev) => ({
                  ...prev,
                  stretched: !prev.stretched,
                }))
              }
              title="Stretched gently"
              subtitle="A few calm minutes for legs, hips, and shoulders"
            />

            <CheckRow
              checked={dayRecord.sleptWell}
              onToggle={() =>
                onUpdateDay(selectedDate, (prev) => ({
                  ...prev,
                  sleptWell: !prev.sleptWell,
                }))
              }
              title="Aimed for enough sleep"
              subtitle="Rest helps appetite, mood, and recovery"
            />

            <div className="mt-3 pt-3 border-t border-hairline">
              <label htmlFor="daily-note" className="block text-[13px] font-medium text-ink-muted mb-1.5">
                Short reflection (optional)
              </label>
              <textarea
                id="daily-note"
                rows={2}
                value={dayRecord.note}
                onChange={(e) =>
                  onUpdateDay(selectedDate, (prev) => ({
                    ...prev,
                    note: e.target.value,
                  }))
                }
                placeholder="How did today feel? Any small win?"
                className="w-full rounded-2xl bg-cream border border-hairline px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage focus:border-sage resize-none"
              />
            </div>
          </section>

          <p className="text-[13px] text-ink-muted leading-relaxed px-2 flex items-start gap-2">
            <Leaf className="w-4 h-4 text-sage shrink-0 mt-0.5" />
            <span>
              Unchecked boxes are never a failure. Every glass of water, balanced meal, or short walk counts.
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
