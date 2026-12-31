/** Local-timezone calendar date helpers (never uses UTC shifts that mis-label late-evening logs). */

export function toDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(key: string, delta: number): string {
  const dt = fromDateKey(key);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = fromDateKey(fromKey);
  const b = fromDateKey(toKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

/** Returns Monday of the week containing `dateKey`. */
export function getWeekStart(dateKey: string): string {
  const dt = fromDateKey(dateKey);
  const day = dt.getDay(); // 0=Sun..6=Sat
  const offset = day === 0 ? -6 : 1 - day;
  dt.setDate(dt.getDate() + offset);
  return toDateKey(dt);
}

export function getWeekDays(dateKey: string): string[] {
  const start = getWeekStart(dateKey);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getRecentDateKeys(endKey: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(endKey, i - (count - 1)));
}

export function formatFriendlyDate(key: string, todayKey: string = toDateKey()): string {
  if (key === todayKey) return 'Today';
  if (key === addDays(todayKey, -1)) return 'Yesterday';
  if (key === addDays(todayKey, 1)) return 'Tomorrow';
  return fromDateKey(key).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatLongDate(key: string): string {
  return fromDateKey(key).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortMonthDay(key: string): string {
  return fromDateKey(key).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getWeekdayLetter(key: string): string {
  return fromDateKey(key).toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1);
}

export function getDayNumber(key: string): string {
  return String(fromDateKey(key).getDate());
}

export function getProgramWeekNumber(startDateKey: string, currentKey: string = toDateKey()): number {
  const elapsed = diffDays(startDateKey, currentKey);
  if (elapsed < 0) return 1;
  return Math.floor(elapsed / 7) + 1;
}

export function getGreetingByHour(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}
