import { formatYearRange } from "@/timeline/dates";
import { toPixel, type Marker, type Scale } from "@/timeline/layout";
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

export function describeCluster(points: PlacedPoint[]) {
  const years = points.flatMap(({ event }) => (event.date.precision === "undated" ? [] : [event.date.start, event.date.end]));
  const when = years.length ? formatYearRange(Math.min(...years), Math.max(...years)) : "undated";
  return `${points.length} events, ${when}`;
}

/** The years that separate the events merged into one marker. */
export function clusterRange({ points }: Marker): Range {
  const start = points[0].position;
  const end = points[points.length - 1].position;
  const margin = Math.max((end - start) * 0.25, 0.1);
  return { start: start - margin, end: end + margin };
}
