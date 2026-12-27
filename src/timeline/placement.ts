import { yearToPosition } from "./dates.ts";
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

export interface LaneEvent {
  event: TimelineEvent;
  /** The era of this lane's tradition that it falls in. */
  era: string;
}

/** One tradition's events, placed on the shared scale. */
export interface Lane {
  tradition: string;
  /** Every event, in story order. */
  events: LaneEvent[];
  points: PlacedPoint[];
  spans: PlacedSpan[];
  eras: PlacedEra[];
  range: Range;
  /** The stretch before the first dated event, where undated openings sit in story order. */
  prologue: Range | null;
}

const PROLOGUE_YEARS = 400;
const EPILOGUE_YEARS = 10;

const byStoryOrder = (a: TimelineEvent, b: TimelineEvent) => a.sequence - b.sequence;

function datedRange(event: TimelineEvent): Range | null {
  if (event.date.precision === "undated") return null;
  return { start: yearToPosition(event.date.start), end: yearToPosition(event.date.end) + 1 };
}

/**
 * Gives every point a position inside its own date range, in story order where the dates allow it.
 * Events that share a range are spread evenly, so they separate when zoomed in.
 * An event whose dates contradict the story order keeps its dates and does not move the others.
 */
function placePoints(events: TimelineEvent[], firstDated: number, lastDated: number): PlacedPoint[] {
  const windows = events.map((event) => ({ event, dated: datedRange(event), start: 0, end: 0, inOrder: true }));

  let earliest = firstDated - PROLOGUE_YEARS;
  for (const window of windows) {
    if (window.dated && window.dated.end <= earliest) {
      Object.assign(window, window.dated, { inOrder: false });
      continue;
    }
    window.start = Math.max(window.dated?.start ?? earliest, earliest);
    earliest = window.start;
  }

  const ordered = windows.filter((window) => window.inOrder);
  const firstDatedIndex = ordered.findIndex((window) => window.dated);
  let latest = lastDated + EPILOGUE_YEARS;
  for (let i = ordered.length - 1; i >= 0; i--) {
    if (i < firstDatedIndex) latest = Math.min(latest, firstDated);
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

/** Eras follow one another: each runs from its first event to the start of the next. */
function placeEras(eras: Era[], points: PlacedPoint[], spans: PlacedSpan[], range: Range): PlacedEra[] {
  const starts = new Map<string, number>();
  const include = (era: string, position: number) => starts.set(era, Math.min(starts.get(era) ?? Infinity, position));
  for (const { event, position } of points) include(event.era, position);
  for (const { event, start } of spans) include(event.era, start);

  const present = eras.filter((era) => starts.has(era.id)).sort((a, b) => starts.get(a.id)! - starts.get(b.id)!);
  return present.map((era, i) => ({
    era,
    start: i === 0 ? range.start : starts.get(era.id)!,
    end: i === present.length - 1 ? range.end : starts.get(present[i + 1].id)!,
  }));
}

/** Places events from another tradition by date alone, because their sequence means nothing here. */
function placeShared(events: TimelineEvent[], points: PlacedPoint[]): PlacedPoint[] {
  const taken = new Set(points.map(({ position }) => position));
  return events.flatMap((event) => {
    const range = datedRange(event);
    if (!range) return [];
    let position = (range.start + range.end) / 2;
    while (taken.has(position)) position = (position + range.end) / 2;
    taken.add(position);
    return [{ event, position }];
  });
}

/** The tradition's own events in story order, with each shared one before the first that comes after it. */
function orderEvents(own: TimelineEvent[], shared: TimelineEvent[], eras: PlacedEra[], positions: ReadonlyMap<TimelineEvent, number>): LaneEvent[] {
  const ordered: LaneEvent[] = own.map((event) => ({ event, era: event.era }));
  for (const event of shared) {
    const position = positions.get(event);
    const era = position !== undefined && eras.findLast(({ start }) => start <= position);
    if (!era) continue;
    const next = ordered.findIndex((other) => positions.get(other.event)! > position);
    ordered.splice(next < 0 ? ordered.length : next, 0, { event, era: era.era.id });
  }
  return ordered;
}

/** An event that also belongs to another tradition has its era there, and is placed here by its date. */
export function buildLane(tradition: string, allEvents: TimelineEvent[], allEras: Era[]): Lane | null {
  const ownEras = allEras.filter((era) => era.tradition === tradition);
  const events = allEvents.filter((event) => event.traditions.includes(tradition)).sort(byStoryOrder);
  const [own, shared] = [true, false].map((isOwn) => events.filter((event) => ownEras.some(({ id }) => id === event.era) === isOwn));
  const dated = events.map(datedRange).filter((range) => range !== null);
  if (!own.some(datedRange)) return null;

  const firstDated = Math.min(...dated.map((range) => range.start));
  const lastDated = Math.max(...dated.map((range) => range.end));
  const ownPoints = placePoints(own.filter((event) => event.kind === "point"), firstDated, lastDated);
  const points = [...ownPoints, ...placeShared(shared.filter((event) => event.kind === "point"), ownPoints)];
  const spans = events.flatMap((event) => {
    const range = event.kind === "span" ? datedRange(event) : null;
    return range ? [{ event, ...range }] : [];
  });

  const hasPrologue = points.some(({ position }) => position < firstDated);
  const range = {
    start: hasPrologue ? firstDated - PROLOGUE_YEARS : firstDated,
    end: Math.max(lastDated, ...points.map(({ position }) => position)),
  };
  const eras = placeEras(ownEras, points, spans, range);
  const positions = new Map([
    ...points.map(({ event, position }) => [event, position] as const),
    ...spans.map(({ event, start }) => [event, start] as const),
  ]);
  return {
    tradition,
    events: orderEvents(own, shared, eras, positions),
    points: points.sort((a, b) => a.position - b.position),
    spans: spans.sort((a, b) => a.start - b.start),
    eras,
    range,
    prologue: hasPrologue ? { start: range.start, end: firstDated } : null,
  };
}
