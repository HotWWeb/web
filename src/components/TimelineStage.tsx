import { useRef, useState, type SyntheticEvent } from "react";
import { formatYear, positionToYear } from "@/timeline/dates";
import { buildTicks, padRange, toPixel, zoomView } from "@/timeline/layout";
import type { Lane, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { TimelineLane, laneMinHeight } from "./TimelineLane";
import { TimelineOverview } from "./TimelineOverview";
import { useElementSize } from "./useElementSize";
import { usePanAndZoom } from "./usePanAndZoom";
import styles from "./Timeline.module.css";

interface Props {
  lanes: Lane[];
  limits: Range;
  view: Range;
  jump: (change: (view: Range) => Range) => void;
  glide: (change: (view: Range) => Range) => void;
  traditionNames: ReadonlyMap<string, string>;
  visible: ReadonlySet<string>;
  ranks: ReadonlyMap<string, number>;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onSelectEra: (id: string) => void;
}

interface Tip {
  text: string;
  x: number;
  y: number;
}

export function TimelineStage(props: Props) {
  const { lanes, limits, view, jump, glide, traditionNames, visible, ranks, selectedId, onSelect, onSelectEra } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(viewport);
  const [tip, setTip] = useState<Tip | null>(null);
  usePanAndZoom(viewport, jump);

  const scale = { view, width };
  const firstDated = Math.min(...lanes.map((lane) => lane.prologue?.end ?? lane.range.start));
  const ticks = buildTicks(scale, 84).filter(({ position }) => position >= firstDated);
  // Names the left edge when no tick is near it, so a close view still says when it is.
  const needsStart = !ticks.some(({ position }) => toPixel(scale, position) >= 0 && toPixel(scale, position) < 84);
  const startLabel = view.start < firstDated ? "Undated" : formatYear(positionToYear(view.start));
  const zoom = (factor: number) => glide((from) => zoomView(from, factor, (from.start + from.end) / 2));

  const showTip = (event: SyntheticEvent) => {
    const mark = (event.target as Element).closest<HTMLElement>("[data-tip]");
    if (!mark || !viewport.current) return setTip(null);
    const area = viewport.current.getBoundingClientRect();
    const box = mark.getBoundingClientRect();
    const middle = (Math.max(box.left, area.left) + Math.min(box.right, area.right)) / 2 - area.left;
    setTip({ text: mark.dataset.tip!, x: Math.min(Math.max(middle, 110), area.width - 110), y: box.top - area.top });
  };

  return (
    <div className={styles.stage}>
      <div
        ref={viewport}
        className={styles.viewport}
        onPointerOver={showTip}
        onPointerLeave={() => setTip(null)}
        onFocus={showTip}
        onBlur={() => setTip(null)}
      >
        <div className={styles.lanes}>
          {lanes.map((lane) => (
            <TimelineLane
              key={lane.tradition}
              lane={lane}
              name={traditionNames.get(lane.tradition) ?? lane.tradition}
              scale={scale}
              height={Math.max(laneMinHeight(lane), height / lanes.length)}
              visible={visible}
              ranks={ranks}
              selectedId={selectedId}
              onSelect={onSelect}
              onSelectEra={onSelectEra}
              onZoomTo={(range) => glide(() => range)}
            />
          ))}
        </div>
        {tip && (
          <div className={styles.tip} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
            {tip.text}
          </div>
        )}
      </div>

      <div className={styles.axis} aria-hidden="true">
        {needsStart && <em>{startLabel}</em>}
        {ticks.map(({ position, label }) => (
          <span key={position} style={{ left: toPixel(scale, position) }}>{label}</span>
        ))}
      </div>

      <div className={styles.controls}>
        <button type="button" onClick={() => zoom(0.5)} aria-label="Zoom out">−</button>
        <button type="button" onClick={() => zoom(2)} aria-label="Zoom in">+</button>
        <button type="button" className={styles.wide} onClick={() => glide(() => limits)}>Show all</button>
        <TimelineOverview lanes={lanes} limits={limits} view={view} jump={jump} />
      </div>
    </div>
  );
}

/** The view that shows a range with some room around it. */
export const frameRange = (range: Range) => padRange(range, 0.06);
