import { toPixel, type Scale } from "@/timeline/layout";
import { stretchesOf, type MergedBands } from "@/timeline/merge";
import type { Lane } from "@/timeline/placement";

/** How far apart lines that run together are, so that every colour shows. */
const STRAND = 4;
export const CURVE = 44;
export const OVERSCAN = 60;

/** Where a branch leaves its host's line, in pixels. It has arrived by its own next event, however close that is. */
export function curveOf(scale: Scale, end: number, lane: Lane) {
  const parts = toPixel(scale, end) + 14;
  const next = lane.points.find((point) => point !== lane.dawn);
  const to = Math.min(parts + CURVE, next ? toPixel(scale, next.position) : Infinity);
  return { from: to - CURVE, to };
}

/** Where a branch has joined its host's line, after its own story of the beginning. */
export const joinOf = (scale: Scale, lane: Lane) => (lane.dawn ? toPixel(scale, lane.dawn.position) + CURVE : -OVERSCAN);

/** A line's height, and that of the middle of the lines it runs with, where its marks are. */
interface Height {
  y: number;
  middle: number;
}

/** The line of a tradition that shares one for a time, from its height at the start to each it curves to. */
export interface JoinedPath extends Height {
  partings: (Height & { from: number; to: number })[];
}

/** The lines that run together, by tradition. `lineOf` is the height of each band's own line. */
export function buildPaths(merged: MergedBands, scale: Scale, lineOf: (tradition: string) => number): Map<string, JoinedPath> {
  const paths = new Map<string, JoinedPath>();
  for (const { tradition } of merged.lanes) {
    const stretches = stretchesOf(merged.branches, tradition, lineOf);
    if (stretches.length === 1) continue;
    const [first, ...rest] = stretches.map(({ middle, strand }) => ({ y: middle + strand * STRAND, middle }));
    const partings: JoinedPath["partings"] = [];
    rest.forEach((height, i) => {
      const { until, parting } = stretches[i];
      const { from, to } = curveOf(scale, until, merged.lanes.find((lane) => lane.tradition === parting)!);
      const last = partings.at(-1);
      // Two partings too close together to draw apart become one.
      if (last && from < last.to) Object.assign(last, height, { to });
      else partings.push({ ...height, from, to });
    });
    paths.set(tradition, { ...first, partings });
  }
  return paths;
}

/** The height of the marks on a line at some point along it. */
export function middleAt(path: JoinedPath, x: number) {
  let before = path.middle;
  for (const { from, to, middle } of path.partings) {
    if (x < from) break;
    if (x < to) {
      // The curves are cubic, with both handles halfway along.
      const along = (x - from) / (to - from);
      let [low, high] = [0, 1];
      for (let i = 0; i < 12; i++) {
        const t = (low + high) / 2;
        if (1.5 * t * (1 - t) + t ** 3 < along) low = t;
        else high = t;
      }
      return before + (middle - before) * (3 * low ** 2 - 2 * low ** 3);
    }
    before = middle;
  }
  return before;
}
