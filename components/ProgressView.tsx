'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  cmToInches,
  formatWaist,
  getConsistentDaysCount,
  getDayHabitScore,
  getRecentWeeklyTotals,
  inchesToCm,
} from '@/lib/analytics';
import { formatShortMonthDay, getRecentDateKeys, toDateKey } from '@/lib/date-utils';
import {
  SPOT_REDUCTION_NOTE,
  TARGET_WEIGHT_NOTE,
  WEEKLY_ACTIVE_GOAL_MINUTES,
} from '@/lib/routine-data';
import type { AppData, Measurement, WaistUnit } from '@/lib/types';
import { DrawerModal } from './ui-primitives';

interface ProgressViewProps {
  data: AppData;
  onChangeWaistUnit: (unit: WaistUnit) => void;
  onToggleShowWeight: (show: boolean) => void;
  onSaveMeasurement: (entry: Omit<Measurement, 'id' | 'createdAt'>, editId?: string) => void;
  onDeleteMeasurement: (id: string) => void;
}

export function ProgressView({
  data,
  onChangeWaistUnit,
  onToggleShowWeight,
  onSaveMeasurement,
  onDeleteMeasurement,
}: ProgressViewProps) {
  const todayKey = toDateKey();
  const unit = data.profile.waistUnit;
  const weeklySeries = getRecentWeeklyTotals(data.activities, todayKey, 6);
  const maxWeeklyMinutes = Math.max(
    WEEKLY_ACTIVE_GOAL_MINUTES,
    ...weeklySeries.map((w) => w.minutes)
  );
  const [hoveredWeek, setHoveredWeek] = useState<string | null>(null);

  const last28Keys = getRecentDateKeys(todayKey, 28);
  const consistentDays = getConsistentDaysCount(data, last28Keys);

  const sortedMeasurements = [...data.measurements].sort((a, b) =>
    a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)
  );

  const waistPoints = [...data.measurements]
    .filter((m): m is Measurement & { waistCm: number } => typeof m.waistCm === 'number')
    .sort((a, b) => a.date.localeCompare(b.date));

  const weightPoints = [...data.measurements]
    .filter((m): m is Measurement & { weightKg: number } => typeof m.weightKg === 'number')
    .sort((a, b) => a.date.localeCompare(b.date));

  const latestWaist = waistPoints[waistPoints.length - 1];
  const latestWeight = weightPoints[weightPoints.length - 1];

  const [hoveredWaistId, setHoveredWaistId] = useState<string | null>(null);
  const activeWaistTooltip =
    waistPoints.find((p) => p.id === hoveredWaistId) ?? latestWaist ?? null;

  // Measurement modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [mDate, setMDate] = useState(todayKey);
  const [mWaist, setMWaist] = useState('');
  const [mWeight, setMWeight] = useState('');
  const [mNote, setMNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingId(undefined);
    setMDate(todayKey);
    setMWaist('');
    setMWeight('');
    setMNote('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: Measurement) => {
    setEditingId(item.id);
    setMDate(item.date);
    setMWaist(
      typeof item.waistCm === 'number'
        ? String(unit === 'in' ? cmToInches(item.waistCm) : item.waistCm)
        : ''
    );
    setMWeight(typeof item.weightKg === 'number' ? String(item.weightKg) : '');
    setMNote(item.note ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const waistVal = mWaist.trim() ? Number(mWaist) : undefined;
    const weightVal = mWeight.trim() ? Number(mWeight) : undefined;

    if (waistVal === undefined && weightVal === undefined) {
      setFormError('Enter at least a waist or weight measurement to save.');
      return;
    }
    if (waistVal !== undefined && (Number.isNaN(waistVal) || waistVal <= 0 || waistVal > 260)) {
      setFormError(`Please enter a realistic waist number in ${unit}.`);
      return;
    }
    if (weightVal !== undefined && (Number.isNaN(weightVal) || weightVal <= 20 || weightVal > 300)) {
      setFormError('Please enter a realistic weight in kg.');
      return;
    }

    const waistCm =
      waistVal !== undefined
        ? unit === 'in'
          ? inchesToCm(waistVal)
          : Number(waistVal.toFixed(1))
        : undefined;

    onSaveMeasurement(
      {
        date: mDate,
        waistCm,
        weightKg: weightVal !== undefined ? Number(weightVal.toFixed(1)) : undefined,
        note: mNote.trim() || undefined,
      },
      editingId
    );
    setModalOpen(false);
  };

  // Compute SVG coordinates for waist line chart
  const chartWidth = 520;
  const chartHeight = 190;
  const padX = 42;
  const padY = 24;
  const innerW = chartWidth - padX * 2;
  const innerH = chartHeight - padY * 2;

  const waistValues = waistPoints.map((p) => (unit === 'in' ? cmToInches(p.waistCm) : p.waistCm));
  const minW = waistValues.length > 0 ? Math.min(...waistValues) : 60;
  const maxW = waistValues.length > 0 ? Math.max(...waistValues) : 90;
  const rangeW = Math.max(2, maxW - minW);
  const yMin = minW - rangeW * 0.25;
  const yMax = maxW + rangeW * 0.25;

  const waistCoords = waistPoints.map((p, idx) => {
    const val = unit === 'in' ? cmToInches(p.waistCm) : p.waistCm;
    const x =
      waistPoints.length === 1
        ? padX + innerW / 2
        : padX + (idx / (waistPoints.length - 1)) * innerW;
    const y = padY + (1 - (val - yMin) / (yMax - yMin)) * innerH;
    return { ...p, val, x, y };
  });

  const linePath = waistCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Progress
          </h1>
          <p className="text-[15px] text-ink-muted mt-1">
            Waist, gentle habits, and weekly movement over time.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] px-4 rounded-xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage"
        >
          <Plus className="w-4 h-4" />
          <span>Add measurement</span>
        </button>
      </div>

      {/* Gentle science note */}
      <div className="bg-sage-soft/50 border border-sage-border rounded-2xl px-5 py-4 text-[13px] text-ink-muted leading-relaxed">
        {SPOT_REDUCTION_NOTE}
      </div>

      {/* Top Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-paper border border-hairline rounded-2xl p-5">
          <p className="text-[12px] font-medium text-ink-muted">Latest waist</p>
          <p className="font-display text-2xl font-medium text-ink tabular-nums mt-1.5">
            {latestWaist ? formatWaist(latestWaist.waistCm, unit) : 'Not logged yet'}
          </p>
          <p className="text-[12px] text-ink-soft mt-1">
            {latestWaist ? formatShortMonthDay(latestWaist.date) : 'Measure comfortably at the navel'}
          </p>
        </div>

        <div className="bg-paper border border-hairline rounded-2xl p-5">
          <p className="text-[12px] font-medium text-ink-muted">Days checked in (last 28)</p>
          <p className="font-display text-2xl font-medium text-ink tabular-nums mt-1.5">
            {consistentDays} <span className="text-base font-sans text-ink-muted">days</span>
          </p>
          <p className="text-[12px] text-ink-soft mt-1">No resetting streaks</p>
        </div>

        <div className="bg-paper border border-hairline rounded-2xl p-5">
          <p className="text-[12px] font-medium text-ink-muted">This week&apos;s movement</p>
          <p className="font-display text-2xl font-medium text-ink tabular-nums mt-1.5">
            {weeklySeries[weeklySeries.length - 1]?.minutes ?? 0}{' '}
            <span className="text-base font-sans text-ink-muted">/ {WEEKLY_ACTIVE_GOAL_MINUTES} min</span>
          </p>
          <p className="text-[12px] text-ink-soft mt-1">Gradual build toward 150 min/week</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Waist Trend SVG Chart */}
        <section className="lg:col-span-7 bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-medium text-ink">Waist trend</h2>
              <p className="text-[13px] text-ink-muted mt-0.5">
                {activeWaistTooltip
                  ? `${formatShortMonthDay(activeWaistTooltip.date)} · ${formatWaist(
                      activeWaistTooltip.waistCm,
                      unit
                    )}`
                  : 'Best measured relaxed once every 1–2 weeks'}
              </p>
            </div>
            <div className="inline-flex p-0.5 bg-linen border border-hairline rounded-xl shrink-0">
              {(['cm', 'in'] as WaistUnit[]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onChangeWaistUnit(u)}
                  className={`px-3 min-h-[34px] rounded-[10px] text-[12px] font-medium transition-colors ${
                    unit === u ? 'bg-paper text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {waistCoords.length === 0 ? (
            <div className="h-[190px] flex flex-col items-center justify-center text-center px-4 mt-4 rounded-2xl bg-cream/70 border border-dashed border-hairline-strong">
              <p className="text-[14px] font-medium text-ink">No waist measurements yet</p>
              <p className="text-[13px] text-ink-muted mt-1 max-w-[34ch]">
                Add your first relaxed measurement whenever you feel ready — trends appear gently over weeks.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className="mt-3 min-h-[40px] px-4 rounded-xl bg-paper border border-hairline-strong text-[13px] font-medium text-sage hover:bg-sage-soft transition-colors"
              >
                Log first measurement
              </button>
            </div>
          ) : (
            <div className="mt-4 w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                className="w-full h-auto max-h-[220px]"
                role="img"
                aria-label="Waist measurement trend over time"
              >
                {/* Horizontal guide lines */}
                {[0, 0.5, 1].map((t) => {
                  const y = padY + t * innerH;
                  const val = yMax - t * (yMax - yMin);
                  return (
                    <g key={t}>
                      <line
                        x1={padX}
                        y1={y}
                        x2={chartWidth - padX}
                        y2={y}
                        stroke="#e3dfd3"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={padX - 8}
                        y={y + 4}
                        textAnchor="end"
                        fill="#6e786f"
                        fontSize="11"
                      >
                        {val.toFixed(0)}
                      </text>
                    </g>
                  );
                })}

                {/* Trend line */}
                {waistCoords.length > 1 ? (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#3e6250"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}

                {/* Data points */}
                {waistCoords.map((pt) => {
                  const isActive = activeWaistTooltip?.id === pt.id;
                  return (
                    <g
                      key={pt.id}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredWaistId(pt.id)}
                      onClick={() => setHoveredWaistId(pt.id)}
                    >
                      <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 6 : 4.5}
                        fill={isActive ? '#3e6250' : '#ffffff'}
                        stroke="#3e6250"
                        strokeWidth="2.5"
                      />
                      <text
                        x={pt.x}
                        y={chartHeight - 6}
                        textAnchor="middle"
                        fill="#6e786f"
                        fontSize="10"
                      >
                        {formatShortMonthDay(pt.date)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </section>

        {/* Weekly Minutes Bar Chart */}
        <section className="lg:col-span-5 bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-medium text-ink">Weekly movement</h2>
              <p className="text-[13px] text-ink-muted mt-0.5 tabular-nums">
                {hoveredWeek
                  ? `${weeklySeries.find((w) => w.weekStart === hoveredWeek)?.label}: ${
                      weeklySeries.find((w) => w.weekStart === hoveredWeek)?.minutes ?? 0
                    } min`
                  : 'Last 6 weeks · dashed line at 150 min'}
              </p>
            </div>
          </div>

          <div className="mt-5 relative h-[180px] flex items-end gap-2.5 pt-5 pb-6 border-b border-hairline">
            {/* Dashed 150 min reference line */}
            <div
              className="absolute left-0 right-0 border-t border-dashed border-sage/45 pointer-events-none"
              style={{
                bottom: `${24 + (WEEKLY_ACTIVE_GOAL_MINUTES / maxWeeklyMinutes) * 130}px`,
              }}
            >
              <span className="absolute right-0 -top-4 text-[10px] tabular-nums text-sage font-medium">
                150m
              </span>
            </div>

            {weeklySeries.map((week) => {
              const barHeight = Math.max(4, (week.minutes / maxWeeklyMinutes) * 130);
              const isCurrent = week.label === 'This wk';
              return (
                <button
                  key={week.weekStart}
                  type="button"
                  onMouseEnter={() => setHoveredWeek(week.weekStart)}
                  onMouseLeave={() => setHoveredWeek(null)}
                  onClick={() => setHoveredWeek(week.weekStart)}
                  className="flex-1 flex flex-col items-center justify-end h-full group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sage rounded-lg"
                >
                  <span className="text-[10px] tabular-nums text-ink-muted mb-1 opacity-80 group-hover:opacity-100">
                    {week.minutes > 0 ? week.minutes : ''}
                  </span>
                  <div
                    className={`w-full max-w-[34px] rounded-t-lg transition-all duration-200 ${
                      isCurrent ? 'bg-sage' : 'bg-sage/45 group-hover:bg-sage/75'
                    }`}
                    style={{ height: `${barHeight}px` }}
                  />
                  <span className="text-[10px] text-ink-soft mt-1.5 whitespace-nowrap">
                    {week.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 28-Day Calm Consistency Grid */}
      <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-xl font-medium text-ink">Last 28 days</h2>
            <p className="text-[13px] text-ink-muted mt-0.5">
              Gentle shade reflects daily check-ins. Blank days simply rest — nothing resets.
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-ink-soft shrink-0">
            <span>Quiet</span>
            <span className="w-3.5 h-3.5 rounded bg-linen border border-hairline" />
            <span className="w-3.5 h-3.5 rounded bg-sage/25" />
            <span className="w-3.5 h-3.5 rounded bg-sage/55" />
            <span className="w-3.5 h-3.5 rounded bg-sage" />
            <span>Full</span>
          </div>
        </div>

        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
          {last28Keys.map((key) => {
            const acts = data.activities.filter((a) => a.date === key);
            const { completed } = getDayHabitScore(data.days[key], acts);
            const shade =
              completed === 0
                ? 'bg-linen border border-hairline text-ink-soft'
                : completed <= 2
                ? 'bg-sage/20 text-ink'
                : completed <= 5
                ? 'bg-sage/50 text-ink'
                : 'bg-sage text-cream';

            return (
              <div
                key={key}
                title={`${formatShortMonthDay(key)}: ${completed} of 8 check-ins`}
                className={`aspect-square rounded-xl flex items-center justify-center text-[11px] font-medium tabular-nums ${shade}`}
              >
                {Number(key.slice(-2))}
              </div>
            );
          })}
        </div>
      </section>

      {/* Optional Weight Tracking Card */}
      <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium text-ink">Optional weight log</h2>
            <p className="text-[13px] text-ink-muted mt-0.5 max-w-[56ch]">{TARGET_WEIGHT_NOTE}</p>
          </div>
          <button
            type="button"
            onClick={() => onToggleShowWeight(!data.profile.showWeightTracking)}
            className="min-h-[40px] px-3.5 rounded-xl border border-hairline-strong text-[13px] font-medium text-ink hover:bg-linen transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            {data.profile.showWeightTracking ? 'Hide weight' : 'Show weight'}
          </button>
        </div>

        {data.profile.showWeightTracking ? (
          <div className="mt-4 pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[12px] text-ink-muted">Latest optional weight</p>
              <p className="text-xl font-semibold tabular-nums text-ink mt-0.5">
                {latestWeight ? `${latestWeight.weightKg.toFixed(1)} kg` : 'No weight entries yet'}
              </p>
            </div>
            <p className="text-[12px] text-ink-soft">
              Recorded in {weightPoints.length} entr{weightPoints.length === 1 ? 'y' : 'ies'} · No target line displayed
            </p>
          </div>
        ) : null}
      </section>

      {/* Measurement History */}
      <section className="bg-paper border border-hairline rounded-3xl px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-baseline justify-between gap-3 pb-2">
          <h2 className="font-display text-xl font-medium text-ink">Saved measurements</h2>
          <span className="text-[12px] text-ink-muted tabular-nums">
            {sortedMeasurements.length} entr{sortedMeasurements.length === 1 ? 'y' : 'ies'}
          </span>
        </div>

        {sortedMeasurements.length === 0 ? (
          <p className="text-[14px] text-ink-muted py-6 text-center">
            Your saved measurements will stay completely private on this device.
          </p>
        ) : (
          <div className="divide-y divide-hairline">
            {sortedMeasurements.map((m) => (
              <div key={m.id} className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[15px] font-medium text-ink tabular-nums">
                    {formatShortMonthDay(m.date)}
                    {typeof m.waistCm === 'number' ? (
                      <>
                        <span aria-hidden="true" className="mx-2 text-hairline-strong">
                          ·
                        </span>
                        <span className="text-sage">Waist {formatWaist(m.waistCm, unit)}</span>
                      </>
                    ) : null}
                    {data.profile.showWeightTracking && typeof m.weightKg === 'number' ? (
                      <>
                        <span aria-hidden="true" className="mx-2 text-hairline-strong">
                          ·
                        </span>
                        <span>{m.weightKg.toFixed(1)} kg</span>
                      </>
                    ) : null}
                  </p>
                  {m.note ? <p className="text-[13px] text-ink-muted mt-0.5 truncate">{m.note}</p> : null}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(m)}
                    aria-label="Edit measurement"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:text-ink hover:bg-linen transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMeasurement(m.id)}
                    aria-label="Delete measurement"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-ink-soft hover:text-danger hover:bg-danger-soft transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add/Edit Measurement Modal */}
      <DrawerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit measurement' : 'Add measurement'}
        subtitle="Waist is the main trend we follow. Weight is completely optional."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="m-date" className="block text-[13px] font-medium text-ink-muted mb-1.5">
              Date
            </label>
            <input
              id="m-date"
              type="date"
              max={todayKey}
              value={mDate}
              onChange={(e) => setMDate(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-sage"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="m-waist" className="block text-[13px] font-medium text-ink-muted mb-1.5">
                Waist ({unit})
              </label>
              <input
                id="m-waist"
                type="number"
                step="0.1"
                inputMode="decimal"
                placeholder={unit === 'cm' ? 'e.g. 74.5' : 'e.g. 29.3'}
                value={mWaist}
                onChange={(e) => setMWaist(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[15px] tabular-nums text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
              />
            </div>

            <div>
              <label htmlFor="m-weight" className="block text-[13px] font-medium text-ink-muted mb-1.5">
                Weight in kg (optional)
              </label>
              <input
                id="m-weight"
                type="number"
                step="0.1"
                inputMode="decimal"
                placeholder="Optional"
                value={mWeight}
                onChange={(e) => setMWeight(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[15px] tabular-nums text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
              />
            </div>
          </div>

          <div>
            <label htmlFor="m-note" className="block text-[13px] font-medium text-ink-muted mb-1.5">
              Note (optional)
            </label>
            <input
              id="m-note"
              type="text"
              placeholder="e.g. Morning before breakfast"
              value={mNote}
              onChange={(e) => setMNote(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-paper border border-hairline-strong px-3.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
            />
          </div>

          {formError ? (
            <p className="text-[13px] text-danger bg-danger-soft rounded-xl px-3.5 py-2.5">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover transition-colors"
          >
            {editingId ? 'Save changes' : 'Save measurement'}
          </button>
        </form>
      </DrawerModal>
    </div>
  );
}
