import { toPixel, type Scale } from "@/timeline/layout";
import type { MergedBands } from "@/timeline/merge";
import type { Lane } from "@/timeline/placement";
import styles from "./Timeline.module.css";

/** How far a joined line runs from the middle of its host's, so that both colours show. */
const STRAND = 4;
const CURVE = 44;
const OVERSCAN = 60;

/** Where a branch leaves its host's line, in pixels. It has arrived by its own next event, however close that is. */
export function curveOf(scale: Scale, end: number, lane: Lane) {
  const parts = toPixel(scale, end) + 14;
  const next = lane.points.find((point) => point !== lane.dawn);
  const to = Math.min(parts + CURVE, next ? toPixel(scale, next.position) : Infinity);
  return { from: to - CURVE, to };
}

/** Where a branch has joined its host's line, after its own story of the beginning. */
export const joinOf = (scale: Scale, lane: Lane) => (lane.dawn ? toPixel(scale, lane.dawn.position) + CURVE : -OVERSCAN);

interface Props {
  merged: MergedBands;
  scale: Scale;
  /** The height of each band's line. */
  lineOf: (tradition: string) => number;
}

/** The lines of bands that share a neighbour's for a time, drawn across both. */
export function MergedLines({ merged, scale, lineOf }: Props) {
  const right = scale.width + OVERSCAN;
  const within = (x: number) => Math.min(right, Math.max(-OVERSCAN, x));
  const curve = (from: number, to: number, start: number, end: number) => {
    const middle = (from + to) / 2;
    return to > -OVERSCAN && from < right && `M ${from} ${start} C ${middle} ${start} ${middle} ${end} ${to} ${end}`;
  };
  return (
    <svg className={styles.merged} aria-hidden="true">
      {[...merged.branches].map(([tradition, { host, end }]) => {
        const lane = merged.lanes.find((item) => item.tradition === tradition)!;
        const trunk = merged.lanes.find((item) => item.tradition === host)!;
        const own = lineOf(tradition);
        const joined = lineOf(host) + (own < lineOf(host) ? -STRAND : STRAND);
        const { from, to } = curveOf(scale, end, lane);
        const joins = joinOf(scale, lane);
        const dated = within(toPixel(scale, trunk.firstDated));
        const undated = [lane.dawn && curve(joins - CURVE, joins, own, joined), `M ${within(joins)} ${joined} H ${dated}`];
        const path = [
          from > -OVERSCAN && `M ${dated} ${joined} H ${within(from)}`,
          curve(from, to, joined, own),
          to < right && `M ${within(to)} ${own} H ${right}`,
        ];
        return (
          <g key={tradition} data-tradition={tradition}>
            <path data-undated d={undated.filter(Boolean).join(" ")} />
            <path d={path.filter(Boolean).join(" ")} />
          </g>
        );
      })}
    </svg>
  );
}
