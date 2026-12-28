import { toPixel, type Scale } from "@/timeline/layout";
import { rootOf, type MergedBands } from "@/timeline/merge";
import { CURVE, joinOf, OVERSCAN, type JoinedPath } from "./joinedPaths";
import styles from "./Timeline.module.css";

interface Props {
  merged: MergedBands;
  paths: ReadonlyMap<string, JoinedPath>;
  scale: Scale;
  /** The height of each band's own line. */
  lineOf: (tradition: string) => number;
}

/** The lines of bands that share one for a time, drawn across all they run along. */
export function MergedLines({ merged, paths, scale, lineOf }: Props) {
  const right = scale.width + OVERSCAN;
  const within = (x: number) => Math.min(right, Math.max(-OVERSCAN, x));
  const curve = (from: number, to: number, start: number, end: number) => {
    const middle = (from + to) / 2;
    return to > -OVERSCAN && from < right && `M ${from} ${start} C ${middle} ${start} ${middle} ${end} ${to} ${end}`;
  };
  const laneOf = (tradition: string) => merged.lanes.find((lane) => lane.tradition === tradition)!;
  return (
    <svg className={styles.merged} aria-hidden="true">
      {[...paths].map(([tradition, { y: first, partings }]) => {
        const lane = laneOf(tradition);
        const joins = joinOf(scale, lane);
        const dated = within(toPixel(scale, laneOf(rootOf(merged.branches, tradition)).firstDated));
        const undated = [lane.dawn && curve(joins - CURVE, joins, lineOf(tradition), first), `M ${within(joins)} ${first} H ${dated}`];
        const path = [{ to: dated, y: first }, ...partings].flatMap(({ to, y }, i) => {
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
