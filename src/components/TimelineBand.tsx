import { useMemo, type CSSProperties } from "react";
import { fitSpans, type Marker, type Scale } from "@/timeline/layout";
import type { MergedBands } from "@/timeline/merge";
import type { Lane, Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { Baseline } from "./Baseline";
import { EventMarker } from "./EventMarker";
import { onScreen, placeMarkers, rangeBox } from "./laneGeometry";
import { curveOf, joinOf, middleAt, type JoinedPath } from "./joinedPaths";
import { SpanBar } from "./SpanBar";
import styles from "./Timeline.module.css";

const SPAN_ROW = 6;
const MAX_MARK = 22;
/** Marks may reach this far over the periods, so that they stay readable in the thinnest band. */
const OVERLAP = 2;
/** A band at least this high has room for a second row of periods. */
const TWO_ROWS = 40;
const MAX_BAND = 62;
/** On a phone the name is above the line and not beside it. */
const NAME_ROW = 18;
const MIN_NAMED_BAND = 48;
const MAX_NAMED_BAND = 92;

const CAPTION_LEFT = 12;
/** Half the height of a caption and a little more, and about how wide one is. */
const CAPTION_LINE = 13;
const CAPTION_WIDTH = 280;
/** Too narrow a gap for a caption to say anything. */
const CAPTION_MIN = 120;

type Ranks = ReadonlyMap<string, number>;

/** How a closed band uses its height. */
export interface BandLayout {
  height: number;
  /** The middle of its line. */
  line: number;
  /** The size of a count. */
  mark: number;
  spanRows: number;
  /** The height of its name, inside the band or beside it. */
  name: number;
}

/** Shares the space between the bands, as far as they stay readable. Bands that do not fit are scrolled to. */
export function layOutBands(space: number, count: number, touch: boolean, named: boolean): BandLayout {
  if (named) {
    const height = Math.min(MAX_NAMED_BAND, Math.max(MIN_NAMED_BAND, Math.floor(space / Math.max(1, count))));
    const spanRows = height >= NAME_ROW + TWO_ROWS ? 2 : 1;
    const markRow = height - NAME_ROW - spanRows * SPAN_ROW - 1 + OVERLAP;
    return { height, spanRows, name: NAME_ROW, line: NAME_ROW + Math.round(markRow / 2), mark: Math.min(MAX_MARK, markRow) };
  }
  const height = Math.min(MAX_BAND, Math.max(touch ? 30 : 22, Math.floor(space / Math.max(1, count))));
  const spanRows = height >= TWO_ROWS ? 2 : 1;
  const markRow = height - spanRows * SPAN_ROW - 1 + OVERLAP;
  const line = Math.round(markRow / 2);
  return { height, spanRows, name: 2 * line, line, mark: Math.min(MAX_MARK, markRow) };
}

interface Props {
  layout: BandLayout;
  /** Where the lines of every tradition start, when they share it. */
  dawnAt?: number;
  /** The bands whose lines join. */
  merged: MergedBands;
  /** Its line, if it shares one for a time, and how far down the band is. */
  path?: JoinedPath;
  top: number;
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
export function TimelineBand({ layout, lane, dawnAt, merged, path, top, traditionNames, scale, visible, filtering, ranks, selectedId, onSelect, onZoomTo }: Props) {
  const shown = useMemo(() => {
    const isShown = ({ event }: { event: TimelineEvent }) => visible.has(event) && (filtering || ranks.has(event.id) || event.id === selectedId);
    return { points: lane.points.filter(isShown), spans: lane.spans.filter(isShown) };
  }, [lane, visible, filtering, ranks, selectedId]);
  const rank = ({ event }: { event: TimelineEvent }) => (event.id === selectedId ? -1 : (ranks.get(event.id) ?? Infinity));

  const { height, line, mark, spanRows } = layout;
  const markers = placeMarkers(shown.points, lane.dawn, scale, mark + 4);
  const branch = merged.branches.get(lane.tradition);
  const captionLeft = Math.max(CAPTION_LEFT, joinOf(scale, lane) + 12);
  /** Whether the line it shares runs through its caption, in a band too thin to hold both. */
  const crossed = path && line < CAPTION_LINE && Math.abs(middleAt(path, captionLeft + CAPTION_WIDTH) - top - line) < CAPTION_LINE;
  const captionWidth = branch ? curveOf(scale, branch.end, lane).from - captionLeft - 12 : 0;
  const tellerOf = (events: TimelineEvent[]) => {
    const [teller, ...others] = new Set(events.map((event) => merged.guests.get(event)));
    return others.length ? undefined : teller;
  };
  /** The tradition that a line drawn between two bands is shared with, for as long as it is. */
  const [partner, parting] = [...merged.branches].find(([, { host, link }]) => link.mutual && host === lane.tradition) ?? [];
  /** The other of the two that share the line, when a mark on it is for them both. */
  const partnerIn = ({ points }: Marker) => {
    if (!partner || !parting || points[0].position > parting.end || points[0] === lane.dawn) return undefined;
    const tellers = points.flatMap(({ event }) => merged.guests.get(event) ?? event.traditions);
    return tellers.includes(partner) && tellers.includes(lane.tradition) ? partner : undefined;
  };
  const alsoIn = (event: TimelineEvent) => {
    const teller = merged.guests.get(event) ?? lane.tradition;
    const others = event.traditions.filter((id) => id !== teller).map((id) => traditionNames.get(id) ?? id);
    return others.length ? `Also told in ${others.join(", ")}` : undefined;
  };

  return (
    <div className={styles.band} style={{ height, "--mark": `${mark}px` } as CSSProperties}>
      {lane.eras.map(({ era, start, end }, i) => {
        const { from, to } = rangeBox(scale, { start, end });
        return onScreen(scale, from, to) && to > from && (
          <div key={era.id} className={styles.era} data-alternate={i % 2 === 1} style={{ left: from, width: to - from }} />
        );
      })}
      {lane.prologue && scale.view.start < lane.prologue.end && <div className={styles.prologue} style={{ ...rangeBox(scale, lane.prologue).style, top: 0 }} />}
      {!path && <Baseline lane={lane} scale={scale} top={line} dawnAt={dawnAt} />}
      {branch && captionWidth > CAPTION_MIN && !crossed && (
        <p className={styles.caption} style={{ left: captionLeft, top: branch.link.mutual ? Math.max(0, line - 14) : line - 10, maxWidth: captionWidth }} data-tip={branch.link.note}>{branch.link.label}</p>
      )}

      {markers.map((marker) => onScreen(scale, marker.x) && (
        <EventMarker key={marker.points[0].event.id} marker={marker} dawn={marker.points[0] === lane.dawn} y={path && marker.points[0] !== lane.dawn ? middleAt(path, marker.x) - top : line} partner={partnerIn(marker)} teller={tellerOf(marker.points.map(({ event }) => event))} also={alsoIn(marker.points[0].event)} selectedId={selectedId} onSelect={onSelect} onZoomTo={onZoomTo} />
      ))}
      {fitSpans(shown.spans, rank, spanRows).map(({ span, row }) => (
        <SpanBar key={span.event.id} span={span} scale={scale} top={height - (spanRows - row) * SPAN_ROW} slim teller={tellerOf([span.event])} also={alsoIn(span.event)} selected={span.event.id === selectedId} onSelect={onSelect} />
      ))}
    </div>
  );
}
