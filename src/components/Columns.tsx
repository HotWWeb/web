import { toPixel, type Scale, type Tick } from "@/timeline/layout";
import styles from "./Timeline.module.css";

/** Shades every second stretch between the dates along the bottom. */
export function Columns({ ticks, scale }: { ticks: Tick[]; scale: Scale }) {
  if (!ticks.length) return null;
  const edges = ticks.map(({ position, odd }) => ({ from: toPixel(scale, position), odd }));
  const columns = [{ from: 0, odd: !edges[0].odd }, ...edges];
  return (
    <div className={styles.columns} aria-hidden="true">
      {columns.map(({ from, odd }, i) => odd && <i key={i} style={{ left: from, width: Math.max(0, (columns[i + 1]?.from ?? scale.width) - from) }} />)}
    </div>
  );
}
