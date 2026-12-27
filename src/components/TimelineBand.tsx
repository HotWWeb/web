import { useMemo } from "react";
import { fitSpans, stackSpans, type Scale } from "@/timeline/layout";
import type { MergedBands } from "@/timeline/merge";
import type { Lane, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { Baseline } from "./Baseline";
import { EventMarker } from "./EventMarker";
import { onScreen, placeMarkers, rangeBox } from "./laneGeometry";
import { curveOf, joinOf } from "./MergedLines";
import { SpanBar } from "./SpanBar";
import styles from "./Timeline.module.css";

const MARKER_ROW = 26;
const SPAN_ROW = 11;
const MARKER_GAP = 26;
/** The middle of a band's line, below its heading. */
export const BAND_LINE = MARKER_ROW / 2;
/** More rows of periods than this and a band is no longer narrow. */
const MAX_SPAN_ROWS = 2;

const CAPTION_LEFT = 41;
/** Too narrow a gap for a caption to say anything. */
const CAPTION_MIN = 120;

type Ranks = ReadonlyMap<string, number>;

const spanRowCount = (lane: Lane, ranks: Ranks) =>
  Math.min(MAX_SPAN_ROWS, Math.max(1, stackSpans(lane.spans.filter(({ event }) => ranks.has(event.id))).length));

export const bandHeight = (lane: Lane, ranks: Ranks) => MARKER_ROW + spanRowCount(lane, ranks) * SPAN_ROW + 2;

interface Props {
  /** Where the lines of every tradition start, when they share it. */
  dawnAt?: number;
  /** The bands whose lines join. */
  merged: MergedBands;
  traditionNames: ReadonlyMap<string, string>;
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
export function TimelineBand({ lane, dawnAt, merged, traditionNames, scale, visible, filtering, ranks, selectedId, onSelect, onZoomTo }: Props) {
  const shown = useMemo(() => {
    const isShown = ({ event }: { event: TimelineEvent }) => visible.has(event) && (filtering || ranks.has(event.id) || event.id === selectedId);
    return { points: lane.points.filter(isShown), spans: lane.spans.filter(isShown) };
  }, [lane, visible, filtering, ranks, selectedId]);
  const rank = ({ event }: { event: TimelineEvent }) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));

  const spanRows = spanRowCount(lane, ranks);
  const markers = placeMarkers(shown.points, lane.dawn, scale, MARKER_GAP);
  const branch = merged.branches.get(lane.tradition);
  const captionLeft = Math.max(CAPTION_LEFT, joinOf(scale, lane) + 12);
  const captionWidth = branch ? curveOf(scale, branch.end, lane).from - captionLeft - 12 : 0;
  const tellerOf = (events: TimelineEvent[]) => {
    const [teller, ...others] = new Set(events.map((event) => merged.guests.get(event)));
    return others.length ? undefined : teller;
  };
  const alsoIn = (event: TimelineEvent) => {
    const teller = merged.guests.get(event) ?? lane.tradition;
    const others = event.traditions.filter((id) => id !== teller).map((id) => traditionNames.get(id) ?? id);
    return others.length ? `Also told in ${others.join(", ")}` : undefined;
  };

  return (
    <div className={styles.band} style={{ height: bandHeight(lane, ranks) }}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to } = rangeBox(scale, { start, end });
        return onScreen(scale, from, to) && to > from && (
          <div key={era.id} className={styles.era} data-alternate={i % 2 === 1} style={{ left: from, width: to - from }} />
        );
      })}
      {lane.prologue && scale.view.start < lane.prologue.end && <div className={styles.prologue} style={{ ...rangeBox(scale, lane.prologue).style, top: 0 }} />}
      {!branch && <Baseline lane={lane} scale={scale} top={BAND_LINE} dawnAt={dawnAt} />}
      {branch && captionWidth > CAPTION_MIN && (
        <p className={styles.caption} style={{ left: captionLeft, maxWidth: captionWidth }} data-tip={branch.link.note}>{branch.link.label}</p>
      )}

      {markers.map((marker) => onScreen(scale, marker.x) && (
        <EventMarker key={marker.points[0].event.id} marker={marker} dawn={marker.points[0] === lane.dawn} y={BAND_LINE} teller={tellerOf(marker.points.map(({ event }) => event))} also={alsoIn(marker.points[0].event)} selectedId={selectedId} onSelect={onSelect} onZoomTo={onZoomTo} />
      ))}
      {fitSpans(shown.spans, rank, spanRows).map(({ span, row }) => (
        <SpanBar key={span.event.id} span={span} scale={scale} top={MARKER_ROW + row * SPAN_ROW} slim teller={tellerOf([span.event])} also={alsoIn(span.event)} selected={span.event.id === selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
