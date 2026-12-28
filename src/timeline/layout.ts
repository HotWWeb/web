import { positionToYear, formatYear, SQUEEZES, yearToPosition } from "./dates.ts";
import type { PlacedPoint, Range } from "./placement.ts";

/** Maps positions on the timeline to pixels for the part in view. */
export interface Scale {
  view: Range;
  width: number;
}

export const toPixel = ({ view, width }: Scale, position: number) =>
  ((position - view.start) / (view.end - view.start)) * width;

export const toPosition = ({ view, width }: Scale, pixel: number) =>
  view.start + (pixel / width) * (view.end - view.start);

const MIN_VIEW_YEARS = 1;

/** Shows everything inside the limits. `margin` is the share of the view left free at each end. */
export const wholeView = (limits: Range, margin: number): Range => padRange(limits, margin / (1 - 2 * margin));

/** Keeps a view inside the limits, give or take the margin, without letting it shrink below one year. */
export function clampView(view: Range, limits: Range, margin = 0): Range {
  const whole = wholeView(limits, margin);
  const size = Math.min(Math.max(view.end - view.start, MIN_VIEW_YEARS), whole.end - whole.start);
  const middle = (view.start + view.end) / 2;
  const start = Math.min(Math.max(middle - size / 2, limits.start - margin * size), limits.end - (1 - margin) * size);
  return { start, end: start + size };
}

export function zoomView(view: Range, factor: number, anchor: number): Range {
  return { start: anchor - (anchor - view.start) / factor, end: anchor + (view.end - anchor) / factor };
}

export function padRange(range: Range, share: number): Range {
  const pad = (range.end - range.start) * share;
  return { start: range.start - pad, end: range.end + pad };
}

export interface Tick {
  position: number;
  label: string;
  /** Every second one, whatever part of the timeline is in view. */
  odd: boolean;
}

const TICK_STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

/** Squeezed years have their own spacing, and give way to the ticks after them. */
export function buildTicks(scale: Scale, minGap: number): Tick[] {
  const { start, end } = scale.view;
  const yearsPerGap = ((end - start) / scale.width) * minGap;
  let ticks: Tick[] = [];
  let until = Infinity;
  for (const [i, by] of [1, ...SQUEEZES.map((squeezed) => squeezed.by)].entries()) {
    const from = i < SQUEEZES.length ? yearToPosition(SQUEEZES[i].before) : -Infinity;
    if (from < end && until > start) {
      const next = ticks.length ? toPixel(scale, ticks[0].position) : Infinity;
      const earlier = ticksBetween({ start: Math.max(start, from), end: Math.min(end, until) }, yearsPerGap * by);
      ticks = [...earlier.filter(({ position }) => toPixel(scale, position) <= next - minGap), ...ticks];
    }
    until = from;
  }
  return ticks;
}

function ticksBetween(range: Range, yearsPerGap: number): Tick[] {
  const step = TICK_STEPS.find((candidate) => candidate >= yearsPerGap) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const first = Math.ceil(positionToYear(range.start) / step);
  const last = Math.floor(positionToYear(range.end) / step);
  const ticks: Tick[] = [];
  for (let i = first; i <= last; i++) {
    // There is no year 0. AD 1 stands in for it, unless every year already has a tick.
    if (i === 0 && step === 1) continue;
    const year = i === 0 ? 1 : i * step;
    ticks.push({ position: yearToPosition(year), label: formatYear(year), odd: i % 2 !== 0 });
  }
  return ticks;
}

export interface Marker {
  x: number;
  points: PlacedPoint[];
}

/** Merges points that would touch on screen. Expects points sorted by position. */
export function clusterPoints(points: PlacedPoint[], scale: Scale, minGap: number): Marker[] {
  const markers: Marker[] = [];
  for (const point of points) {
    let marker: Marker = { x: toPixel(scale, point.position), points: [point] };
    while (markers.length && marker.x - markers[markers.length - 1].x < minGap) {
      const before = markers.pop()!;
      const points = [...before.points, ...marker.points];
      const x = (before.x * before.points.length + marker.x * marker.points.length) / points.length;
      marker = { x, points };
    }
    markers.push(marker);
  }
  return markers;
}

export interface Label {
  point: PlacedPoint;
  markerX: number;
  left: number;
  width: number;
  /** 0 is the row nearest the markers. */
  row: number;
}

const LABEL_GAP = 10;

type LabelBox = Omit<Label, "row">;

const reaches = (label: LabelBox, pixel: number) =>
  pixel > label.left - LABEL_GAP && pixel < label.left + label.width + LABEL_GAP;

/** Whether `a` has to sit above `b`, so that the line down from `b` does not cross the name of `a`. */
function mustSitAbove(a: LabelBox, b: LabelBox) {
  if (reaches(a, b.markerX)) return true;
  const overlap = a.left < b.left + b.width + LABEL_GAP && b.left < a.left + a.width + LABEL_GAP;
  return overlap && !reaches(b, a.markerX) && a.left < b.left;
}

/** Gives each label the lowest row it can have, or returns null if they do not all fit. */
function assignRows(labels: LabelBox[], rows: number): Label[] | null {
  const below = labels.map((a) => labels.flatMap((b, i) => (a !== b && mustSitAbove(a, b) ? [i] : [])));
  const assigned = new Map<number, number>();
  // A chain longer than the rows available also catches two labels that would cross each other.
  const rowOf = (i: number, depth: number): number => {
    if (depth >= rows) return Infinity;
    let row = assigned.get(i);
    if (row === undefined) {
      row = Math.max(-1, ...below[i].map((next) => rowOf(next, depth + 1))) + 1;
      if (row < Infinity) assigned.set(i, row);
    }
    return row;
  };
  const result = labels.map((label, i) => ({ ...label, row: rowOf(i, 0) }));
  return result.every(({ row }) => row < rows) ? result : null;
}

/**
 * Places event names in rows above the markers, each with a line down to its marker. Names are
 * tried most important first, and one that cannot fit without crossing another is left out.
 */
export function placeLabels(
  markers: Marker[],
  rank: (point: PlacedPoint) => number,
  measure: (point: PlacedPoint) => number,
  width: number,
  rows: number,
): Label[] {
  const candidates = markers
    .filter(({ x }) => x >= 0 && x <= width)
    .map(({ x, points }) => {
      const point = points.reduce((best, next) => (rank(next) < rank(best) ? next : best));
      return { x, point, rank: rank(point), single: points.length === 1 };
    })
    .filter((candidate) => candidate.single || candidate.rank < Infinity)
    .sort((a, b) => (a.rank === b.rank ? 0 : a.rank - b.rank));

  let placed: Label[] = [];
  for (const { x, point } of candidates) {
    const labelWidth = Math.min(measure(point), width);
    const left = x + labelWidth > width ? Math.max(0, x - labelWidth) : x;
    placed = assignRows([...placed, { point, markerX: x, left, width: labelWidth }], rows) ?? placed;
  }
  return placed;
}

/** Stacks overlapping spans in as few rows as possible. Expects spans sorted by start. */
export function stackSpans<T extends Range>(spans: T[]): T[][] {
  const rows: T[][] = [];
  for (const span of spans) {
    const free = rows.find((row) => row[row.length - 1].end <= span.start);
    if (free) free.push(span);
    else rows.push([span]);
  }
  return rows;
}

/** Puts spans into a set number of rows, most important first. One that would overlap in every row is left out. */
export function fitSpans<T extends Range>(spans: T[], rank: (span: T) => number, rows: number): { span: T; row: number }[] {
  const placed: { span: T; row: number }[] = [];
  const byRank = [...spans].sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)));
  for (const span of byRank) {
    for (let row = 0; row < rows; row++) {
      if (placed.some((other) => other.row === row && other.span.start < span.end && span.start < other.span.end)) continue;
      placed.push({ span, row });
      break;
    }
  }
  return placed;
}

/** Moves from showing `from` to showing `to`, unless the view is already a closer look at part of both. */
export function carryView(view: Range, from: Range, to: Range): Range {
  const closeUp = (whole: Range) =>
    view.end - view.start < (whole.end - whole.start) * 0.93 && view.start >= whole.start && view.end <= whole.end;
  return closeUp(from) && closeUp(to) ? view : to;
}

/** Opens or closes one tradition. Opening closes the others, unless it is to sit alongside them. */
export function toggleOpen(open: string[], id: string, alongside: boolean): string[] {
  if (open.includes(id)) return open.filter((other) => other !== id);
  return alongside ? [...open, id] : [id];
}
