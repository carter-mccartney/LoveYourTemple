// The reading stopwatch: start it, put the phone down and read, then come back and log it.
// Saved on this device, so it keeps counting if the app is closed or the phone restarts.
import { useSyncExternalStore } from "react";

export interface Watch {
  startedAt: number;
  /** When it was paused (null while running). */
  pausedAt: number | null;
  /** Total time spent paused before the current stretch. */
  pausedMs: number;
}

const KEY = "lyt.bibleWatch";
let state: Watch | null = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
})();
const listeners = new Set<() => void>();

function set(next: Watch | null) {
  state = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* still works until the page closes */
  }
  listeners.forEach((l) => l());
}

export const useWatch = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );

/** Reading time so far, in ms. */
export const elapsed = (w: Watch, now = Date.now()) => (w.pausedAt ?? now) - w.startedAt - w.pausedMs;

export const startWatch = () => set({ startedAt: Date.now(), pausedAt: null, pausedMs: 0 });
export const pauseWatch = () => state && !state.pausedAt && set({ ...state, pausedAt: Date.now() });
export const resumeWatch = () => state?.pausedAt && set({ ...state, pausedMs: state.pausedMs + Date.now() - state.pausedAt, pausedAt: null });
export const clearWatch = () => set(null);

export const fmtElapsed = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
