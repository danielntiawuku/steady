'use client';

import { useRef, useState } from 'react';
import {
  Bell,
  Copy,
  Download,
  RotateCcw,
  ShieldAlert,
  Smartphone,
  Upload,
  Volume2,
} from 'lucide-react';
import { formatTime12h, toDateKey } from '@/lib/date-utils';
import { isNativeNotificationAvailable } from '@/lib/reminders';
import { HEALTH_GUIDANCE_NOTE, SCHEMA_VERSION, TARGET_WEIGHT_NOTE } from '@/lib/routine-data';
import {
  exportBackupFile,
  getStorageBackendLabel,
  validateBackupJson,
  type BackupValidationResult,
} from '@/lib/storage';
import { playTimerAlarm } from '@/lib/timer-alert';
import type { AppData, Profile, Reminder, WaistUnit } from '@/lib/types';
import { DrawerModal, SwitchToggle } from './ui-primitives';

interface SettingsViewProps {
  data: AppData;
  reminderStatusMessage: string | null;
  hasUndoSnapshot: boolean;
  onUpdateReminder: (id: string, patch: Partial<Pick<Reminder, 'time' | 'enabled'>>) => void;
  onUpdateProfile: (patch: Partial<Profile>) => void;
  onRestoreBackup: (incoming: AppData, mode: 'merge' | 'replace') => void;
  onUndoLastChange: () => void;
  onResetAll: () => void;
  onNotify: (message: string) => void;
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export function SettingsView({
  data,
  reminderStatusMessage,
  hasUndoSnapshot,
  onUpdateReminder,
  onUpdateProfile,
  onRestoreBackup,
  onUndoLastChange,
  onResetAll,
  onNotify,
}: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupValidationResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [fallbackExportText, setFallbackExportText] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [nameDraft, setNameDraft] = useState(data.profile.userName ?? '');

  const nativeNotifs = isNativeNotificationAvailable();
  const storageLabel = getStorageBackendLabel();

  const handleExport = async () => {
    setExporting(true);
    try {
      const result = await exportBackupFile(data);
      if (result.method === 'failed') {
        setResetOpen(false);
        setFallbackExportText(result.jsonText);
        onNotify(result.error ?? 'Copy your backup text from the dialog.');
      } else if (result.method === 'native') {
        onNotify(`Backup ready to save (${result.filename})`);
      } else if (result.method === 'share') {
        onNotify(`Shared ${result.filename}`);
      } else {
        onNotify(`Exported ${result.filename}`);
      }
    } finally {
      setExporting(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = validateBackupJson(text);
      if (!result.valid) {
        setImportError(result.error ?? 'Invalid backup file.');
        return;
      }
      setPendingBackup(result);
    };
    reader.onerror = () => {
      setImportError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const handleCopyId = async () => {
    const ok = await copyTextWithFallback(data.profile.id);
    onNotify(ok ? 'Copied private device ID' : 'Could not copy ID on this device');
  };

  const handleTestAlarm = () => {
    playTimerAlarm({
      sound: data.profile.timerSoundEnabled,
      vibrate: data.profile.timerVibrateEnabled,
    });
    if (!data.profile.timerSoundEnabled && !data.profile.timerVibrateEnabled) {
      onNotify('Both sound and vibrate are off (silent alarm).');
    } else {
      onNotify('Played test timer alarm.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
          Settings
        </h1>
        <p className="text-[15px] text-ink-muted mt-1">
          Adjust reminder times for your class timetable, timer alarms, preferences, and backups.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Reminders & Timer Alarm */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-paper border border-hairline rounded-3xl px-5 py-5 sm:px-6">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-hairline">
              <div>
                <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
                  <Bell className="w-4 h-4 text-sage" />
                  <span>Class-friendly reminders</span>
                </h2>
                <p className="text-[13px] text-ink-muted mt-1">
                  {nativeNotifs
                    ? 'Scheduled directly on this Android phone — works offline.'
                    : 'Customize times here. Native alerts activate automatically inside the Android APK.'}
                </p>
              </div>
            </div>

            <div className="divide-y divide-hairline">
              {data.reminders.map((rem) => (
                <div
                  key={rem.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className={`text-[15px] font-medium ${rem.enabled ? 'text-ink' : 'text-ink-muted'}`}>
                      {rem.label}
                      <span aria-hidden="true" className="mx-2 text-hairline-strong">
                        ·
                      </span>
                      <span className="text-[13px] font-normal tabular-nums text-ink-muted">
                        {formatTime12h(rem.time)}
                      </span>
                    </p>
                    <p className="text-[13px] text-ink-soft mt-0.5 leading-snug">{rem.description}</p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                    <input
                      type="time"
                      value={rem.time}
                      aria-label={`${rem.label} reminder time`}
                      onChange={(e) => {
                        if (/^\d{2}:\d{2}$/.test(e.target.value)) {
                          onUpdateReminder(rem.id, { time: e.target.value });
                        }
                      }}
                      className="min-h-[40px] rounded-xl bg-cream border border-hairline-strong px-2.5 text-[13px] tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-sage"
                    />
                    <SwitchToggle
                      checked={rem.enabled}
                      onChange={(next) => onUpdateReminder(rem.id, { enabled: next })}
                      label={`Toggle ${rem.label} reminder`}
                    />
                  </div>
                </div>
              ))}
            </div>

            {reminderStatusMessage ? (
              <p className="mt-3 pt-3 border-t border-hairline text-[12px] text-ink-muted">
                {reminderStatusMessage}
              </p>
            ) : null}

            <p className="mt-3 text-[12px] text-ink-soft leading-relaxed">
              Tip: On Android phones with strict battery saving (Xiaomi, Tecno, Infinix, Oppo, Samsung), allow unrestricted battery/background activity for Steady so reminders and timer alarms arrive on time.
            </p>
          </section>

          {/* Timer Alarm Settings */}
          <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-medium text-ink flex items-center gap-2">
                  <Volume2 className="w-4 h-4 text-sage" />
                  <span>Workout timer alarm</span>
                </h2>
                <p className="text-[13px] text-ink-muted mt-1">
                  Running countdown timers keep going even when you close the app.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestAlarm}
                className="min-h-[38px] px-3 rounded-xl border border-hairline-strong bg-cream text-ink text-[12.5px] font-medium hover:bg-linen transition-colors whitespace-nowrap shrink-0"
              >
                Test alarm
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-hairline">
              <div>
                <p className="text-[14px] font-medium text-ink">Alarm sound</p>
                <p className="text-[12px] text-ink-soft">Play a gentle chime when countdown finishes</p>
              </div>
              <SwitchToggle
                checked={data.profile.timerSoundEnabled}
                onChange={(next) => onUpdateProfile({ timerSoundEnabled: next })}
                label="Toggle timer alarm sound"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-hairline">
              <div>
                <p className="text-[14px] font-medium text-ink">Vibration</p>
                <p className="text-[12px] text-ink-soft">Vibrate phone when countdown finishes</p>
              </div>
              <SwitchToggle
                checked={data.profile.timerVibrateEnabled}
                onChange={(next) => onUpdateProfile({ timerVibrateEnabled: next })}
                label="Toggle timer vibration"
              />
            </div>
          </section>
        </div>

        {/* Preferences & Backup */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-xl font-medium text-ink">Routine preferences</h2>

            <div>
              <label
                htmlFor="settings-user-name"
                className="block text-[13px] font-medium text-ink-muted mb-1.5"
              >
                Your name
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="settings-user-name"
                  type="text"
                  maxLength={40}
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="First name or nickname"
                  className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-cream border border-hairline-strong px-3.5 text-[14px] text-ink placeholder:text-ink-soft focus:outline-none focus:ring-2 focus:ring-sage"
                />
                <button
                  type="button"
                  onClick={() => {
                    const cleaned = nameDraft.trim().slice(0, 40);
                    if (!cleaned) {
                      setNameDraft(data.profile.userName ?? '');
                      onNotify('Name cannot be empty — kept your saved name.');
                      return;
                    }
                    onUpdateProfile({ userName: cleaned, onboardingCompleted: true });
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover transition-colors whitespace-nowrap shrink-0"
                >
                  Save
                </button>
              </div>
              <p className="text-[12px] text-ink-soft mt-1">
                Kept safe across refreshes, resets, and older backups.
              </p>
            </div>

            <div className="pt-2 border-t border-hairline">
              <label
                htmlFor="start-date"
                className="block text-[13px] font-medium text-ink-muted mb-1.5"
              >
                Program start date
              </label>
              <input
                id="start-date"
                type="date"
                max={toDateKey()}
                value={data.profile.programStartDate}
                onChange={(e) => {
                  if (e.target.value) {
                    onUpdateProfile({ programStartDate: e.target.value });
                  }
                }}
                className="w-full min-h-[44px] rounded-xl bg-cream border border-hairline-strong px-3.5 text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-sage"
              />
              <p className="text-[12px] text-ink-soft mt-1">
                Sets your current walking & strength pace across Weeks 1–8.
              </p>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-hairline">
              <div>
                <p className="text-[14px] font-medium text-ink">Waist unit</p>
                <p className="text-[12px] text-ink-soft">Converts saved entries safely</p>
              </div>
              <div className="inline-flex p-0.5 bg-linen border border-hairline rounded-xl">
                {(['cm', 'in'] as WaistUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onUpdateProfile({ waistUnit: u })}
                    className={`px-3 min-h-[36px] rounded-[10px] text-[13px] font-medium transition-colors ${
                      data.profile.waistUnit === u
                        ? 'bg-paper text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-hairline">
              <div>
                <p className="text-[14px] font-medium text-ink">Daily water guide</p>
                <p className="text-[12px] text-ink-soft">Chilled water counts too</p>
              </div>
              <select
                aria-label="Daily water guide glasses"
                value={data.profile.waterGoalGlasses}
                onChange={(e) =>
                  onUpdateProfile({ waterGoalGlasses: Number(e.target.value) || 8 })
                }
                className="min-h-[40px] rounded-xl bg-cream border border-hairline-strong px-3 text-[13px] tabular-nums text-ink focus:outline-none focus:ring-2 focus:ring-sage"
              >
                {[6, 7, 8, 9, 10, 12].map((g) => (
                  <option key={g} value={g}>
                    {g} glasses
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-hairline">
              <div className="pr-2">
                <p className="text-[14px] font-medium text-ink">Optional weight log</p>
                <p className="text-[12px] text-ink-soft">Hidden by default; no fixed target</p>
              </div>
              <SwitchToggle
                checked={data.profile.showWeightTracking}
                onChange={(next) => onUpdateProfile({ showWeightTracking: next })}
                label="Toggle optional weight tracking"
              />
            </div>
          </section>

          {/* Export / Import */}
          <section className="bg-paper border border-hairline rounded-3xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-medium text-ink">Backup & restore</h2>
              <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
                All entries stay on this phone. Save a backup before clearing app data,
                uninstalling, switching between debug and release APKs, or changing phones.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleExport}
                className="min-h-[46px] px-3.5 rounded-2xl bg-sage text-cream text-[13px] font-medium hover:bg-sage-hover disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>{exporting ? 'Preparing…' : 'Export JSON'}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[46px] px-3.5 rounded-2xl border border-hairline-strong bg-paper text-ink text-[13px] font-medium hover:bg-linen transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Import JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {hasUndoSnapshot ? (
              <button
                type="button"
                onClick={onUndoLastChange}
                className="w-full min-h-[42px] rounded-xl border border-sage-border bg-sage-soft text-sage text-[13px] font-medium hover:bg-sage hover:text-cream transition-colors flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo last reset or replace</span>
              </button>
            ) : null}

            {importError ? (
              <p className="text-[13px] text-danger bg-danger-soft rounded-xl px-3.5 py-2.5">
                {importError}
              </p>
            ) : null}

            <div className="pt-3 border-t border-hairline text-[12px] text-ink-soft space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">
                  Device ID: <span className="font-mono text-ink-muted">{data.profile.id.slice(0, 8)}</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="inline-flex items-center gap-1 text-sage font-medium hover:underline min-h-[32px] px-2"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>
              <p className="flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {storageLabel} · Schema v{SCHEMA_VERSION}
                </span>
              </p>
              <p className="text-[11.5px] leading-relaxed">
                Note: browser preview and the installed Android APK store data separately. Use Export/Import to move entries between them.
              </p>
            </div>
          </section>

          {/* Privacy & Health Note */}
          <section className="bg-linen/70 border border-hairline rounded-3xl p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-morning shrink-0 mt-0.5" />
              <p className="text-[12.5px] text-ink-muted leading-relaxed">{HEALTH_GUIDANCE_NOTE}</p>
            </div>
            <p className="text-[12.5px] text-ink-muted leading-relaxed">{TARGET_WEIGHT_NOTE}</p>
            <div className="pt-2 border-t border-hairline flex justify-end">
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="text-[12px] font-medium text-danger hover:underline min-h-[36px] px-2"
              >
                Reset all journal data
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Backup Import Confirmation Modal */}
      <DrawerModal
        open={Boolean(pendingBackup?.valid && pendingBackup.data)}
        onClose={() => setPendingBackup(null)}
        title="Restore backup"
        subtitle="Choose how to combine this file with your current journal."
      >
        {pendingBackup?.summary && pendingBackup.data ? (
          <div className="space-y-4">
            <div className="bg-linen/70 border border-hairline rounded-2xl p-4 text-[13px] text-ink space-y-1 tabular-nums">
              <p>{pendingBackup.summary.daysCount} daily journal records</p>
              <p>{pendingBackup.summary.activitiesCount} logged exercise sessions</p>
              <p>{pendingBackup.summary.measurementsCount} measurements</p>
              <p>{pendingBackup.summary.remindersCount} reminder schedules</p>
              {pendingBackup.summary.skippedCount > 0 ? (
                <p className="text-morning pt-1">
                  {pendingBackup.summary.skippedCount} malformed item(s) will be skipped.
                </p>
              ) : null}
              {pendingBackup.summary.clampedWaterCount > 0 ? (
                <p className="text-morning">
                  {pendingBackup.summary.clampedWaterCount} water entry(s) adjusted to max 20 glasses.
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  if (pendingBackup.data) {
                    onRestoreBackup(pendingBackup.data, 'merge');
                  }
                  setPendingBackup(null);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover transition-colors"
              >
                Merge with existing data
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingBackup.data) {
                    onRestoreBackup(pendingBackup.data, 'replace');
                  }
                  setPendingBackup(null);
                }}
                className="w-full min-h-[48px] rounded-2xl border border-hairline-strong bg-paper text-ink text-[14px] font-medium hover:bg-linen transition-colors"
              >
                Replace everything with backup
              </button>
              <p className="text-[11.5px] text-ink-soft text-center">
                Merge keeps your current preferences & reminders and combines differing notes. Replace saves an undo snapshot automatically.
              </p>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="w-full min-h-[44px] rounded-2xl text-ink-muted text-[13px] font-medium hover:text-ink transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </DrawerModal>

      {/* Fallback Copy JSON Modal */}
      <DrawerModal
        open={Boolean(fallbackExportText)}
        onClose={() => setFallbackExportText(null)}
        title="Copy backup JSON"
        subtitle="Direct download was blocked on this device. Copy and save this text safely."
      >
        {fallbackExportText ? (
          <div className="space-y-3">
            <textarea
              readOnly
              value={fallbackExportText}
              className="w-full h-44 rounded-xl bg-cream border border-hairline-strong p-3 text-[11px] font-mono text-ink"
            />
            <button
              type="button"
              onClick={async () => {
                const ok = await copyTextWithFallback(fallbackExportText);
                onNotify(ok ? 'Backup JSON copied' : 'Select the text manually to copy');
              }}
              className="w-full min-h-[46px] rounded-2xl bg-sage text-cream text-[14px] font-medium hover:bg-sage-hover"
            >
              Copy backup text
            </button>
          </div>
        ) : null}
      </DrawerModal>

      {/* Reset Confirmation Modal */}
      <DrawerModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset journal data?"
        subtitle="This removes your saved days, exercise logs, and measurements on this device."
      >
        <div className="space-y-3">
          <p className="text-[13px] text-ink-muted leading-relaxed">
            An undo snapshot is saved automatically on this device, and we still recommend exporting a JSON backup first.
          </p>
          <button
            type="button"
            onClick={handleExport}
            className="w-full min-h-[44px] rounded-2xl border border-sage-border bg-sage-soft text-sage text-[13px] font-medium hover:bg-sage hover:text-cream transition-colors"
          >
            Export backup first
          </button>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="flex-1 min-h-[46px] rounded-2xl border border-hairline-strong bg-paper text-ink text-[14px] font-medium hover:bg-linen"
            >
              Keep my data
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setResetOpen(false);
              }}
              className="flex-1 min-h-[46px] rounded-2xl bg-danger text-white text-[14px] font-medium hover:opacity-90"
            >
              Reset everything
            </button>
          </div>
        </div>
      </DrawerModal>
    </div>
  );
}
