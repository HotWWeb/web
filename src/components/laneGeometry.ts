import { formatYearRange } from "@/timeline/dates";
import { clusterPoints, toPixel, type Marker, type Scale } from "@/timeline/layout";
import type { PlacedPoint, Range } from "@/timeline/placement";

/** Marks stay mounted slightly past the edge, so they slide out of view and do not vanish. */
const OVERSCAN = 60;

export const onScreen = ({ width }: Scale, from: number, to = from) => to > -OVERSCAN && from < width + OVERSCAN;

export function rangeBox(scale: Scale, range: Range) {
  const from = Math.max(-OVERSCAN, toPixel(scale, range.start));
  const to = Math.min(scale.width + OVERSCAN, toPixel(scale, range.end));
  // Text keeps to the part of the box that is on screen.
  return { from, to, style: { left: from, width: to - from, paddingLeft: Math.max(0, -from) } };
}

/** The markers for some of a lane's points. Its story of the beginning is never merged into a count, or covered by one. */
export function placeMarkers(points: PlacedPoint[], dawn: PlacedPoint | null, scale: Scale, gap: number): Marker[] {
  if (!dawn || !points.includes(dawn)) return clusterPoints(points, scale, gap);
  const x = toPixel(scale, dawn.position);
  const others = clusterPoints(points.filter((point) => point !== dawn), scale, gap);
  return [{ x, points: [dawn] }, ...others.map((marker) => ({ ...marker, x: Math.max(marker.x, x + gap) }))];
}

export function describeCluster(points: PlacedPoint[]) {
  const years = points.flatMap(({ event }) => (event.date.precision === "undated" ? [] : [event.date.start, event.date.end]));
  const when = years.length ? formatYearRange(Math.min(...years), Math.max(...years)) : "undated";
  return `${points.length} events, ${when}`;
}

const MAX_NAMES = 6;

/** The names of the events merged into one marker, one to a line. */
export function nameCluster(points: PlacedPoint[]) {
  const names = points.map(({ event }) => event.title);
  return (names.length > MAX_NAMES ? [...names.slice(0, MAX_NAMES - 1), `and ${names.length - MAX_NAMES + 1} more`] : names).join("\n");
}

/** The years that separate the events merged into one marker. */
export function clusterRange({ points }: Marker): Range {
  const start = points[0].position;
  const end = points[points.length - 1].position;
  const margin = Math.max((end - start) * 0.25, 0.1);
  return { start: start - margin, end: end + margin };
}
