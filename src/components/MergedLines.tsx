import { toPixel, type Scale } from "@/timeline/layout";
import { chainOf, type MergedBands } from "@/timeline/merge";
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

/** The lines of bands that share a neighbour's for a time, drawn across all they run along. */
export function MergedLines({ merged, scale, lineOf }: Props) {
  const right = scale.width + OVERSCAN;
  const within = (x: number) => Math.min(right, Math.max(-OVERSCAN, x));
  const curve = (from: number, to: number, start: number, end: number) => {
    const middle = (from + to) / 2;
    return to > -OVERSCAN && from < right && `M ${from} ${start} C ${middle} ${start} ${middle} ${end} ${to} ${end}`;
  };
  const laneOf = (tradition: string) => merged.lanes.find((lane) => lane.tradition === tradition)!;
  return (
    <svg className={styles.merged} aria-hidden="true">
      {[...merged.branches.keys()].map((tradition) => {
        const own = lineOf(tradition);
        const chain = chainOf(merged.branches, tradition);
        // The lines it runs along, the earliest first and its own last. The further away a line is, the further out it runs, so that no two overlap.
        const stretches = chain.map(({ host }, i) => lineOf(host) + (own < lineOf(host) ? -STRAND : STRAND) * (i + 1)).reverse().concat(own);
        const curves = chain.map(({ end }, i) => curveOf(scale, end, laneOf(i ? chain[i - 1].host : tradition))).reverse();
        const lane = laneOf(tradition);
        const joins = joinOf(scale, lane);
        const dated = within(toPixel(scale, laneOf(chain.at(-1)!.host).firstDated));
        const undated = [lane.dawn && curve(joins - CURVE, joins, own, stretches[0]), `M ${within(joins)} ${stretches[0]} H ${dated}`];
        // Two partings too close together to draw apart become one.
        const partings: { from: number; to: number; y: number }[] = [];
        curves.forEach(({ from, to }, i) => {
          const last = partings.at(-1);
          if (last && from < last.to) Object.assign(last, { to, y: stretches[i + 1] });
          else partings.push({ from, to, y: stretches[i + 1] });
        });
        const starts = [{ to: dated, y: stretches[0] }, ...partings];
        const path = starts.flatMap(({ to, y }, i) => {
          const next = partings[i];
          const [start, end] = [within(to), next ? within(next.from) : right];
          return [end > start && `M ${start} ${y} H ${end}`, next && curve(next.from, next.to, y, next.y)];
        });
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
