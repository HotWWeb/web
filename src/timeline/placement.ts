import { yearEndToPosition, yearToPosition } from "./dates.ts";
import type { Era, TimelineEvent } from "./types.ts";

export interface Range {
  start: number;
  end: number;
}

export interface PlacedPoint {
  event: TimelineEvent;
  position: number;
}

export interface PlacedSpan extends Range {
  event: TimelineEvent;
}

export interface PlacedEra extends Range {
  era: Era;
}

/** One tradition's events, placed on the shared scale. */
export interface Lane {
  tradition: string;
  /** Every event, in story order. */
  events: TimelineEvent[];
  points: PlacedPoint[];
  spans: PlacedSpan[];
  eras: PlacedEra[];
  range: Range;
  /** The stretch that holds its undated openings, in story order. Traditions shown together share one. */
  prologue: Range | null;
  /** Its story of the beginning, if it has one. */
  dawn: PlacedPoint | null;
  /** Where its dated events begin. */
  firstDated: number;
}

/** The length of the stretch for undated openings, as a share of all the dated years. */
const PROLOGUE_SHARE = 0.14;
/** Where in it the stories of the beginning are. */
const DAWN_SHARE = 0.1;
const EPILOGUE_YEARS = 10;

const byStoryOrder = (a: TimelineEvent, b: TimelineEvent) => a.sequence - b.sequence;

function datedRange(event: TimelineEvent): Range | null {
  if (event.date.precision === "undated") return null;
  return { start: yearToPosition(event.date.start), end: yearEndToPosition(event.date.end) };
}

/** Where undated openings go, before the earliest date. */
export interface Openings extends Range {
  /** By event id. */
  positions: ReadonlyMap<string, number>;
}

/** The undated events a tradition tells before its first date. Expects story order. */
function openingOf(events: TimelineEvent[]): TimelineEvent[] {
  const points = events.filter(({ kind }) => kind === "point");
  const first = points.findIndex(({ date }) => date.precision !== "undated");
  return first < 0 ? points : points.slice(0, first);
}

/**
 * Places the undated openings of several traditions, each given as its own events, on equal terms, since no date puts one ahead of another.
 * They all start at the same point and move on one step at a time. A story that several tell is at the same
 * step in each, which is the furthest that any of them needs.
 */
export function shareOpenings(tellings: TimelineEvent[][]): Openings {
  const dated = tellings.flat().flatMap((event) => datedRange(event) ?? []);
  const end = Math.min(...dated.map((range) => range.start));
  const length = (Math.max(...dated.map((range) => range.end)) - end) * PROLOGUE_SHARE;
  const openings = tellings.map((events) => openingOf([...events].sort(byStoryOrder)));

  const steps = new Map(openings.flat().map(({ id }) => [id, 0]));
  // Each round settles at least one more step, so orders that contradict each other still come to an end.
  for (let round = 0, moved = true; moved && round < steps.size; round++) {
    moved = false;
    for (const opening of openings) {
      for (let i = 1; i < opening.length; i++) {
        const step = steps.get(opening[i - 1].id)! + 1;
        if (steps.get(opening[i].id)! >= step) continue;
        steps.set(opening[i].id, step);
        moved = true;
      }
    }
  }
  const dawn = end - length * (1 - DAWN_SHARE);
  const size = (end - dawn) / (Math.max(0, ...steps.values()) + 1);
  return { start: end - length, end, positions: new Map([...steps].map(([id, step]) => [id, dawn + step * size])) };
}

/**
 * Gives every point after the opening a position inside its own date range, in story order where the dates allow it.
 * Events that share a range are spread evenly, so they separate when zoomed in.
 * An event whose dates contradict the story order keeps its dates and does not move the others.
 */
function placePoints(events: TimelineEvent[], lastDated: number): PlacedPoint[] {
  const windows = events.map((event) => ({ event, dated: datedRange(event), start: 0, end: 0, inOrder: true }));

  let earliest = -Infinity;
  for (const window of windows) {
    if (window.dated && window.dated.end <= earliest) {
      Object.assign(window, window.dated, { inOrder: false });
      continue;
    }
    window.start = Math.max(window.dated?.start ?? earliest, earliest);
    earliest = window.start;
  }

  const ordered = windows.filter((window) => window.inOrder);
  let latest = lastDated + EPILOGUE_YEARS;
  for (let i = ordered.length - 1; i >= 0; i--) {
    latest = Math.min(ordered[i].dated?.end ?? latest, latest);
    ordered[i].end = latest;
  }

  const waitingAtEnd = new Map<number, number>();
  for (const { end } of ordered) waitingAtEnd.set(end, (waitingAtEnd.get(end) ?? 0) + 1);

  let previous = -Infinity;
  return windows.map(({ event, start, end, inOrder }) => {
    if (!inOrder) return { event, position: (start + end) / 2 };
    const waiting = waitingAtEnd.get(end)!;
    waitingAtEnd.set(end, waiting - 1);
    const from = Math.max(previous, start);
    previous = from + (end - from) / (waiting + 1);
    return { event, position: previous };
  });
}

/** Eras follow one another: each runs from its first event to the start of the next, or to the end of the prologue if nothing in it is dated. */
function placeEras(eras: Era[], points: PlacedPoint[], spans: PlacedSpan[], range: Range, firstDate: number): PlacedEra[] {
  const starts = new Map<string, number>();
  const include = (era: string, position: number) => starts.set(era, Math.min(starts.get(era) ?? Infinity, position));
  for (const { event, position } of points) include(event.era, position);
  for (const { event, start } of spans) include(event.era, start);

  const present = eras.filter((era) => starts.has(era.id)).sort((a, b) => starts.get(a.id)! - starts.get(b.id)!);
  const reachesDates = new Set([...points.filter(({ position }) => position > firstDate), ...spans].map(({ event }) => event.era));
  return present.map((era, i) => {
    const next = i === present.length - 1 ? range.end : starts.get(present[i + 1].id)!;
    return {
      era,
      start: i === 0 ? range.start : starts.get(era.id)!,
      end: reachesDates.has(era.id) ? next : Math.min(next, firstDate),
    };
  });
}

/** Expects events as the tradition tells them, and where undated openings go, if it shares that with others. */
export function buildLane(tradition: string, allEvents: TimelineEvent[], allEras: Era[], openings = shareOpenings([allEvents.filter((event) => event.traditions.includes(tradition))]), beginning?: string): Lane | null {
  const events = allEvents.filter((event) => event.traditions.includes(tradition)).sort(byStoryOrder);
  const dated = events.map(datedRange).filter((range) => range !== null);
  if (!dated.length) return null;

  const firstDated = Math.min(...dated.map((range) => range.start));
  const lastDated = Math.max(...dated.map((range) => range.end));
  const opening = openingOf(events);
  const points = [
    ...opening.map((event) => ({ event, position: openings.positions.get(event.id)! })),
    ...placePoints(events.filter((event) => event.kind === "point" && !opening.includes(event)), lastDated),
  ];
  const spans = events.flatMap((event) => {
    const range = event.kind === "span" ? datedRange(event) : null;
    return range ? [{ event, ...range }] : [];
  });

  const prologue = opening.length ? { start: openings.start, end: openings.end } : null;
  const range = {
    start: prologue?.start ?? firstDated,
    end: Math.max(lastDated, ...points.map(({ position }) => position)),
  };
  return {
    tradition,
    events,
    points: points.sort((a, b) => a.position - b.position),
    spans: spans.sort((a, b) => a.start - b.start),
    eras: placeEras(allEras.filter((era) => era.tradition === tradition), points, spans, range, openings.end),
    range,
    prologue,
    dawn: points.find(({ event }) => event.id === beginning) ?? null,
    firstDated,
  };
}
