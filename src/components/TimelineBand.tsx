import { useMemo } from "react";
import { clusterPoints, fitSpans, stackSpans, toPixel, type Scale } from "@/timeline/layout";
import type { Lane, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { EventMarker } from "./EventMarker";
import { onScreen, rangeBox } from "./laneGeometry";
import { SpanBar } from "./SpanBar";
import styles from "./Timeline.module.css";

const MARKER_ROW = 26;
const SPAN_ROW = 11;
const MARKER_GAP = 26;
/** More rows of periods than this and a band is no longer narrow. */
const MAX_SPAN_ROWS = 2;

type Ranks = ReadonlyMap<string, number>;

const spanRowCount = (lane: Lane, ranks: Ranks) =>
  Math.min(MAX_SPAN_ROWS, Math.max(1, stackSpans(lane.spans.filter(({ event }) => ranks.has(event.id))).length));

export const bandHeight = (lane: Lane, ranks: Ranks) => MARKER_ROW + spanRowCount(lane, ranks) * SPAN_ROW + 2;

interface Props {
  lane: Lane;
  scale: Scale;
  /** The events that pass the filters. */
  visible: ReadonlySet<TimelineEvent>;
  /** Whether filters are on, when a band shows every match and not only the key events. */
  filtering: boolean;
  ranks: Ranks;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onZoomTo: (range: Range) => void;
}

/** A closed tradition: its key events and periods in a narrow strip, named only when pointed at. */
export function TimelineBand({ lane, scale, visible, filtering, ranks, selectedId, onSelect, onZoomTo }: Props) {
  const shown = useMemo(() => {
    const isShown = ({ event }: { event: TimelineEvent }) => visible.has(event) && (filtering || ranks.has(event.id) || event.id === selectedId);
    return { points: lane.points.filter(isShown), spans: lane.spans.filter(isShown) };
  }, [lane, visible, filtering, ranks, selectedId]);
  const rank = ({ event }: { event: TimelineEvent }) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));

  const spanRows = spanRowCount(lane, ranks);
  const [opening] = lane.points;
  const markers = clusterPoints(shown.points, scale, MARKER_GAP).map((marker) =>
    // Stories of the beginning stay in line across the bands, even when later events join them in a count.
    lane.prologue && marker.points[0] === opening ? { ...marker, x: toPixel(scale, opening.position) } : marker,
  );
  const dated = Math.max(0, toPixel(scale, lane.firstDated));

  return (
    <div className={styles.band} style={{ height: bandHeight(lane, ranks) }}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to } = rangeBox(scale, { start, end });
        return onScreen(scale, from, to) && to > from && (
          <div key={era.id} className={styles.era} data-alternate={i % 2 === 1} style={{ left: from, width: to - from }} />
        );
      })}
      {lane.prologue && scale.view.start < lane.prologue.end && <div className={styles.prologue} style={{ ...rangeBox(scale, lane.prologue).style, top: 0 }} />}
      {/* The line breaks where the prologue ends, since what follows is not a length of time. */}
      {lane.prologue && <div className={styles.baseline} style={{ ...rangeBox(scale, lane.prologue).style, top: MARKER_ROW / 2 }} />}
      <div className={styles.baseline} style={{ left: dated, top: MARKER_ROW / 2 }} />

      {markers.map((marker) => onScreen(scale, marker.x) && (
        <EventMarker key={marker.points[0].event.id} marker={marker} y={MARKER_ROW / 2} selectedId={selectedId} onSelect={onSelect} onZoomTo={onZoomTo} />
      ))}
      {fitSpans(shown.spans, rank, spanRows).map(({ span, row }) => (
        <SpanBar key={span.event.id} span={span} scale={scale} top={MARKER_ROW + row * SPAN_ROW} slim selected={span.event.id === selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
