// Semantic haptic feedback, modeled on how Duolingo engineers theirs: callers express
// *intent* (selection / impact / success / warning / error), not raw durations. Each intent
// maps to a short, distinct vibration so different meanings *feel* different, and everything
// stays brief — overusing long buzzes causes "haptic fatigue" and people disable them.
//
// Backend: the Web Vibration API (navigator.vibrate). This covers Android Chrome / WebView /
// Firefox. It is a silent no-op on iOS Safari and desktop, so callers never branch on platform
// — they just ask for feedback and get it where the hardware allows. For true Taptic-Engine
// feedback on iPadOS, swap the body of `emit` for a Tauri/Capacitor native haptics plugin;
// nothing at the call sites changes.

export type ImpactStrength = 'light' | 'medium' | 'heavy';

// Durations in ms. Arrays alternate vibrate/pause for navigator.vibrate; meanings are tuned
// to feel distinct: outcomes (success/warning/error) have shape, taps are single ticks.
const PATTERNS: {
  selection: number;
  impact: Record<ImpactStrength, number>;
  success: number[];
  warning: number[];
  error: number[];
} = {
  selection: 8,
  impact: { light: 10, medium: 16, heavy: 28 },
  success: [10, 40, 22],
  warning: [16, 50, 16],
  error: [24, 40, 24, 40, 24],
};

// Two haptics fired within this window blur into one mushy buzz — collapse them so rapid
// taps don't stack into noise.
const MIN_INTERVAL_MS = 24;

let enabled = true;
let lastFiredAt = 0;

function vibrateSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

function emit(pattern: number | number[]): void {
  if (!enabled || !vibrateSupported()) return;
  const now = Date.now();
  if (now - lastFiredAt < MIN_INTERVAL_MS) return;
  lastFiredAt = now;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Some embedded webviews throw on vibrate; feedback must never break a real flow.
  }
}

/** Whether the device can actually produce vibration feedback (false on iOS/desktop). */
export function hapticsSupported(): boolean {
  return vibrateSupported();
}

/** Master switch, driven by the per-device feedback setting. */
export function setHapticsEnabled(value: boolean): void {
  enabled = value;
  if (!value && vibrateSupported()) navigator.vibrate(0); // cancel anything in flight
}

export const haptics = {
  /** Light tick for discrete state changes: a toggle, selecting/checking off an item. */
  selection: () => emit(PATTERNS.selection),
  /** Physical "tap" for pressing a button or card. */
  impact: (strength: ImpactStrength = 'medium') => emit(PATTERNS.impact[strength]),
  /** Confirming outcome — an action completed successfully. */
  success: () => emit(PATTERNS.success),
  /** Cautionary outcome. */
  warning: () => emit(PATTERNS.warning),
  /** Failed or blocked outcome — a distinct stutter. */
  error: () => emit(PATTERNS.error),
  /** Escape hatch for a bespoke moment; prefer the named intents above. */
  pattern: (pattern: number | number[]) => emit(pattern),
};
