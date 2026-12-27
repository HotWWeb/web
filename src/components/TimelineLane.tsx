import { memo, useMemo } from "react";
import { formatDate, formatYearRange } from "@/timeline/dates";
import { clusterPoints, placeLabels, stackSpans, toPixel, type Marker, type Scale } from "@/timeline/layout";
import type { Lane, PlacedPoint, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import styles from "./Timeline.module.css";

const ERA_HEIGHT = 34;
const MARKER_ROW = 40;
const LABEL_ROW = 44;
const SPAN_ROW = 26;
const MARKER_GAP = 26;
/** Marks stay mounted slightly past the edge, so they slide out of view and do not vanish. */
const OVERSCAN = 60;
const LETTER_WIDTH = 7.6;
const MAX_LABEL = 230;

export const laneMinHeight = (lane: Lane) =>
  ERA_HEIGHT + 2 * LABEL_ROW + MARKER_ROW + stackSpans(lane.spans).length * SPAN_ROW + 12;

const measureLabel = ({ event }: PlacedPoint) => Math.min(MAX_LABEL, Math.max(event.title.length, 12) * LETTER_WIDTH + 14);

function describeCluster(points: PlacedPoint[]) {
  const years = points.flatMap(({ event }) => (event.date.precision === "undated" ? [] : [event.date.start, event.date.end]));
  const when = years.length ? formatYearRange(Math.min(...years), Math.max(...years)) : "undated";
  return `${points.length} events, ${when}`;
}

interface Props {
  lane: Lane;
  name: string;
  scale: Scale;
  height: number;
  /** Ids of the events that pass the filters. */
  visible: ReadonlySet<string>;
  ranks: ReadonlyMap<string, number>;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onSelectEra: (id: string) => void;
  onZoomTo: (range: Range) => void;
}

export const TimelineLane = memo(function TimelineLane(props: Props) {
  const { lane, name, scale, height, visible, ranks, selectedId, onSelect, onSelectEra, onZoomTo } = props;
  const { width, view } = scale;
  const points = useMemo(() => lane.points.filter(({ event }) => visible.has(event.id)), [lane, visible]);
  // Rows come from every span, so a filter does not move the ones that stay.
  const spanRows = useMemo(() => stackSpans(lane.spans), [lane]);

  const markers = clusterPoints(points, scale, MARKER_GAP);
  const labelSpace = height - ERA_HEIGHT - MARKER_ROW - spanRows.length * SPAN_ROW - 12;
  const rank = ({ event }: PlacedPoint) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));
  const labels = placeLabels(markers, rank, measureLabel, width, Math.max(1, Math.floor(labelSpace / LABEL_ROW)));

  const markerTop = ERA_HEIGHT + labelSpace;
  const onScreen = (from: number, to = from) => to > -OVERSCAN && from < width + OVERSCAN;
  const box = (range: Range) => {
    const from = Math.max(-OVERSCAN, toPixel(scale, range.start));
    const to = Math.min(width + OVERSCAN, toPixel(scale, range.end));
    // Text keeps to the part of the box that is on screen.
    return { from, to, style: { left: from, width: to - from, paddingLeft: Math.max(0, -from) } };
  };

  const zoomToCluster = ({ points }: Marker) => {
    const start = points[0].position;
    const end = points[points.length - 1].position;
    const margin = Math.max((end - start) * 0.25, 0.1);
    onZoomTo({ start: start - margin, end: end + margin });
  };

  return (
    <section className={styles.lane} style={{ height }} data-tradition={lane.tradition} aria-label={`${name} timeline`}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to, style } = box({ start, end });
        if (!onScreen(from, to) || to <= from) return null;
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
        <div className={styles.prologue} style={{ ...box(lane.prologue).style, top: ERA_HEIGHT }} aria-hidden="true" />
      )}

      <div className={styles.baseline} style={{ top: markerTop + MARKER_ROW / 2 }} aria-hidden="true" />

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

      {markers.map((marker) => {
        if (!onScreen(marker.x)) return null;
        const [{ event }] = marker.points;
        const cluster = marker.points.length > 1;
        const text = cluster ? describeCluster(marker.points) : `${event.title}, ${formatDate(event.date)}`;
        return (
          <button
            key={event.id}
            type="button"
            className={styles.marker}
            data-precision={cluster ? "cluster" : event.date.precision}
            data-selected={marker.points.some((point) => point.event.id === selectedId)}
            data-tip={text}
            aria-label={cluster ? `${text}. Zoom in` : text}
            style={{ left: marker.x, top: markerTop + MARKER_ROW / 2 }}
            onClick={() => (cluster ? zoomToCluster(marker) : onSelect(event))}
          >
            <span>{cluster && marker.points.length}</span>
          </button>
        );
      })}

      {spanRows.flatMap((row, i) =>
        row.map((span) => {
          const { from, to, style } = box(span);
          if (!visible.has(span.event.id) || !onScreen(from, to)) return null;
          const text = `${span.event.title}, ${formatDate(span.event.date)}`;
          return (
            <button
              key={span.event.id}
              type="button"
              className={styles.span}
              data-selected={span.event.id === selectedId}
              data-traditional={span.event.date.precision === "traditional"}
              data-tip={text}
              aria-label={text}
              style={{ ...style, paddingLeft: style.paddingLeft + 7, top: markerTop + MARKER_ROW + i * SPAN_ROW }}
              onClick={() => onSelect(span.event)}
            >
              {to - from > 34 && span.event.title}
            </button>
          );
        }),
      )}
    </section>
  );
});
