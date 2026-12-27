import { toPixel, type Scale } from "@/timeline/layout";
import type { Lane } from "@/timeline/placement";
import styles from "./Timeline.module.css";

interface Props {
  lane: Lane;
  scale: Scale;
  top: number;
  /** Where the lines of every tradition start, when they share it. */
  dawnAt?: number;
}

/** A tradition's line, dashed until its first dated event. */
export function Baseline({ lane, scale, top, dawnAt = lane.dawn?.position ?? lane.range.start }: Props) {
  const within = (position: number) => Math.min(scale.width, Math.max(0, toPixel(scale, position)));
  const from = within(dawnAt);
  const dated = within(lane.firstDated);
  return (
    <>
      <div className={styles.baseline} data-undated style={{ left: from, width: dated - from, top }} aria-hidden="true" />
      <div className={styles.baseline} style={{ left: dated, right: 0, top }} aria-hidden="true" />
    </>
  );
}
