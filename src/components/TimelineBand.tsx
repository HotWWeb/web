import { useMemo } from "react";
import { clusterPoints, fitSpans, placeLabels, stackSpans, type Scale } from "@/timeline/layout";
import type { Lane, PlacedPoint, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { EventMarker } from "./EventMarker";
import { onScreen, rangeBox } from "./laneGeometry";
import { SpanBar } from "./SpanBar";
import styles from "./Timeline.module.css";

const LABEL_ROW = 24;
const MARKER_ROW = 34;
const SPAN_ROW = 26;
const MARKER_GAP = 26;
const LETTER_WIDTH = 7.4;
const MAX_LABEL = 210;
/** More rows of names or periods than this and a band is no longer narrow. */
const MAX_LABEL_ROWS = 4;
const MAX_SPAN_ROWS = 2;

type Ranks = ReadonlyMap<string, number>;

const spanRowCount = (lane: Lane, ranks: Ranks) =>
  Math.min(MAX_SPAN_ROWS, Math.max(1, stackSpans(lane.spans.filter(({ event }) => ranks.has(event.id))).length));

export const bandMinHeight = (lane: Lane, ranks: Ranks) => LABEL_ROW + MARKER_ROW + spanRowCount(lane, ranks) * SPAN_ROW + 4;
export const BAND_GROWTH = (MAX_LABEL_ROWS - 1) * LABEL_ROW;

const measureLabel = ({ event }: PlacedPoint) => Math.min(MAX_LABEL, event.title.length * LETTER_WIDTH + 14);

interface Props {
  lane: Lane;
  scale: Scale;
  height: number;
  /** The events that pass the filters. */
  visible: ReadonlySet<TimelineEvent>;
  /** Whether filters are on, when a band shows every match and not only the key events. */
  filtering: boolean;
  ranks: Ranks;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onZoomTo: (range: Range) => void;
}

/** A closed tradition: its key events and periods in a narrow strip. */
export function TimelineBand({ lane, scale, height, visible, filtering, ranks, selectedId, onSelect, onZoomTo }: Props) {
  const shown = useMemo(() => {
    const isShown = ({ event }: { event: TimelineEvent }) => visible.has(event) && (filtering || ranks.has(event.id) || event.id === selectedId);
    return { points: lane.points.filter(isShown), spans: lane.spans.filter(isShown) };
  }, [lane, visible, filtering, ranks, selectedId]);
  const rank = ({ event }: { event: TimelineEvent }) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));

  const spanRows = spanRowCount(lane, ranks);
  const labelSpace = height - MARKER_ROW - spanRows * SPAN_ROW - 4;
  const markerY = labelSpace + MARKER_ROW / 2;
  const markers = clusterPoints(shown.points, scale, MARKER_GAP);
  const labels = placeLabels(markers, rank, measureLabel, scale.width, Math.max(1, Math.floor(labelSpace / LABEL_ROW)));

  return (
    <div className={styles.band} style={{ height }}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to } = rangeBox(scale, { start, end });
        return onScreen(scale, from, to) && to > from && (
          <div key={era.id} className={styles.era} data-alternate={i % 2 === 1} style={{ left: from, width: to - from }} />
        );
      })}
      {lane.prologue && scale.view.start < lane.prologue.end && <div className={styles.prologue} style={{ ...rangeBox(scale, lane.prologue).style, top: 0 }} />}
      <div className={styles.baseline} style={{ top: markerY }} />

      {labels.map(({ point: { event }, markerX, left, width, row }) => {
        const top = labelSpace - (row + 1) * LABEL_ROW;
        return (
          <div key={event.id}>
            <div className={styles.stem} style={{ left: markerX, top, height: markerY - top }} />
            <button
              type="button"
              tabIndex={-1}
              className={styles.label}
              data-selected={event.id === selectedId}
              data-align={left < markerX ? "end" : "start"}
              style={{ left, top, width }}
              onClick={() => onSelect(event)}
            >
              <strong>{event.title}</strong>
            </button>
          </div>
        );
      })}
      {markers.map((marker) => onScreen(scale, marker.x) && (
        <EventMarker key={marker.points[0].event.id} marker={marker} y={markerY} selectedId={selectedId} onSelect={onSelect} onZoomTo={onZoomTo} />
      ))}
      {fitSpans(shown.spans, rank, spanRows).map(({ span, row }) => (
        <SpanBar key={span.event.id} span={span} scale={scale} top={labelSpace + MARKER_ROW + row * SPAN_ROW} selected={span.event.id === selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
