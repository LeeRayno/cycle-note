import type { Day, Span } from "./cycle";

export const STEP = 32;
export const center = (day: Day, origin: Day, step = STEP) => (day - origin + 0.5) * step;
export const nearest = (x: number, origin: Day, step = STEP) => origin + Math.floor(x / step);

export function rect(span: Span, origin: Day, step = STEP) {
  return { left: (span.start - origin) * step, width: (span.end - span.start) * step };
}

// Fit the entire red band and the right half of the draggable pill. Use
// integer pixel widths so a rounded scrollLeft never clips the first day.
export function rulerLayout(width: number, selected: Day, range: Span) {
  const distance = selected - range.start + 0.5;
  const reserve = width < 420 ? 72 : 84;
  const step = Math.min(STEP, Math.max(1, Math.floor((width - reserve) / distance)));
  const spare = width - (range.end - range.start) * step;
  const inset = Math.max(3, Math.floor(spare / 2));
  return { step, inset };
}

// Cross half a day to enter a notch. A small dead zone on reversal stops
// noisy touch coordinates near that boundary from repeatedly buzzing.
export function detent(raw: number, previous: Day, start: Day) {
  const threshold = previous === start ? 0.5 : 0.58;
  const day = Math.abs(raw - previous) < threshold ? previous : Math.round(raw);
  const offset = raw - day;
  return { day, position: day + 0.8 * offset ** 3 };
}

export function weight(distance: number) {
  return Math.abs(distance) >= 3 ? 0 : (1 + Math.cos(Math.PI * distance / 3)) / 2;
}
