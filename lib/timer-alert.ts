import type { ActiveTimerState } from './types';

export function computeTimerElapsedMs(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): number {
  const runningDelta =
    timer.isRunning && timer.startedAtMs !== null
      ? Math.max(0, nowMs - timer.startedAtMs)
      : 0;
  const total = Math.max(0, timer.baseElapsedMs) + runningDelta;
  if (timer.mode === 'countdown') {
    const cap = Math.max(1, timer.targetMinutes) * 60 * 1000;
    return Math.min(cap, total);
  }
  return total;
}

export function isCountdownComplete(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): boolean {
  if (timer.mode !== 'countdown') return false;
  const cap = Math.max(1, timer.targetMinutes) * 60 * 1000;
  return computeTimerElapsedMs(timer, nowMs) >= cap;
}

export function getCountdownRemainingMs(
  timer: ActiveTimerState,
  nowMs: number = Date.now()
): number {
  const cap = Math.max(1, timer.targetMinutes) * 60 * 1000;
  return Math.max(0, cap - computeTimerElapsedMs(timer, nowMs));
}

export function getCountdownEndMs(timer: ActiveTimerState): number | null {
  if (timer.mode !== 'countdown' || !timer.isRunning || timer.startedAtMs === null) {
    return null;
  }
  const cap = Math.max(1, timer.targetMinutes) * 60 * 1000;
  const remainingFromStart = Math.max(0, cap - Math.max(0, timer.baseElapsedMs));
  return timer.startedAtMs + remainingFromStart;
}

/**
 * Plays a gentle 3-note chime using Web Audio API (works offline, zero audio files needed)
 * and/or vibrates the device when supported. Fails silently if blocked by browser autoplay policy.
 */
export function playTimerAlarm(options: { sound: boolean; vibrate: boolean }): void {
  if (typeof window === 'undefined') return;

  if (options.vibrate && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 120, 220, 120, 320]);
    } catch {
      // Vibration blocked or unsupported
    }
  }

  if (options.sound) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 warm chime

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.22);

        gain.gain.setValueAtTime(0.0001, now + i * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.22 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 0.65);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.22);
        osc.stop(now + i * 0.22 + 0.7);
      });

      // Repeat softly once more after a pause
      notes.forEach((freq, i) => {
        const start = now + 1.0 + i * 0.22;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.8);
      });

      window.setTimeout(() => {
        ctx.close().catch(() => {});
      }, 2400);
    } catch {
      // Autoplay restriction or audio unavailable
    }
  }
}
