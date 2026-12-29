import { zoomView } from "@/timeline/layout";
import type { Lane, Range } from "@/timeline/placement";
import { TimelineOverview } from "./TimelineOverview";
import styles from "./Timeline.module.css";

interface Props {
  lanes: Lane[];
  limits: Range;
  view: Range;
  jump: (change: (view: Range) => Range) => void;
  glide: (change: (view: Range) => Range) => void;
  labels: { less: string; lessHint: string; more: string; moreHint: string; all: string };
}

/** Changes which years are in view, on the timeline and on the map. */
export function TimelineControls({ lanes, limits, view, jump, glide, labels }: Props) {
  const zoom = (factor: number) => glide((from) => zoomView(from, factor, (from.start + from.end) / 2));
  return (
    <div className={styles.controls} data-bar>
      <button type="button" onClick={() => zoom(0.5)} aria-label={labels.lessHint}>{labels.less}</button>
      <button type="button" onClick={() => zoom(2)} aria-label={labels.moreHint}>{labels.more}</button>
      <button type="button" onClick={() => glide(() => limits)}>{labels.all}</button>
      <TimelineOverview lanes={lanes} limits={limits} view={view} jump={jump} />
    </div>
  );
}
