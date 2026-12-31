'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarCheck,
  Footprints,
  LineChart,
  Settings,
  Timer,
  Utensils,
} from 'lucide-react';
import { toDateKey } from '@/lib/date-utils';
import {
  cancelTimerFinishNotification,
  initializeAlarmPermissionsOnStartup,
  openExactAlarmSettings,
  scheduleTimerFinishNotification,
  syncRemindersWithDevice,
} from '@/lib/reminders';
import {
  clearUndoSnapshot,
  createDefaultData,
  createEmptyDay,
  exportTextFile,
  generateId,
  loadAppDataDetailed,
  loadUndoSnapshot,
  mergeAppData,
  saveAppData,
  saveUndoSnapshot,
} from '@/lib/storage';
import { getActivityTypeLabel } from '@/lib/analytics';
import {
  computeTimerElapsedMs,
  getCountdownEndMs,
  getCountdownRemainingMs,
  isCountdownComplete,
  playTimerAlarm,
} from '@/lib/timer-alert';
import type {
  ActiveTab,
  ActiveTimerState,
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
import { OnboardingView } from './OnboardingView';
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

function formatMiniClock(totalMs: number): string {
  const secs = Math.max(0, Math.floor(totalMs / 1000));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SteadyApp() {
  const [data, setData] = useState<AppData | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey());
  const [mealsInitialTab, setMealsInitialTab] = useState<MealSlot | 'rules'>('breakfast');
  const [toast, setToast] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<string | null>(null);
  const [timerNotice, setTimerNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [corruptNotice, setCorruptNotice] = useState<{
    message: string;
    rawBackup?: string;
  } | null>(null);
  const [needsExactAlarmPermission, setNeedsExactAlarmPermission] = useState(false);
  const [hasUndoSnapshot, setHasUndoSnapshot] = useState(false);
  const [miniNowMs, setMiniNowMs] = useState(() => Date.now());
  const toastTimerRef = useRef<number | null>(null);
  const dataRef = useRef<AppData | null>(null);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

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
    }, 2600);
  }, []);

  const persist = useCallback((next: AppData) => {
    void saveAppData(next).then((res) => {
      if (!res.ok) {
        setSaveError(res.error ?? 'Could not save this change on device storage.');
      } else {
        setSaveError(null);
      }
    });
  }, []);

  const commit = useCallback(
    (updater: (prev: AppData) => AppData) => {
      setData((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        persist(next);
        return next;
      });
    },
    [persist]
  );

  useEffect(() => {
    let active = true;
    Promise.all([loadAppDataDetailed(), loadUndoSnapshot()]).then(([loaded, undo]) => {
      if (!active) return;
      setData(loaded.data);
      setHasUndoSnapshot(Boolean(undo));
      if (loaded.recoveredFromCorruption && loaded.errorMessage) {
        setCorruptNotice({
          message: loaded.errorMessage,
          rawBackup: loaded.corruptBackupRaw,
        });
      }
      // Request notification permissions right away on Android once onboarding is complete
      if (loaded.data.profile.onboardingCompleted) {
        void initializeAlarmPermissionsOnStartup(loaded.data.reminders).then((perm) => {
          if (!active || perm.mode !== 'native') return;
          if (perm.message) setReminderStatus(perm.message);
          setNeedsExactAlarmPermission(perm.notificationsGranted && !perm.exactAlarmGranted);
        });
      }
    });
    return () => {
      active = false;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Global background-safe countdown watcher (runs across ALL tabs and catches up after app reopen/wake)
  const isTimerRunning = Boolean(data?.activeTimer?.isRunning);
  useEffect(() => {
    if (!isTimerRunning) return;

    const checkTimer = () => {
      const now = Date.now();
      setMiniNowMs(now);
      const latest = dataRef.current;
      const t = latest?.activeTimer;
      if (!latest || !t || !t.isRunning) return;
      if (t.mode === 'countdown' && isCountdownComplete(t, now) && !t.finishedNotified) {
        const capMs = Math.max(1, t.targetMinutes) * 60 * 1000;
        const endMs = getCountdownEndMs(t) ?? now;
        const finishedLongAgo = now - endMs > 2 * 60 * 1000;
        const finishedState: ActiveTimerState = {
          ...t,
          isRunning: false,
          startedAtMs: null,
          baseElapsedMs: capMs,
          finishedNotified: true,
        };
        commit((prev) => ({ ...prev, activeTimer: finishedState }));
        void cancelTimerFinishNotification();
        // Avoid blasting a late alarm hours later if the app was reopened long after the timer ended
        if (!finishedLongAgo) {
          playTimerAlarm({
            sound: latest.profile.timerSoundEnabled,
            vibrate: latest.profile.timerVibrateEnabled,
          });
        }
        showToast('Session complete! Open Exercise to save it to your log.');
      }
    };

    const interval = window.setInterval(checkTimer, 500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkTimer();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkTimer);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkTimer);
    };
  }, [isTimerRunning, commit, showToast]);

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

  const handleUpdateTimer = useCallback(
    (next: ActiveTimerState | null) => {
      const prevTimer = dataRef.current?.activeTimer;
      const latestProfile = dataRef.current?.profile;
      if (!next || !next.isRunning || next.mode !== 'countdown') {
        void cancelTimerFinishNotification();
      } else if (
        latestProfile &&
        prevTimer &&
        prevTimer.isRunning &&
        prevTimer.timerType !== next.timerType
      ) {
        const endMs = getCountdownEndMs(next);
        if (endMs) {
          void scheduleTimerFinishNotification(endMs, getActivityTypeLabel(next.timerType), {
            sound: latestProfile.timerSoundEnabled,
            vibrate: latestProfile.timerVibrateEnabled,
          });
        }
      }
      commit((prev) => ({ ...prev, activeTimer: next }));
    },
    [commit]
  );

  const handleStartPauseTimer = useCallback(
    (currentOrDraft: ActiveTimerState) => {
      const now = Date.now();
      const latest = dataRef.current;
      const sound = latest?.profile.timerSoundEnabled ?? true;
      const vibrate = latest?.profile.timerVibrateEnabled ?? true;

      if (currentOrDraft.isRunning && !isCountdownComplete(currentOrDraft, now)) {
        const pausedElapsed = computeTimerElapsedMs(currentOrDraft, now);
        const paused: ActiveTimerState = {
          ...currentOrDraft,
          isRunning: false,
          startedAtMs: null,
          baseElapsedMs: pausedElapsed,
        };
        commit((prev) => ({ ...prev, activeTimer: paused }));
        void cancelTimerFinishNotification();
        setTimerNotice('Timer paused — progress is saved.');
      } else {
        const restarting = isCountdownComplete(currentOrDraft, now);
        const next: ActiveTimerState = {
          ...currentOrDraft,
          isRunning: true,
          startedAtMs: now,
          baseElapsedMs: restarting ? 0 : Math.max(0, currentOrDraft.baseElapsedMs),
          finishedNotified: false,
          dateKey: restarting || currentOrDraft.baseElapsedMs === 0 ? selectedDate : currentOrDraft.dateKey,
        };
        commit((prev) => ({ ...prev, activeTimer: next }));
        if (next.mode === 'countdown') {
          const endMs = getCountdownEndMs(next);
          if (endMs) {
            void scheduleTimerFinishNotification(endMs, getActivityTypeLabel(next.timerType), {
              sound,
              vibrate,
            }).then((res) => {
              if (res.message) setTimerNotice(res.message);
              else if (res.scheduled) setTimerNotice('Alarm scheduled — rings even if app is closed.');
              else setTimerNotice(null);
            });
          }
        } else {
          setTimerNotice('Stopwatch keeps counting even if you close the app.');
        }
      }
    },
    [commit, selectedDate]
  );

  const handleResetTimer = useCallback(() => {
    void cancelTimerFinishNotification();
    setTimerNotice(null);
    commit((prev) => {
      const base = prev.activeTimer;
      return {
        ...prev,
        activeTimer: base
          ? {
              ...base,
              isRunning: false,
              startedAtMs: null,
              baseElapsedMs: 0,
              finishedNotified: false,
              dateKey: selectedDate,
            }
          : null,
      };
    });
  }, [commit, selectedDate]);

  const handleSaveTimer = useCallback(
    (timer: ActiveTimerState, elapsedMs: number) => {
      const minutes = Math.max(1, Math.round(elapsedMs / 60000));
      handleAddActivity({
        date: timer.dateKey || selectedDate,
        type: timer.timerType,
        minutes,
        note: timer.mode === 'countdown' ? `${timer.targetMinutes} min session timer` : 'Stopwatch session',
      });
      handleResetTimer();
    },
    [handleAddActivity, handleResetTimer, selectedDate]
  );

  const handleUpdateStrengthState = useCallback(
    (patch: { checkedStrengthMoves?: string[]; strengthRounds?: number }) => {
      commit((prev) => ({
        ...prev,
        ...(patch.checkedStrengthMoves !== undefined
          ? { checkedStrengthMoves: patch.checkedStrengthMoves }
          : {}),
        ...(patch.strengthRounds !== undefined ? { strengthRounds: patch.strengthRounds } : {}),
      }));
    },
    [commit]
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
        persist(next);
        void syncRemindersWithDevice(reminders).then((res) => {
          setReminderStatus(res.message);
        });
        return next;
      });
    },
    [persist]
  );

  const handleUpdateProfile = useCallback(
    (patch: Partial<Profile>) => {
      setData((prev) => {
        if (!prev) return prev;
        const nextProfile = { ...prev.profile, ...patch };
        const next = { ...prev, profile: nextProfile };
        persist(next);

        // If alarm preferences change during a running countdown, refresh its native notification channel
        if (
          ('timerSoundEnabled' in patch || 'timerVibrateEnabled' in patch) &&
          next.activeTimer?.isRunning &&
          next.activeTimer.mode === 'countdown'
        ) {
          const endMs = getCountdownEndMs(next.activeTimer);
          if (endMs) {
            void scheduleTimerFinishNotification(
              endMs,
              getActivityTypeLabel(next.activeTimer.timerType),
              {
                sound: nextProfile.timerSoundEnabled,
                vibrate: nextProfile.timerVibrateEnabled,
              }
            );
          }
        }
        return next;
      });
      showToast('Preferences saved');
    },
    [persist, showToast]
  );

  const handleRestoreBackup = useCallback(
    (incoming: AppData, mode: 'merge' | 'replace') => {
      const prev = dataRef.current;
      if (!prev) return;
      if (mode === 'replace') {
        void saveUndoSnapshot(prev).then(() => setHasUndoSnapshot(true));
        void cancelTimerFinishNotification();
        // Never wipe the user's name if restoring an older backup that didn't include one
        const safeIncoming: AppData = {
          ...incoming,
          profile: {
            ...incoming.profile,
            userName: incoming.profile.userName?.trim() || prev.profile.userName?.trim() || '',
            onboardingCompleted: Boolean(
              incoming.profile.onboardingCompleted || prev.profile.onboardingCompleted
            ),
          },
        };
        setData(safeIncoming);
        persist(safeIncoming);
        showToast('Backup restored (undo available)');
        return;
      }
      const merged = mergeAppData(prev, incoming);
      setData(merged);
      persist(merged);
      showToast('Backup merged into journal');
    },
    [persist, showToast]
  );

  const handleResetAll = useCallback(() => {
    const prev = dataRef.current;
    if (prev) {
      void saveUndoSnapshot(prev).then(() => setHasUndoSnapshot(true));
    }
    void cancelTimerFinishNotification();
    const fresh = createDefaultData();
    // Preserve user name and onboarding status per our no-data-loss policy
    if (prev?.profile.userName?.trim()) {
      fresh.profile.userName = prev.profile.userName.trim();
      fresh.profile.onboardingCompleted = true;
    }
    setData(fresh);
    persist(fresh);
    setSelectedDate(toDateKey());
    showToast('Journal reset (undo available in Settings)');
  }, [persist, showToast]);

  const handleCompleteOnboarding = useCallback(
    (userName: string) => {
      const prev = dataRef.current;
      if (!prev) return;
      const cleaned = userName.trim().slice(0, 40);
      const next: AppData = {
        ...prev,
        profile: {
          ...prev.profile,
          userName: cleaned,
          onboardingCompleted: true,
        },
      };
      setData(next);
      persist(next);
      showToast(`Welcome, ${cleaned}!`);
      void initializeAlarmPermissionsOnStartup(next.reminders).then((perm) => {
        if (perm.mode !== 'native') return;
        if (perm.message) setReminderStatus(perm.message);
        setNeedsExactAlarmPermission(perm.notificationsGranted && !perm.exactAlarmGranted);
      });
    },
    [persist, showToast]
  );

  const handleUndoLastChange = useCallback(() => {
    void loadUndoSnapshot().then((snapshot) => {
      if (!snapshot) {
        setHasUndoSnapshot(false);
        showToast('No previous snapshot found');
        return;
      }
      void cancelTimerFinishNotification();
      setData(snapshot);
      persist(snapshot);
      void clearUndoSnapshot().then(() => setHasUndoSnapshot(false));
      showToast('Restored previous journal snapshot');
    });
  }, [persist, showToast]);

  const handleDownloadCorruptRaw = () => {
    if (!corruptNotice?.rawBackup) return;
    void exportTextFile(
      `steady-raw-recovery-${toDateKey()}.txt`,
      corruptNotice.rawBackup,
      'text/plain',
      'Steady Raw Recovery Data'
    ).then((res) => {
      if (res.method === 'failed') {
        showToast('Raw copy remains saved safely in device storage.');
      } else {
        showToast(`Recovery file ready (${res.filename})`);
      }
    });
  };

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

  if (!data.profile.onboardingCompleted) {
    return (
      <OnboardingView
        initialName={data.profile.userName ?? ''}
        onComplete={handleCompleteOnboarding}
      />
    );
  }

  const currentDay = data.days[selectedDate] ?? createEmptyDay(selectedDate);
  const activitiesForDay = data.activities.filter((a) => a.date === selectedDate);
  const miniTimer = data.activeTimer;
  const showMiniTimer = Boolean(miniTimer?.isRunning && activeTab !== 'exercise');
  const miniClockMs = miniTimer
    ? miniTimer.mode === 'countdown'
      ? getCountdownRemainingMs(miniTimer, miniNowMs)
      : computeTimerElapsedMs(miniTimer, miniNowMs)
    : 0;

  return (
    <div className="min-h-screen bg-cream text-ink flex flex-col">
      {/* Desktop: clean 3-zone top bar */}
      <header className="bg-cream border-b border-hairline pt-safe">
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

          <div className="flex items-center gap-2 shrink-0">
            {showMiniTimer && miniTimer ? (
              <button
                type="button"
                onClick={() => setActiveTab('exercise')}
                className="min-h-[38px] px-3 rounded-xl bg-sage-soft border border-sage-border text-sage text-[12.5px] font-mono font-semibold tabular-nums flex items-center gap-1.5 whitespace-nowrap"
              >
                <Timer className="w-3.5 h-3.5 shrink-0" />
                <span>{formatMiniClock(miniClockMs)}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setMealModalState({ open: true, slot: 'lunch', customMode: false })}
              className="min-h-[40px] px-3.5 lg:px-4 rounded-xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
            >
              Log meal
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pt-8 lg:pb-12">
        {saveError ? (
          <div
            role="alert"
            className="mb-4 rounded-2xl bg-danger-soft border border-danger/30 px-4 py-3 flex items-start justify-between gap-3 text-[13px] text-danger"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="text-[12px] font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        {needsExactAlarmPermission ? (
          <div
            role="status"
            className="mb-4 rounded-2xl bg-sage-soft border border-sage-border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-ink"
          >
            <span>
              Allow <strong>Alarms &amp; reminders</strong> permission so workout timers and daily reminders ring right on time.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  void openExactAlarmSettings().then((granted) => {
                    if (granted) {
                      setNeedsExactAlarmPermission(false);
                      showToast('Exact alarms enabled — timers ring right on time.');
                    }
                  });
                }}
                className="min-h-[34px] px-3 rounded-lg bg-sage text-cream text-[12px] font-medium hover:bg-sage-hover"
              >
                Allow exact alarms
              </button>
              <button
                type="button"
                onClick={() => setNeedsExactAlarmPermission(false)}
                className="min-h-[34px] px-2 text-[12px] font-medium text-ink-muted hover:text-ink"
              >
                Later
              </button>
            </div>
          </div>
        ) : null}

        {corruptNotice ? (
          <div
            role="alert"
            className="mb-4 rounded-2xl bg-morning-soft border border-morning/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[13px] text-ink"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-morning shrink-0 mt-0.5" />
              <span>{corruptNotice.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {corruptNotice.rawBackup ? (
                <button
                  type="button"
                  onClick={handleDownloadCorruptRaw}
                  className="min-h-[34px] px-3 rounded-lg bg-paper border border-hairline-strong text-[12px] font-medium"
                >
                  Download raw copy
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setCorruptNotice(null)}
                className="min-h-[34px] px-2 text-[12px] font-medium text-ink-muted hover:text-ink"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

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
                timerNotice={timerNotice}
                onAddActivity={handleAddActivity}
                onDeleteActivity={handleDeleteActivity}
                onUpdateTimer={handleUpdateTimer}
                onStartPauseTimer={handleStartPauseTimer}
                onResetTimer={handleResetTimer}
                onSaveTimer={handleSaveTimer}
                onUpdateStrengthState={handleUpdateStrengthState}
                onUpdateProfile={handleUpdateProfile}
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
                hasUndoSnapshot={hasUndoSnapshot}
                onUpdateReminder={handleUpdateReminder}
                onUpdateProfile={handleUpdateProfile}
                onRestoreBackup={handleRestoreBackup}
                onUndoLastChange={handleUndoLastChange}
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
