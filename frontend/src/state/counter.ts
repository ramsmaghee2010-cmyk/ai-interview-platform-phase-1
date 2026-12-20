/**
 * Step and time counter for FND-A1 (DD-21). Client-side only, holds NO PII, read by tests via
 * window.__AIP_COUNTER__. What counts as a "step" is ambiguous (consent and the audio check
 * precede mode selection): this is raised as an issue and FND-A1 is NOT claimed.
 */
import type { SafeStorage } from '@/lib/storage';

const KEY = 'aip.counter';

export interface CounterSnapshot {
  startedAt: number | null;
  stepsSeen: string[];
  steps: number;
}

function read(storage: SafeStorage): CounterSnapshot {
  try {
    const raw = storage.get(KEY);
    if (raw) return JSON.parse(raw) as CounterSnapshot;
  } catch {
    /* fall through */
  }
  return { startedAt: null, stepsSeen: [], steps: 0 };
}

export function startCounter(storage: SafeStorage): void {
  storage.set(KEY, JSON.stringify({ startedAt: Date.now(), stepsSeen: [], steps: 0 }));
}

export function recordStep(storage: SafeStorage, step: string): void {
  const snap = read(storage);
  if (snap.startedAt === null || snap.stepsSeen.includes(step)) return;
  snap.stepsSeen.push(step);
  snap.steps = snap.stepsSeen.length;
  storage.set(KEY, JSON.stringify(snap));
}

export function clearCounter(storage: SafeStorage): void {
  storage.remove(KEY);
}

export function exposeCounter(storage: SafeStorage): void {
  if (typeof window === 'undefined') return;
  Object.defineProperty(window, '__AIP_COUNTER__', {
    configurable: true,
    get: () => {
      const s = read(storage);
      return { ...s, elapsedMs: s.startedAt === null ? null : Date.now() - s.startedAt };
    },
  });
}
