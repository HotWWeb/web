import type { EventDate } from "./types.ts";

/**
 * Positions on the timeline are continuous numbers without the BC/AD gap:
 * 1 BC covers 0 to 1 and AD 1 covers 1 to 2.
 */
export const yearToPosition = (year: number) => (year < 0 ? year + 1 : year);

export const positionToYear = (position: number) => {
  const whole = Math.floor(position);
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
