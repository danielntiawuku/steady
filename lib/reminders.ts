import type { Reminder } from './types';

interface CapacitorLocalNotificationsPlugin {
  requestPermissions: () => Promise<{ display: string }>;
  getPending: () => Promise<{ notifications: { id: number }[] }>;
  cancel: (options: { notifications: { id: number }[] }) => Promise<void>;
  schedule: (options: {
    notifications: Array<{
      id: number;
      title: string;
      body: string;
      schedule: {
        on: { hour: number; minute: number };
        repeats: boolean;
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

/**
 * Single reminder adapter: syncs scheduled times with Capacitor Local Notifications
 * inside the Android APK, and gracefully stores the schedule in web preview mode.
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

    const pending = await plugin.getPending();
    if (pending.notifications.length > 0) {
      await plugin.cancel({ notifications: pending.notifications });
    }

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
