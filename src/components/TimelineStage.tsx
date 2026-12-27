import { useEffect, useRef, useState, type MouseEvent, type SyntheticEvent } from "react";
import { formatYear, positionToYear, SQUEEZED_BEFORE, yearToPosition } from "@/timeline/dates";
import { buildTicks, padRange, toPixel } from "@/timeline/layout";
import type { Lane, Range } from "@/timeline/placement";
import type { Journey, TimelineEvent } from "@/timeline/types";
import { rangeBox } from "./laneGeometry";
import { PeopleTracks, tracksHeight, type Track } from "./PeopleTracks";
import { bandHeight, TimelineBand } from "./TimelineBand";
import { TimelineLane, laneMinHeight } from "./TimelineLane";
import { TimelineControls } from "./TimelineControls";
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
  /** The traditions shown in full, latest last. The others are narrow bands. */
  openTraditions: string[];
  /** Missing when there is only one tradition, which stays open. */
  onToggleTradition?: (id: string, alongside: boolean) => void;
  visible: ReadonlySet<TimelineEvent>;
  filtering: boolean;
  ranks: ReadonlyMap<string, number>;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onSelectEra: (id: string) => void;
  tracks: Track[];
  selectedJourneyId: string | null;
  onSelectJourney: (journey: Journey) => void;
}

const HEADING = 34;
const BAND_HEADING = 24;
/** The border between traditions. */
const GAP = 4;
const LABELS = { less: "−", lessHint: "Zoom out", more: "+", moreHint: "Zoom in", all: "Show all" };

interface Tip {
  text: string;
  x: number;
  y: number;
  below: boolean;
}

export function TimelineStage(props: Props) {
  const { lanes, limits, view, jump, glide, traditionNames, openTraditions, onToggleTradition, visible, filtering, ranks, selectedId, onSelect, onSelectEra, tracks, selectedJourneyId, onSelectJourney } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const { width, height } = useElementSize(viewport);
  const [tip, setTip] = useState<Tip | null>(null);
  usePanAndZoom(viewport, jump);

  const scale = { view, width };
  const bands = lanes.filter(({ tradition }) => !openTraditions.includes(tradition));
  const opened = lanes.length - bands.length;
  const headings = onToggleTradition ? HEADING * opened + BAND_HEADING * bands.length + GAP * (lanes.length - 1) : 0;
  const openSpace = height - tracksHeight(tracks) - headings - bands.reduce((sum, lane) => sum + bandHeight(lane, ranks), 0);
  const firstDated = Math.min(...lanes.map((lane) => lane.firstDated));
  const ticks = buildTicks(scale, 84).filter(({ position }) => position >= firstDated);
  const squeezed = { start: firstDated, end: yearToPosition(SQUEEZED_BEFORE) };
  const squeezedBox = rangeBox(scale, squeezed);
  // Names the left edge when no tick is near it, so a close view still says when it is.
  const needsStart = !ticks.some(({ position }) => toPixel(scale, position) >= 0 && toPixel(scale, position) < 84);
  const startLabel = view.start < firstDated ? "Undated" : formatYear(positionToYear(view.start));

  // An open tradition can be further down than the part in view.
  const latest = openTraditions.at(-1);
  useEffect(() => {
    if (latest) viewport.current?.querySelector(`[data-tradition="${latest}"]`)?.scrollIntoView({ block: "nearest" });
  }, [latest]);

  const markOf = (event: SyntheticEvent) => (event.target as Element).closest<HTMLElement>("[data-tip]");
  const showTip = (event: SyntheticEvent) => {
    const mark = markOf(event);
    if (!mark || !viewport.current) return setTip(null);
    const area = viewport.current.getBoundingClientRect();
    const box = mark.getBoundingClientRect();
    const middle = (Math.max(box.left, area.left) + Math.min(box.right, area.right)) / 2 - area.left;
    const below = box.top - area.top < area.height / 2;
    const y = (below ? box.bottom : box.top) - area.top + viewport.current.scrollTop;
    setTip({ text: mark.dataset.tip!, x: Math.min(Math.max(middle, 150), area.width - 150), y, below });
  };

  // A finger cannot hover, so its first tap on a count names the events, and the next zooms in.
  const touched = useRef<string | undefined>(undefined);
  const nameFirst = (event: MouseEvent<HTMLDivElement>) => {
    const mark = markOf(event);
    const text = mark?.dataset.precision === "cluster" ? mark.dataset.tip : undefined;
    const first = (event.nativeEvent as PointerEvent).pointerType === "touch" && text !== undefined && touched.current !== text;
    touched.current = first ? text : undefined;
    if (!first) return setTip(null);
    event.stopPropagation();
    showTip(event);
  };

  return (
    <div className={styles.stage}>
      <div
        ref={viewport}
        className={styles.viewport}
        onPointerOver={showTip}
        onPointerLeave={({ pointerType }) => pointerType !== "touch" && setTip(null)}
        onClickCapture={nameFirst}
        onFocus={showTip}
        onBlur={() => setTip(null)}
      >
        <div className={styles.lanes}>
          {lanes.map((lane) => {
            const { tradition } = lane;
            const name = traditionNames.get(tradition) ?? tradition;
            const open = openTraditions.includes(tradition);
            const shared = { lane, scale, visible, ranks, selectedId, onSelect, onZoomTo: (range: Range) => glide(() => range) };
            const events = [...lane.points, ...lane.spans];
            const matches = events.filter(({ event }) => visible.has(event)).length;
            return (
              <section key={tradition} className={styles.tradition} data-tradition={tradition} aria-label={`${name} timeline`}>
                {onToggleTradition && (
                  <button type="button" className={styles.heading} style={{ height: open ? HEADING : BAND_HEADING }} aria-expanded={open} onClick={({ metaKey, ctrlKey }) => onToggleTradition(tradition, metaKey || ctrlKey)}>
                    <strong>{name}</strong>
                    <span>{filtering ? `${matches} of ${events.length} events` : `${events.length} events`}</span>
                  </button>
                )}
                {onToggleTradition && !open && opened > 0 && (
                  <button type="button" className={styles.alongside} aria-label={`Open ${name} alongside`} title="⌘-click or Ctrl-click a band does the same" onClick={() => onToggleTradition(tradition, true)}>
                    Open alongside
                  </button>
                )}
                {open
                  ? <TimelineLane {...shared} height={Math.max(laneMinHeight(lane), openSpace / opened)} onSelectEra={onSelectEra} />
                  : <TimelineBand {...shared} filtering={filtering} />}
              </section>
            );
          })}
          <PeopleTracks tracks={tracks} scale={scale} selectedId={selectedJourneyId} onSelect={onSelectJourney} />
        </div>
        {tip && (
          <div className={styles.tip} data-below={tip.below} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
            {tip.text}
          </div>
        )}
      </div>

      <div className={styles.axis} aria-hidden="true">
        {squeezedBox.to > squeezedBox.from && <i style={{ left: squeezedBox.from, width: squeezedBox.to - squeezedBox.from }} />}
        {needsStart && <em>{startLabel}</em>}
        {ticks.filter(({ position }) => !needsStart || toPixel(scale, position) >= 0).map(({ position, label }) => (
          <span key={position} style={{ left: toPixel(scale, position) }}>{label}</span>
        ))}
      </div>

      <TimelineControls lanes={lanes} limits={limits} view={view} jump={jump} glide={glide} labels={LABELS} />
    </div>
  );
}

/** The view that shows a range with some room around it. */
export const frameRange = (range: Range) => padRange(range, 0.06);
