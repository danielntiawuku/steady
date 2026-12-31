'use client';

import { useEffect, useState } from 'react';
import { BellRing, Check, Minus, Pause, Play, Plus, RotateCcw, Trash2, Volume2, VolumeX } from 'lucide-react';
import {
  getActivityTypeLabel,
  getCurrentPhase,
  getWeeklyActivityBreakdown,
} from '@/lib/analytics';
import { formatFriendlyDate, getWeekDays, toDateKey } from '@/lib/date-utils';
import {
  EXERCISE_PHASES,
  STRENGTH_ROUND_MOVES,
  WEEKLY_ACTIVE_GOAL_MINUTES,
} from '@/lib/routine-data';
import {
  computeTimerElapsedMs,
  getCountdownRemainingMs,
  isCountdownComplete,
} from '@/lib/timer-alert';
import type { ActiveTimerState, ActivityLog, ActivityType, AppData, Profile } from '@/lib/types';
import { DrawerModal, ProgressRing } from './ui-primitives';

interface ExerciseViewProps {
  data: AppData;
  selectedDate: string;
  timerNotice: string | null;
  onAddActivity: (entry: Omit<ActivityLog, 'id' | 'createdAt'>) => void;
  onDeleteActivity: (id: string) => void;
  onUpdateTimer: (next: ActiveTimerState | null) => void;
  onStartPauseTimer: (currentOrDraft: ActiveTimerState) => void;
  onResetTimer: () => void;
  onSaveTimer: (timer: ActiveTimerState, elapsedMs: number) => void;
  onUpdateStrengthState: (patch: { checkedStrengthMoves?: string[]; strengthRounds?: number }) => void;
  onUpdateProfile: (patch: Partial<Profile>) => void;
}

const PRESET_MINUTES = [10, 15, 20, 25, 30];

const ACTIVITY_TYPES: { id: ActivityType; label: string }[] = [
  { id: 'walk', label: 'Walk' },
  { id: 'strength', label: 'Strength' },
  { id: 'stretch', label: 'Stretch' },
  { id: 'other', label: 'Gentle move' },
];

function formatTimerClock(totalMs: number): string {
  const safeMs = Math.max(0, totalMs);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function ExerciseView({
  data,
  selectedDate,
  timerNotice,
  onAddActivity,
  onDeleteActivity,
  onUpdateTimer,
  onStartPauseTimer,
  onResetTimer,
  onSaveTimer,
  onUpdateStrengthState,
  onUpdateProfile,
}: ExerciseViewProps) {
  const todayKey = toDateKey();
  const { weekNumber, phase: activePhase } = getCurrentPhase(data.profile.programStartDate, todayKey);
  const [viewedPhaseId, setViewedPhaseId] = useState(activePhase.id);
  const viewedPhase = EXERCISE_PHASES.find((p) => p.id === viewedPhaseId) ?? activePhase;

  const weekBreakdown = getWeeklyActivityBreakdown(data.activities, selectedDate);
  const weekDaySet = new Set(getWeekDays(selectedDate));
  const weekActivities = [...data.activities]
    .filter((a) => weekDaySet.has(a.date))
    .sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)));

  // Active timer is persisted in AppData so closing the app, refreshing, or switching tabs never stops/loses it.
  const timer: ActiveTimerState = data.activeTimer ?? {
    mode: 'countdown',
    targetMinutes: activePhase.walkingMinutes,
    timerType: 'walk',
    isRunning: false,
    startedAtMs: null,
    baseElapsedMs: 0,
    finishedNotified: false,
    dateKey: selectedDate,
  };

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!timer.isRunning) return;
    const tick = () => setNowMs(Date.now());
    const interval = window.setInterval(tick, 250);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [timer.isRunning]);

  const elapsedMs = computeTimerElapsedMs(timer, nowMs);
  const isComplete = isCountdownComplete(timer, nowMs);
  const displayedMs =
    timer.mode === 'countdown' ? getCountdownRemainingMs(timer, nowMs) : elapsedMs;

  const checkedMoves = data.checkedStrengthMoves ?? [];
  const strengthRounds = data.strengthRounds ?? activePhase.defaultRounds;

  const toggleMove = (id: string) => {
    const next = checkedMoves.includes(id)
      ? checkedMoves.filter((item) => item !== id)
      : [...checkedMoves, id];
    onUpdateStrengthState({ checkedStrengthMoves: next });
  };

  const handleLogStrength = () => {
    const estimatedMinutes = Math.max(5, strengthRounds * 6);
    onAddActivity({
      date: selectedDate,
      type: 'strength',
      minutes: estimatedMinutes,
      rounds: strengthRounds,
      note: `${strengthRounds} gentle round${strengthRounds === 1 ? '' : 's'} at home`,
    });
    onUpdateStrengthState({ checkedStrengthMoves: [] });
  };

  // Manual logger modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualType, setManualType] = useState<ActivityType>('walk');
  const [manualMinutes, setManualMinutes] = useState(String(activePhase.walkingMinutes));
  const [manualDate, setManualDate] = useState(selectedDate);
  const [manualNote, setManualNote] = useState('');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Math.min(240, Number(manualMinutes) || 10));
    onAddActivity({
      date: manualDate,
      type: manualType,
      minutes: mins,
      note: manualNote.trim() || undefined,
    });
    setManualNote('');
    setManualOpen(false);
  };

  const alarmSummary =
    data.profile.timerSoundEnabled && data.profile.timerVibrateEnabled
      ? 'Sound & vibrate on'
      : data.profile.timerSoundEnabled
        ? 'Sound on'
        : data.profile.timerVibrateEnabled
          ? 'Vibrate on'
          : 'Silent alarm';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Exercise
          </h1>
          <p className="text-[15px] text-ink-muted mt-1">
            Build gradually toward 150 minutes of gentle movement each week.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setManualDate(selectedDate);
            setManualMinutes(String(activePhase.walkingMinutes));
            setManualOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          <Plus className="w-4 h-4" />
          <span>Log activity</span>
        </button>
      </div>

      {/* Weekly 150-min progress overview */}
      <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <ProgressRing
            value={weekBreakdown.progressRatio}
            size={72}
            strokeWidth={7}
            centerLabel={`${weekBreakdown.totalMinutes}`}
            subLabel="min"
          />
          <div>
            <h2 className="font-display text-xl font-medium text-ink tabular-nums">
              {weekBreakdown.totalMinutes} of {WEEKLY_ACTIVE_GOAL_MINUTES} min this week
            </h2>
            <p className="text-[13px] text-ink-muted mt-1 tabular-nums">
              <span>{weekBreakdown.walkMinutes} min walking</span>
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span>{weekBreakdown.strengthSessions} strength</span>
              <span aria-hidden="true" className="mx-2 text-hairline-strong">
                ·
              </span>
              <span>{weekBreakdown.stretchMinutes} min stretching</span>
            </p>
          </div>
        </div>

        <div className="text-[13px] text-ink-muted md:text-right">
          <p className="font-medium text-ink">
            Week {weekNumber} · {activePhase.weeksLabel}
          </p>
          <p className="mt-0.5">{activePhase.walkingTarget}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Session Timer */}
        <section className="lg:col-span-6 bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-medium text-ink">Session timer</h2>
            <div className="inline-flex p-0.5 bg-linen border border-hairline rounded-xl">
              <button
                type="button"
                onClick={() => {
                  onUpdateTimer({
                    ...timer,
                    mode: 'countdown',
                    isRunning: false,
                    startedAtMs: null,
                    baseElapsedMs: 0,
                    finishedNotified: false,
                    dateKey: selectedDate,
                  });
                }}
                className={`px-3 min-h-[34px] rounded-[10px] text-[12px] font-medium transition-colors whitespace-nowrap ${
                  timer.mode === 'countdown' ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Countdown
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateTimer({
                    ...timer,
                    mode: 'stopwatch',
                    isRunning: false,
                    startedAtMs: null,
                    baseElapsedMs: 0,
                    finishedNotified: false,
                    dateKey: selectedDate,
                  });
                }}
                className={`px-3 min-h-[34px] rounded-[10px] text-[12px] font-medium transition-colors whitespace-nowrap ${
                  timer.mode === 'stopwatch' ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Stopwatch
              </button>
            </div>
          </div>

          {/* Activity type pills */}
          <div className="mt-4 flex flex-wrap gap-1.5">
            {ACTIVITY_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  onUpdateTimer({
                    ...timer,
                    timerType: t.id,
                  })
                }
                className={`min-h-[38px] px-3 rounded-xl text-[13px] font-medium transition-colors whitespace-nowrap border ${
                  timer.timerType === t.id
                    ? 'bg-sage-soft border-sage-border text-sage'
                    : 'bg-cream border-hairline text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Complete banner */}
          {isComplete ? (
            <div className="mt-4 rounded-2xl bg-sage-soft border border-sage-border px-4 py-3 flex items-center gap-2.5 text-[13px] text-sage font-medium">
              <BellRing className="w-4 h-4 shrink-0" />
              <span>Session complete — tap &ldquo;Save to log&rdquo; to keep it in your journal.</span>
            </div>
          ) : null}

          {/* Big clock readout */}
          <div className="my-6 text-center">
            <div
              className="font-mono text-6xl sm:text-7xl font-medium tracking-tight tabular-nums text-ink select-none"
              aria-live="off"
            >
              {formatTimerClock(displayedMs)}
            </div>
            <p className="text-[13px] text-ink-muted mt-2">
              {timer.mode === 'countdown'
                ? `${timer.targetMinutes} minute ${getActivityTypeLabel(timer.timerType).toLowerCase()}`
                : `Open ${getActivityTypeLabel(timer.timerType).toLowerCase()} session`}
              {timer.isRunning ? ' · keeps running if closed' : ''}
            </p>
          </div>

          {/* Quick presets for countdown */}
          {timer.mode === 'countdown' ? (
            <div className="grid grid-cols-5 gap-1.5 mb-4">
              {PRESET_MINUTES.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  disabled={timer.isRunning}
                  onClick={() => {
                    onUpdateTimer({
                      ...timer,
                      targetMinutes: mins,
                      isRunning: false,
                      startedAtMs: null,
                      baseElapsedMs: 0,
                      finishedNotified: false,
                      dateKey: selectedDate,
                    });
                  }}
                  className={`min-h-[42px] rounded-xl text-[13px] font-medium tabular-nums transition-colors border disabled:opacity-50 ${
                    timer.targetMinutes === mins
                      ? 'bg-ink text-cream border-ink'
                      : 'bg-cream border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          ) : null}

          {/* Quick alarm toggles */}
          {timer.mode === 'countdown' ? (
            <div className="mb-4 flex items-center justify-between gap-2 text-[12px] text-ink-muted bg-cream border border-hairline rounded-xl px-3 py-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {data.profile.timerSoundEnabled || data.profile.timerVibrateEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-sage shrink-0" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-ink-soft shrink-0" />
                )}
                <span className="truncate">{alarmSummary}</span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({ timerSoundEnabled: !data.profile.timerSoundEnabled })
                  }
                  className={`px-2.5 min-h-[30px] rounded-lg border text-[11.5px] font-medium transition-colors ${
                    data.profile.timerSoundEnabled
                      ? 'bg-sage-soft border-sage-border text-sage'
                      : 'bg-paper border-hairline text-ink-muted'
                  }`}
                >
                  Sound
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateProfile({ timerVibrateEnabled: !data.profile.timerVibrateEnabled })
                  }
                  className={`px-2.5 min-h-[30px] rounded-lg border text-[11.5px] font-medium transition-colors ${
                    data.profile.timerVibrateEnabled
                      ? 'bg-sage-soft border-sage-border text-sage'
                      : 'bg-paper border-hairline text-ink-muted'
                  }`}
                >
                  Vibrate
                </button>
              </div>
            </div>
          ) : null}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setNowMs(Date.now());
                onStartPauseTimer(timer);
              }}
              className="flex-1 min-h-[48px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
            >
              {timer.isRunning && !isComplete ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>{isComplete ? 'Restart' : elapsedMs > 0 ? 'Resume' : 'Start'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onResetTimer}
              disabled={elapsedMs === 0 && !timer.isRunning}
              aria-label="Reset timer"
              className="w-12 h-12 rounded-2xl border border-hairline-strong bg-paper text-ink flex items-center justify-center hover:bg-linen disabled:opacity-40 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {(elapsedMs >= 5000 || isComplete) && !timer.isRunning ? (
              <button
                type="button"
                onClick={() => onSaveTimer(timer, elapsedMs)}
                className="min-h-[48px] px-4 rounded-2xl border border-sage-border bg-sage-soft text-sage text-[13px] font-semibold hover:bg-sage hover:text-cream transition-colors whitespace-nowrap"
              >
                Save to log
              </button>
            ) : null}
          </div>

          {timerNotice ? (
            <p className="mt-3 text-[12px] text-ink-muted leading-snug">{timerNotice}</p>
          ) : null}
        </section>

        {/* Strength Round Guide */}
        <section className="lg:col-span-6 bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-medium text-ink">Gentle strength round</h2>
              <p className="text-[13px] text-ink-muted mt-0.5">
                2 days a week · {viewedPhase.strengthRounds} suggested
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateStrengthState({ strengthRounds: Math.max(1, strengthRounds - 1) })
                }
                aria-label="Fewer rounds"
                className="w-9 h-9 rounded-xl border border-hairline bg-cream text-ink flex items-center justify-center hover:bg-linen"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-14 text-center text-[13px] font-semibold tabular-nums text-ink">
                {strengthRounds} {strengthRounds === 1 ? 'rnd' : 'rnds'}
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateStrengthState({ strengthRounds: Math.min(5, strengthRounds + 1) })
                }
                aria-label="More rounds"
                className="w-9 h-9 rounded-xl border border-hairline bg-cream text-ink flex items-center justify-center hover:bg-linen"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 divide-y divide-hairline">
            {STRENGTH_ROUND_MOVES.map((move) => {
              const done = checkedMoves.includes(move.id);
              return (
                <button
                  key={move.id}
                  type="button"
                  onClick={() => toggleMove(move.id)}
                  className="w-full py-3.5 flex items-start gap-3 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage rounded-xl"
                >
                  <span
                    className={`w-6 h-6 mt-0.5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      done
                        ? 'bg-sage border-sage text-cream'
                        : 'border-hairline-strong bg-paper text-transparent group-hover:border-sage'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-[15px] font-medium ${
                          done ? 'text-ink-muted line-through' : 'text-ink'
                        }`}
                      >
                        {move.name}
                      </span>
                      <span className="text-[12px] text-ink-muted tabular-nums whitespace-nowrap shrink-0">
                        {move.reps}
                      </span>
                    </div>
                    <p className="text-[13px] text-ink-muted mt-0.5 leading-snug">{move.tip}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleLogStrength}
            className="mt-4 w-full min-h-[48px] rounded-2xl border border-sage-border bg-sage-soft text-sage text-[14px] font-medium hover:bg-sage hover:text-cream transition-colors"
          >
            Log {strengthRounds} strength round{strengthRounds === 1 ? '' : 's'} (~{Math.max(5, strengthRounds * 6)} min)
          </button>
        </section>
      </div>

      {/* 8-Week Progression Plan */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-medium text-ink">8-week gentle build</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {EXERCISE_PHASES.map((phase) => {
            const isCurrent = phase.id === activePhase.id;
            const isViewed = phase.id === viewedPhaseId;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => {
                  setViewedPhaseId(phase.id);
                  onUpdateStrengthState({ strengthRounds: phase.defaultRounds });
                  if (!timer.isRunning) {
                    onUpdateTimer({
                      ...timer,
                      targetMinutes: phase.walkingMinutes,
                      baseElapsedMs: 0,
                      startedAtMs: null,
                      finishedNotified: false,
                    });
                  }
                }}
                className={`text-left rounded-2xl p-5 border transition-colors ${
                  isViewed
                    ? 'bg-paper border-sage'
                    : 'bg-paper border-hairline hover:border-hairline-strong'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-lg font-medium text-ink">
                    {phase.weeksLabel}
                  </span>
                  {isCurrent ? (
                    <span className="text-[12px] font-medium text-sage">Current</span>
                  ) : null}
                </div>
                <p className="text-[13px] font-medium text-ink mt-2">
                  Walking: <span className="font-normal text-ink-muted">{phase.walkingTarget}</span>
                </p>
                <p className="text-[13px] font-medium text-ink mt-1">
                  Strength:{' '}
                  <span className="font-normal text-ink-muted">
                    {phase.strengthRounds}, {phase.strengthDaysPerWeek} days/wk
                  </span>
                </p>
                <p className="text-[13px] text-ink-muted mt-2.5 leading-relaxed">
                  {phase.guidance}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* This Week's Logged Sessions */}
      <section className="bg-paper border border-hairline rounded-3xl px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-baseline justify-between gap-3 pb-2">
          <h2 className="font-display text-xl font-medium text-ink">This week&apos;s sessions</h2>
          <span className="text-[12px] text-ink-muted tabular-nums">
            {weekActivities.length} logged
          </span>
        </div>

        {weekActivities.length === 0 ? (
          <p className="text-[14px] text-ink-muted py-6 text-center">
            No sessions logged this week yet. Start the timer above or log a short walk whenever you&apos;re ready.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {weekActivities.map((act) => (
              <div key={act.id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-ink">
                    {getActivityTypeLabel(act.type)}
                    <span aria-hidden="true" className="mx-2 text-hairline-strong">
                      ·
                    </span>
                    <span className="tabular-nums text-sage">{act.minutes} min</span>
                  </p>
                  <p className="text-[13px] text-ink-muted mt-0.5 truncate">
                    {formatFriendlyDate(act.date, todayKey)}
                    {act.rounds ? ` · ${act.rounds} round${act.rounds === 1 ? '' : 's'}` : ''}
                    {act.note ? ` · ${act.note}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteActivity(act.id)}
                  aria-label={`Remove ${getActivityTypeLabel(act.type)} log`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:text-danger hover:bg-danger-soft transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Manual Activity Modal */}
      <DrawerModal
        open={manualOpen}
        onClose={() => setManualOpen(false)}
        title="Log activity"
        subtitle="Any gentle movement counts toward your weekly 150 minutes."
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-ink-muted mb-2">Type</label>
            <div className="grid grid-cols-2 gap-2">
              {ACTIVITY_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setManualType(t.id)}
                  className={`min-h-[44px] rounded-xl text-[14px] font-medium border transition-colors ${
                    manualType === t.id
                      ? 'bg-sage-soft border-sage-border text-sage'
                      : 'bg-paper border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-minutes" className="block text-[13px] font-medium text-ink-muted mb-1.5">
                Minutes
              </label>
              <input
                id="manual-minutes"
                type="number"
                min={1}
                max={240}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[15px] tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-sage"
              />
            </div>

            <div>
              <label htmlFor="manual-date" className="block text-[13px] font-medium text-ink-muted mb-1.5">
                Date
              </label>
              <input
                id="manual-date"
                type="date"
                value={manualDate}
                max={todayKey}
                onChange={(e) => setManualDate(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-sage"
              />
            </div>
          </div>

          <div>
            <label htmlFor="manual-note" className="block text-[13px] font-medium text-ink-muted mb-1.5">
              Short note (optional)
            </label>
            <input
              id="manual-note"
              type="text"
              value={manualNote}
              onChange={(e) => setManualNote(e.target.value)}
              placeholder="e.g. Evening walk around campus"
              className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover transition-colors"
          >
            Save session
          </button>
        </form>
      </DrawerModal>
    </div>
  );
}
