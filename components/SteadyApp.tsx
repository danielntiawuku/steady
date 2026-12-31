'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck,
  Footprints,
  LineChart,
  Settings,
  Utensils,
} from 'lucide-react';
import { toDateKey } from '@/lib/date-utils';
import { syncRemindersWithDevice } from '@/lib/reminders';
import {
  createDefaultData,
  createEmptyDay,
  generateId,
  loadAppData,
  mergeAppData,
  saveAppData,
} from '@/lib/storage';
import type {
  ActiveTab,
  ActivityLog,
  AppData,
  DayRecord,
  MealEntry,
  MealOption,
  MealSlot,
  Measurement,
  Profile,
  Reminder,
  WaistUnit,
} from '@/lib/types';
import { ExerciseView } from './ExerciseView';
import { MealPickerModal } from './MealPickerModal';
import { MealsView } from './MealsView';
import { ProgressView } from './ProgressView';
import { SettingsView } from './SettingsView';
import { TodayView } from './TodayView';
import { ToastBanner } from './ui-primitives';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'meals', label: 'Meals', icon: Utensils },
  { id: 'exercise', label: 'Exercise', icon: Footprints },
  { id: 'progress', label: 'Progress', icon: LineChart },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function SteadyApp() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey());
  const [mealsInitialTab, setMealsInitialTab] = useState<MealSlot | 'rules'>('breakfast');
  const [toast, setToast] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Shared meal picker modal state
  const [mealModalState, setMealModalState] = useState<{
    open: boolean;
    slot: MealSlot;
    customMode: boolean;
  }>({ open: false, slot: 'breakfast', customMode: false });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    let active = true;
    loadAppData().then((loaded) => {
      if (active) setData(loaded);
    });
    return () => {
      active = false;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const commit = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveAppData(next);
      return next;
    });
  }, []);

  const handleUpdateDay = useCallback(
    (dateKey: string, updater: (prev: DayRecord) => DayRecord) => {
      commit((prev) => {
        const current = prev.days[dateKey] ?? createEmptyDay(dateKey);
        return {
          ...prev,
          days: {
            ...prev.days,
            [dateKey]: updater(current),
          },
        };
      });
    },
    [commit]
  );

  const handleSaveMeal = useCallback(
    (slot: MealSlot, entry: MealEntry) => {
      handleUpdateDay(selectedDate, (prev) => ({
        ...prev,
        meals: {
          ...prev.meals,
          [slot]: entry,
        },
      }));
      showToast(`Logged ${slot}: ${entry.name}`);
    },
    [handleUpdateDay, selectedDate, showToast]
  );

  const handleQuickSelectMeal = useCallback(
    (slot: MealSlot, option: MealOption) => {
      handleSaveMeal(slot, {
        completed: true,
        optionId: option.id,
        name: option.name,
        hasProtein: option.defaultProtein,
        hasVegetables: option.defaultVegetables,
        loggedAt: new Date().toISOString(),
      });
    },
    [handleSaveMeal]
  );

  const handleAddActivity = useCallback(
    (entry: Omit<ActivityLog, 'id' | 'createdAt'>) => {
      const nextItem: ActivityLog = {
        ...entry,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      commit((prev) => ({
        ...prev,
        activities: [...prev.activities, nextItem],
      }));
      showToast(`Saved ${entry.minutes} min to your journal`);
    },
    [commit, showToast]
  );

  const handleDeleteActivity = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        activities: prev.activities.filter((a) => a.id !== id),
      }));
      showToast('Removed session');
    },
    [commit, showToast]
  );

  const handleSaveMeasurement = useCallback(
    (entry: Omit<Measurement, 'id' | 'createdAt'>, editId?: string) => {
      commit((prev) => {
        if (editId) {
          return {
            ...prev,
            measurements: prev.measurements.map((m) =>
              m.id === editId ? { ...m, ...entry } : m
            ),
          };
        }
        return {
          ...prev,
          measurements: [
            ...prev.measurements,
            {
              ...entry,
              id: generateId(),
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
      showToast(editId ? 'Updated measurement' : 'Saved measurement');
    },
    [commit, showToast]
  );

  const handleDeleteMeasurement = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        measurements: prev.measurements.filter((m) => m.id !== id),
      }));
      showToast('Deleted measurement');
    },
    [commit, showToast]
  );

  const handleUpdateReminder = useCallback(
    (id: string, patch: Partial<Pick<Reminder, 'time' | 'enabled'>>) => {
      setData((prev) => {
        if (!prev) return prev;
        const reminders = prev.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r));
        const next = { ...prev, reminders };
        void saveAppData(next);
        void syncRemindersWithDevice(reminders).then((res) => {
          setReminderStatus(res.message);
        });
        return next;
      });
    },
    []
  );

  const handleUpdateProfile = useCallback(
    (patch: Partial<Profile>) => {
      commit((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      showToast('Preferences saved');
    },
    [commit, showToast]
  );

  const handleRestoreBackup = useCallback(
    (incoming: AppData, mode: 'merge' | 'replace') => {
      commit((prev) => (mode === 'merge' ? mergeAppData(prev, incoming) : incoming));
      showToast(mode === 'merge' ? 'Backup merged into journal' : 'Backup restored');
    },
    [commit, showToast]
  );

  const handleResetAll = useCallback(() => {
    const fresh = createDefaultData();
    setData(fresh);
    void saveAppData(fresh);
    setSelectedDate(toDateKey());
    showToast('Journal reset');
  }, [showToast]);

  if (!data) {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="text-center">
          <p className="font-display text-2xl font-medium text-ink">Steady</p>
          <p className="text-[13px] text-ink-muted mt-1">Opening your journal…</p>
        </div>
      </div>
    );
  }

  const currentDay = data.days[selectedDate] ?? createEmptyDay(selectedDate);
  const activitiesForDay = data.activities.filter((a) => a.date === selectedDate);

  return (
    <div className="min-h-screen bg-cream text-ink flex flex-col">
      {/* Desktop: clean 3-zone top bar */}
      <header className="sticky top-0 z-30 bg-cream/92 backdrop-blur-md border-b border-hairline pt-safe">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="font-display text-xl lg:text-2xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage rounded-lg"
          >
            Steady
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-[14px] font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-ink border-sage'
                      : 'text-ink-muted border-transparent hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setMealModalState({ open: true, slot: 'lunch', customMode: false })}
            className="min-h-[40px] px-4 rounded-xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
          >
            Log meal
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 lg:pt-8 pb-28 lg:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeTab === 'today' ? (
              <TodayView
                data={data}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onUpdateDay={handleUpdateDay}
                onOpenMealPicker={(slot) =>
                  setMealModalState({ open: true, slot, customMode: false })
                }
                onJumpToExercise={() => setActiveTab('exercise')}
                onJumpToMeals={(slot) => {
                  if (slot) setMealsInitialTab(slot);
                  setActiveTab('meals');
                }}
                dayRecord={currentDay}
                activitiesForDay={activitiesForDay}
              />
            ) : null}

            {activeTab === 'meals' ? (
              <MealsView
                initialTab={mealsInitialTab}
                selectedDate={selectedDate}
                dayRecord={currentDay}
                onSelectMeal={handleQuickSelectMeal}
                onOpenCustomMeal={(slot) =>
                  setMealModalState({ open: true, slot, customMode: true })
                }
              />
            ) : null}

            {activeTab === 'exercise' ? (
              <ExerciseView
                data={data}
                selectedDate={selectedDate}
                onAddActivity={handleAddActivity}
                onDeleteActivity={handleDeleteActivity}
              />
            ) : null}

            {activeTab === 'progress' ? (
              <ProgressView
                data={data}
                onChangeWaistUnit={(unit: WaistUnit) => handleUpdateProfile({ waistUnit: unit })}
                onToggleShowWeight={(show: boolean) =>
                  handleUpdateProfile({ showWeightTracking: show })
                }
                onSaveMeasurement={handleSaveMeasurement}
                onDeleteMeasurement={handleDeleteMeasurement}
              />
            ) : null}

            {activeTab === 'settings' ? (
              <SettingsView
                data={data}
                reminderStatusMessage={reminderStatus}
                onUpdateReminder={handleUpdateReminder}
                onUpdateProfile={handleUpdateProfile}
                onRestoreBackup={handleRestoreBackup}
                onResetAll={handleResetAll}
                onNotify={showToast}
              />
            ) : null}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Tab Bar (5 tabs, compact height keeping sticky chrome <= 15%) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-paper/94 backdrop-blur-md border-t border-hairline pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors focus-visible:outline-none ${
                  active ? 'text-sage' : 'text-ink-soft hover:text-ink'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className={`text-[10.5px] mt-1 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Shared Meal Picker Drawer */}
      <MealPickerModal
        key={`${mealModalState.open}-${mealModalState.slot}-${selectedDate}-${mealModalState.customMode}`}
        open={mealModalState.open}
        slot={mealModalState.slot}
        selectedDate={selectedDate}
        currentEntry={currentDay.meals[mealModalState.slot]}
        initialCustomMode={mealModalState.customMode}
        onClose={() => setMealModalState((s) => ({ ...s, open: false }))}
        onSave={handleSaveMeal}
      />

      <ToastBanner message={toast} />
    </div>
  );
}
