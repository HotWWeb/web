import type { EventDate } from "./types.ts";

/** Few events are earlier than this, so the years before it are squeezed to leave room for the rest. */
export const SQUEEZED_BEFORE = -3500;
/** How many squeezed years take the room of one. A power of two keeps the sums exact. */
export const SQUEEZE = 16;

const squeezeEdge = SQUEEZED_BEFORE + 1;
const squeeze = (years: number) => (years < squeezeEdge ? squeezeEdge + (years - squeezeEdge) / SQUEEZE : years);
const unsqueeze = (position: number) => (position < squeezeEdge ? squeezeEdge + (position - squeezeEdge) * SQUEEZE : position);
const withoutGap = (year: number) => (year < 0 ? year + 1 : year);

/**
 * Positions on the timeline are continuous numbers without the BC/AD gap:
 * 1 BC covers 0 to 1 and AD 1 covers 1 to 2. This is where a year begins.
 */
export const yearToPosition = (year: number) => squeeze(withoutGap(year));

export const yearEndToPosition = (year: number) => squeeze(withoutGap(year) + 1);

export const positionToYear = (position: number) => {
  const whole = Math.floor(unsqueeze(position));
  return whole < 1 ? whole - 1 : whole;
};

export const formatYear = (year: number) => (year < 0 ? `${-year} BC` : `AD ${year}`);

export function formatYearRange(start: number, end: number) {
  if (start === end) return formatYear(start);
  if (start < 0 && end > 0) return `${formatYear(start)} – ${formatYear(end)}`;
  return start < 0 ? `${-start}–${-end} BC` : `AD ${start}–${end}`;
}

export function formatDate(date: EventDate) {
  if (date.precision === "undated") return "Undated";
  const range = formatYearRange(date.start, date.end);
  return date.precision === "approximate" ? `c. ${range}` : range;
}
