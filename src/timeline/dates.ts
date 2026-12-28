import type { EventDate } from "./types.ts";

/**
 * Few events are earlier than these years, so the years before each are squeezed to leave room for the rest.
 * `by` is how many take the room of one. Powers of two keep the sums exact.
 */
export const SQUEEZES = [{ before: -3500, by: 16 }, { before: -10000, by: 256 }];

/** Latest first, with where each begins to count, in years and on the scale. */
const squeezes: { by: number; edge: number; position: number }[] = [];
for (const { before, by } of SQUEEZES) {
  const later = squeezes.at(-1);
  const edge = before + 1;
  squeezes.push({ by, edge, position: later ? later.position + (edge - later.edge) / later.by : edge });
}

function squeeze(years: number) {
  const within = squeezes.findLast(({ edge }) => years < edge);
  return within ? within.position + (years - within.edge) / within.by : years;
}

function unsqueeze(position: number) {
  const within = squeezes.findLast((squeezed) => position < squeezed.position);
  return within ? within.edge + (position - within.position) * within.by : position;
}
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

/** Long numbers have a comma, as in 10,000. Years such as 3500 do not. */
const digits = (year: number) => (Math.abs(year) < 10000 ? `${Math.abs(year)}` : Math.abs(year).toLocaleString("en-GB"));

export const formatYear = (year: number) => (year < 0 ? `${digits(year)} BC` : `AD ${year}`);

export function formatYearRange(start: number, end: number) {
  if (start === end) return formatYear(start);
  if (start < 0 && end > 0) return `${formatYear(start)} – ${formatYear(end)}`;
  return start < 0 ? `${digits(start)}–${digits(end)} BC` : `AD ${start}–${end}`;
}

export function formatDate(date: EventDate) {
  if (date.precision === "undated") return "Undated";
  const range = formatYearRange(date.start, date.end);
  return date.precision === "approximate" ? `c. ${range}` : range;
}
