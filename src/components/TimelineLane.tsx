import { memo, useMemo } from "react";
import { formatDate } from "@/timeline/dates";
import { placeLabels, stackSpans, type Scale } from "@/timeline/layout";
import type { Lane, PlacedPoint, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { Baseline } from "./Baseline";
import { EventMarker } from "./EventMarker";
import { onScreen, placeMarkers, rangeBox } from "./laneGeometry";
import { SpanBar } from "./SpanBar";
import styles from "./Timeline.module.css";

const ERA_HEIGHT = 34;
const MARKER_ROW = 40;
const LABEL_ROW = 44;
const SPAN_ROW = 26;
const MARKER_GAP = 26;
const LETTER_WIDTH = 7.6;
const MAX_LABEL = 230;

export const laneMinHeight = (lane: Lane) =>
  ERA_HEIGHT + 2 * LABEL_ROW + MARKER_ROW + stackSpans(lane.spans).length * SPAN_ROW + 12;

const measureLabel = ({ event }: PlacedPoint) => Math.min(MAX_LABEL, Math.max(event.title.length, 12) * LETTER_WIDTH + 14);

interface Props {
  lane: Lane;
  scale: Scale;
  height: number;
  /** The events that pass the filters. */
  visible: ReadonlySet<TimelineEvent>;
  ranks: ReadonlyMap<string, number>;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onSelectEra: (id: string) => void;
  onZoomTo: (range: Range) => void;
}

export const TimelineLane = memo(function TimelineLane(props: Props) {
  const { lane, scale, height, visible, ranks, selectedId, onSelect, onSelectEra, onZoomTo } = props;
  const { width, view } = scale;
  const points = useMemo(() => lane.points.filter(({ event }) => visible.has(event)), [lane, visible]);
  // Rows come from every span, so a filter does not move the ones that stay.
  const spanRows = useMemo(() => stackSpans(lane.spans), [lane]);

  const markers = placeMarkers(points, lane.dawn, scale, MARKER_GAP);
  const labelSpace = height - ERA_HEIGHT - MARKER_ROW - spanRows.length * SPAN_ROW - 12;
  const rank = ({ event }: PlacedPoint) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));
  const labels = placeLabels(markers, rank, measureLabel, width, Math.max(1, Math.floor(labelSpace / LABEL_ROW)));

  const markerTop = ERA_HEIGHT + labelSpace;

  return (
    <div className={styles.lane} style={{ height }}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to, style } = rangeBox(scale, { start, end });
        if (!onScreen(scale, from, to) || to <= from) return null;
        return (
          <div key={era.id} className={styles.era} data-alternate={i % 2 === 1} style={{ left: style.left, width: style.width }}>
            <button
              type="button"
              className={styles.eraName}
              style={{ paddingLeft: style.paddingLeft + (to - from > 40 ? 10 : 0), height: ERA_HEIGHT }}
              title={era.name}
              aria-label={`Show only ${era.name}`}
              onClick={() => onSelectEra(era.id)}
            >
              {to - from > 40 && era.name}
            </button>
          </div>
        );
      })}

      {lane.prologue && view.start < lane.prologue.end && (
        <div className={styles.prologue} style={{ ...rangeBox(scale, lane.prologue).style, top: ERA_HEIGHT }} aria-hidden="true" />
      )}

      <Baseline lane={lane} scale={scale} top={markerTop + MARKER_ROW / 2} />

      {labels.map(({ point: { event }, markerX, left, width: labelWidth, row }) => {
        const top = markerTop - (row + 1) * LABEL_ROW;
        return (
          <div key={event.id}>
            <div className={styles.stem} style={{ left: markerX, top, height: markerTop + MARKER_ROW / 2 - top }} aria-hidden="true" />
            <button
              type="button"
              tabIndex={-1}
              className={styles.label}
              data-selected={event.id === selectedId}
              data-align={left < markerX ? "end" : "start"}
              style={{ left, top, width: labelWidth }}
              onClick={() => onSelect(event)}
            >
              <strong>{event.title}</strong>
              <span>{formatDate(event.date)}</span>
            </button>
          </div>
        );
      })}

      {markers.map((marker) => onScreen(scale, marker.x) && (
        <EventMarker key={marker.points[0].event.id} marker={marker} dawn={marker.points[0] === lane.dawn} y={markerTop + MARKER_ROW / 2} selectedId={selectedId} onSelect={onSelect} onZoomTo={onZoomTo} />
      ))}

      {spanRows.flatMap((row, i) =>
        row.map((span) => visible.has(span.event) && (
          <SpanBar key={span.event.id} span={span} scale={scale} top={markerTop + MARKER_ROW + i * SPAN_ROW} selected={span.event.id === selectedId} onSelect={onSelect} />
        )),
      )}
    </div>
  );
});
