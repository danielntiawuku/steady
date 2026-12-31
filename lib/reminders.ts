import type { Reminder } from './types';

const TIMER_NOTIFICATION_ID = 901;
const REMINDER_CHANNEL_ID = 'steady-reminders';
// Monotonic sequence guard so a slow schedule() can never resurrect a cancelled/paused alarm
let timerOpSeq = 0;

interface CapacitorLocalNotificationsPlugin {
  checkPermissions?: () => Promise<{ display: string }>;
  requestPermissions: () => Promise<{ display: string }>;
  checkExactNotificationSetting?: () => Promise<{ exact_alarm: string }>;
  changeExactNotificationSetting?: () => Promise<{ exact_alarm: string }>;
  getPending: () => Promise<{ notifications: { id: number }[] }>;
  cancel: (options: { notifications: { id: number }[] }) => Promise<void>;
  createChannel?: (options: {
    id: string;
    name: string;
    description?: string;
    importance?: number; // 1=min..5=max
    vibration?: boolean;
    sound?: string;
  }) => Promise<void>;
  schedule: (options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      channelId?: string;
      schedule: {
        on?: { hour: number; minute: number };
        at?: Date | string;
        repeats?: boolean;
        allowWhileIdle?: boolean;
      };
    }>;
  }) => Promise<void>;
}

function getLocalNotificationsPlugin(): CapacitorLocalNotificationsPlugin | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    Capacitor?: { Plugins?: { LocalNotifications?: CapacitorLocalNotificationsPlugin } };
  };
  return w.Capacitor?.Plugins?.LocalNotifications ?? null;
}

export function isNativeNotificationAvailable(): boolean {
  return getLocalNotificationsPlugin() !== null;
}

function getTimerChannelId(sound: boolean, vibrate: boolean): string {
  if (sound && vibrate) return 'steady-timer-sound-vibrate';
  if (sound && !vibrate) return 'steady-timer-sound';
  if (!sound && vibrate) return 'steady-timer-vibrate';
  return 'steady-timer-silent';
}

async function ensureChannel(
  plugin: CapacitorLocalNotificationsPlugin,
  options: { id: string; name: string; description: string; sound: boolean; vibrate: boolean; highImportance: boolean }
): Promise<void> {
  if (typeof plugin.createChannel !== 'function') return;
  try {
    await plugin.createChannel({
      id: options.id,
      name: options.name,
      description: options.description,
      importance: options.highImportance ? (options.sound ? 4 : 3) : 3,
      vibration: options.vibrate,
      ...(options.sound ? {} : { sound: '' }),
    });
  } catch {
    // Channel API unavailable on web/older Android versions
  }
}

/**
 * Single reminder adapter: syncs scheduled times with Capacitor Local Notifications
 * inside the Android APK, and gracefully stores the schedule in web preview mode.
 * Never cancels TIMER_NOTIFICATION_ID (901).
 */
export async function syncRemindersWithDevice(reminders: Reminder[]): Promise<{
  mode: 'native' | 'web';
  message: string;
}> {
  const plugin = getLocalNotificationsPlugin();
  if (!plugin) {
    return {
      mode: 'web',
      message: 'Saved locally. Device alerts activate automatically when installed as the Android APK.',
    };
  }

  try {
    const permission = await plugin.requestPermissions();
    if (permission.display !== 'granted') {
      return {
        mode: 'native',
        message: 'Saved times. Allow notifications in Android settings to receive alerts.',
      };
    }

    await ensureChannel(plugin, {
      id: REMINDER_CHANNEL_ID,
      name: 'Daily reminders',
      description: 'Class-friendly hydration, meal, movement, and sleep reminders.',
      sound: true,
      vibrate: true,
      highImportance: false,
    });

    // Cancel all known reminder IDs (100..115) plus any pending non-timer notifications
    const idsToCancel = new Set<number>(Array.from({ length: 16 }, (_, i) => 100 + i));
    try {
      const pending = await plugin.getPending();
      for (const n of pending.notifications) {
        if (n.id !== TIMER_NOTIFICATION_ID) {
          idsToCancel.add(n.id);
        }
      }
    } catch {
      // Proceed with fixed range cancel
    }
    await plugin.cancel({
      notifications: Array.from(idsToCancel).map((id) => ({ id })),
    });

    const active = reminders.filter((r) => r.enabled);
    if (active.length === 0) {
      return { mode: 'native', message: 'All reminders turned off.' };
    }

    await plugin.schedule({
      notifications: active.map((r, index) => {
        const [hourStr, minStr] = r.time.split(':');
        return {
          id: 100 + index,
          title: `Steady · ${r.label}`,
          body: r.description,
          channelId: REMINDER_CHANNEL_ID,
          schedule: {
            on: {
              hour: Number(hourStr) || 8,
              minute: Number(minStr) || 0,
            },
            repeats: true,
            allowWhileIdle: true,
          },
        };
      }),
    });

    return {
      mode: 'native',
      message: `${active.length} daily reminder${active.length === 1 ? '' : 's'} scheduled on this phone.`,
    };
  } catch {
    return {
      mode: 'native',
      message: 'Reminder times saved; could not refresh Android alert schedule right now.',
    };
  }
}

/**
 * Schedules a one-shot local notification for when a running countdown finishes,
 * so the alarm fires even if the app is closed or backgrounded on Android.
 */
export async function scheduleTimerFinishNotification(
  endAtMs: number,
  activityLabel: string,
  options: { sound: boolean; vibrate: boolean }
): Promise<{ scheduled: boolean; message?: string }> {
  const mySeq = ++timerOpSeq;
  const plugin = getLocalNotificationsPlugin();
  if (!plugin) return { scheduled: false };

  if (endAtMs <= Date.now() + 500) return { scheduled: false };

  try {
    const permission = await plugin.requestPermissions();
    if (mySeq !== timerOpSeq) return { scheduled: false };
    if (permission.display !== 'granted') {
      return {
        scheduled: false,
        message: 'Allow notifications in Android settings so the timer alarm can ring while closed.',
      };
    }

    const channelId = getTimerChannelId(options.sound, options.vibrate);
    await ensureChannel(plugin, {
      id: channelId,
      name:
        options.sound && options.vibrate
          ? 'Workout timer (sound & vibrate)'
          : options.sound
            ? 'Workout timer (sound)'
            : options.vibrate
              ? 'Workout timer (vibrate)'
              : 'Workout timer (silent)',
      description: 'Alerts when a Steady countdown workout session finishes.',
      sound: options.sound,
      vibrate: options.vibrate,
      highImportance: true,
    });
    if (mySeq !== timerOpSeq) return { scheduled: false };

    await plugin.cancel({ notifications: [{ id: TIMER_NOTIFICATION_ID }] });
    if (mySeq !== timerOpSeq) return { scheduled: false };

    await plugin.schedule({
      notifications: [
        {
          id: TIMER_NOTIFICATION_ID,
          title: 'Steady · Session complete',
          body: `Your ${activityLabel.toLowerCase()} timer finished. Open Steady to save it to your log.`,
          channelId,
          schedule: {
            at: new Date(endAtMs),
            allowWhileIdle: true,
          },
        },
      ],
    });
    if (mySeq !== timerOpSeq) {
      await plugin.cancel({ notifications: [{ id: TIMER_NOTIFICATION_ID }] });
      return { scheduled: false };
    }
    return { scheduled: true };
  } catch {
    return { scheduled: false };
  }
}

export async function cancelTimerFinishNotification(): Promise<void> {
  timerOpSeq += 1;
  const plugin = getLocalNotificationsPlugin();
  if (!plugin) return;
  try {
    await plugin.cancel({ notifications: [{ id: TIMER_NOTIFICATION_ID }] });
  } catch {
    // Ignore cancel errors
  }
}

export interface StartupAlarmPermissionResult {
  mode: 'native' | 'web';
  notificationsGranted: boolean;
  exactAlarmGranted: boolean;
  message?: string;
}

/**
 * Runs immediately when Steady opens on Android:
 * 1. Requests notification permission right away so reminders and timer alarms work on first day.
 * 2. Syncs the default daily reminders immediately (no need to toggle one in Settings first).
 * 3. Checks Android 12+ exact alarm permission so alarms fire right on time.
 */
export async function initializeAlarmPermissionsOnStartup(
  reminders: Reminder[]
): Promise<StartupAlarmPermissionResult> {
  const plugin = getLocalNotificationsPlugin();
  if (!plugin) {
    return {
      mode: 'web',
      notificationsGranted: false,
      exactAlarmGranted: true,
    };
  }

  try {
    let displayStatus = 'prompt';
    if (typeof plugin.checkPermissions === 'function') {
      const checked = await plugin.checkPermissions();
      displayStatus = checked.display;
    }
    if (displayStatus !== 'granted') {
      const requested = await plugin.requestPermissions();
      displayStatus = requested.display;
    }

    const notificationsGranted = displayStatus === 'granted';
    let exactAlarmGranted = true;
    if (typeof plugin.checkExactNotificationSetting === 'function') {
      try {
        const exact = await plugin.checkExactNotificationSetting();
        exactAlarmGranted = exact.exact_alarm === 'granted';
      } catch {
        exactAlarmGranted = true;
      }
    }

    let message: string | undefined;
    if (notificationsGranted) {
      const syncRes = await syncRemindersWithDevice(reminders);
      message = syncRes.message;
    } else {
      message = 'Allow notifications in Android settings so reminders and timer alarms can ring.';
    }

    return {
      mode: 'native',
      notificationsGranted,
      exactAlarmGranted,
      message,
    };
  } catch {
    return {
      mode: 'native',
      notificationsGranted: false,
      exactAlarmGranted: true,
      message: 'Could not check notification permissions right now.',
    };
  }
}

export async function openExactAlarmSettings(): Promise<boolean> {
  const plugin = getLocalNotificationsPlugin();
  if (!plugin || typeof plugin.changeExactNotificationSetting !== 'function') {
    return false;
  }
  try {
    const res = await plugin.changeExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    return false;
  }
}
