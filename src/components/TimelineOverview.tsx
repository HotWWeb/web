import type { PointerEvent } from "react";
import type { Lane, Range } from "@/timeline/placement";
import styles from "./Timeline.module.css";

interface Props {
  lanes: Lane[];
  limits: Range;
  view: Range;
  jump: (change: (view: Range) => Range) => void;
}

/** The whole timeline in miniature, with the part in view marked. A pointer shortcut only. */
export function TimelineOverview({ lanes, limits, view, jump }: Props) {
  const percent = (position: number) => ((position - limits.start) / (limits.end - limits.start)) * 100;

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const middle = limits.start + ((event.clientX - left) / width) * (limits.end - limits.start);
    jump(({ start, end }) => ({ start: middle - (end - start) / 2, end: middle + (end - start) / 2 }));
  };

  return (
    <div
      className={styles.overview}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        moveTo(event);
      }}
      onPointerMove={(event) => event.currentTarget.hasPointerCapture(event.pointerId) && moveTo(event)}
    >
      {lanes.map((lane) => (
        <div key={lane.tradition} data-tradition={lane.tradition} className={styles.overviewLane}>
          {lane.points.map(({ event, position }) => <i key={event.id} style={{ left: `${percent(position)}%` }} />)}
        </div>
      ))}
      <b style={{ left: `${percent(view.start)}%`, width: `${percent(view.end) - percent(view.start)}%` }} />
    </div>
  );
}
