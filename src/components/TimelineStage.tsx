import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type SyntheticEvent } from "react";
import { formatYear, positionToYear, SQUEEZES, yearToPosition } from "@/timeline/dates";
import { mergeBands } from "@/timeline/merge";
import { buildTicks, padRange, toPixel } from "@/timeline/layout";
import type { Lane, Range } from "@/timeline/placement";
import type { Journey, Link, TimelineEvent } from "@/timeline/types";
import { Columns } from "./Columns";
import { rangeBox } from "./laneGeometry";
import { buildPaths } from "./joinedPaths";
import { MergedLines } from "./MergedLines";
import { PeopleTracks, tracksHeight, type Track } from "./PeopleTracks";
import { layOutBands, TimelineBand } from "./TimelineBand";
import { TimelineLane, laneMinHeight } from "./TimelineLane";
import { TimelineControls } from "./TimelineControls";
import { INITIAL, useElementSize } from "./useElementSize";
import { usePanAndZoom } from "./usePanAndZoom";
import { usePhone } from "./usePhone";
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
  links: Link[];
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

/** The width of the column of names, and what it is on a phone. */
const GUTTER = 214;
const NARROW_GUTTER = 112;
const NARROW = 700;
/** The bar with the name of a tradition that fills a phone. */
const NAME_BAR = 46;
/** The border between traditions. */
const GAP = 2;
/** The room the name of the dawn takes on the scale. */
const DAWN_LABEL = 100;
const LABELS = { less: "−", lessHint: "Zoom out", more: "+", moreHint: "Zoom in", all: "Show all" };

interface Tip {
  text: string;
  x: number;
  y: number;
  below: boolean;
}

export function TimelineStage(props: Props) {
  const { limits, view, jump, glide, traditionNames, openTraditions, links, onToggleTradition, visible, filtering, ranks, selectedId, onSelect, onSelectEra, tracks, selectedJourneyId, onSelectJourney } = props;
  const viewport = useRef<HTMLDivElement>(null);
  const size = useElementSize(viewport);
  const narrow = size.width <= NARROW;
  const phone = usePhone();
  const gutter = phone ? 0 : narrow ? NARROW_GUTTER : GUTTER;
  // A phone has room for one tradition in full or for all of them in brief, not both.
  const lanes = useMemo(
    () => (phone && openTraditions.length ? props.lanes.filter(({ tradition }) => openTraditions.includes(tradition)) : props.lanes),
    [phone, openTraditions, props.lanes],
  );
  const width = size.width - gutter;
  const [scrolled, setScrolled] = useState(0);
  const [tip, setTip] = useState<Tip | null>(null);
  usePanAndZoom(viewport, jump, gutter);

  const scale = { view, width };
  const merged = useMemo(() => mergeBands(lanes, links, openTraditions, visible), [lanes, links, openTraditions, visible]);
  const bands = merged.lanes.filter(({ tradition }) => !openTraditions.includes(tradition));
  const opened = lanes.length - bands.length;
  const space = size.height - tracksHeight(tracks, phone) - GAP * (lanes.length - 1);
  // Closed bands make way for what is open.
  const band = layOutBands(opened ? 0 : space, bands.length, narrow, phone);
  const openSpace = space - bands.length * band.height;
  const openHeight = (lane: Lane) => Math.max(laneMinHeight(lane), openSpace / opened - (phone ? NAME_BAR : 0));
  const isOpen = ({ tradition }: Lane) => openTraditions.includes(tradition);
  /** The middle of a closed band's line, from the top of everything that scrolls. */
  const lineOf = (tradition: string) => {
    const above = merged.lanes.slice(0, merged.lanes.findIndex((lane) => lane.tradition === tradition));
    const heights = above.map((lane) => (isOpen(lane) ? openHeight(lane) : band.height) + GAP);
    return heights.reduce((sum, height) => sum + height, tracksHeight(tracks, phone)) + band.line;
  };
  const paths = buildPaths(merged, scale, lineOf);
  const bottoms = merged.lanes.map((lane) => lineOf(lane.tradition) - band.line + (isOpen(lane) ? openHeight(lane) : band.height));
  /** How many traditions are further down than the part in view. */
  const below = bottoms.filter((bottom) => bottom > scrolled + size.height + band.height / 2).length;
  /** Where the years begin, after the undated openings. */
  const firstDated = Math.min(...lanes.map((lane) => lane.prologue?.end ?? lane.firstDated));
  // Every story of the beginning is at one point.
  const dawnAt = lanes.find((lane) => lane.dawn)?.dawn?.position;
  const dawnX = dawnAt === undefined ? -Infinity : toPixel(scale, dawnAt);
  const ticks = buildTicks(scale, 84).filter(({ position }) => position >= firstDated && toPixel(scale, position) > dawnX + DAWN_LABEL);
  const squeezed = { start: firstDated, end: yearToPosition(SQUEEZES[0].before) };
  const squeezedBox = rangeBox(scale, squeezed);
  // Names the left edge when no tick is near it, so a close view still says when it is.
  const needsStart = !(dawnX >= 0) && !ticks.some(({ position }) => toPixel(scale, position) >= 0 && toPixel(scale, position) < 84);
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
    <div className={styles.stage} data-measured={size !== INITIAL} style={{ "--gutter": `${gutter}px` } as CSSProperties}>
      <div
        ref={viewport}
        className={styles.viewport}
        onScroll={({ currentTarget }) => {
          setScrolled(currentTarget.scrollTop);
          setTip(null);
        }}
        // A finger that moves is dragging, not pointing.
        onPointerMove={({ pointerType }) => pointerType === "touch" && setTip(null)}
        onPointerOver={showTip}
        onPointerLeave={({ pointerType }) => pointerType !== "touch" && setTip(null)}
        onClickCapture={nameFirst}
        onFocus={showTip}
        onBlur={() => setTip(null)}
      >
        <div className={styles.lanes}>
          <PeopleTracks tracks={tracks} phone={phone} scale={scale} selectedId={selectedJourneyId} onSelect={onSelectJourney} />
          {lanes.map((lane, i) => {
            const { tradition } = lane;
            const name = traditionNames.get(tradition) ?? tradition;
            const open = openTraditions.includes(tradition);
            const shared = { lane, scale, visible, ranks, selectedId, onSelect, onZoomTo: (range: Range) => glide(() => range) };
            const events = [...lane.points, ...lane.spans];
            const matches = events.filter(({ event }) => visible.has(event)).length;
            const count = filtering ? `${matches} of ${events.length} events` : `${events.length} events`;
            const heading = (
              <>
                <strong data-tip={open ? undefined : `${name}\n${count}`}>{name}</strong>
                {open ? <span>{count}</span> : filtering && <span aria-label={count}>{matches}</span>}
              </>
            );
            return (
              <section key={tradition} className={styles.tradition} data-tradition={tradition} aria-label={`${name} timeline`}>
                {onToggleTradition ? (
                  <button type="button" className={styles.heading} style={{ height: open ? (phone ? NAME_BAR : undefined) : band.name }} aria-expanded={open} onClick={({ metaKey, ctrlKey }) => onToggleTradition(tradition, metaKey || ctrlKey)}>{heading}</button>
                ) : (
                  <div className={styles.heading} style={{ height: phone ? NAME_BAR : undefined }}>{heading}</div>
                )}
                {onToggleTradition && !open && opened > 0 && (
                  <button type="button" className={styles.alongside} aria-label={`Open ${name} alongside`} title="Open alongside. ⌘-click or Ctrl-click a band does the same." onClick={() => onToggleTradition(tradition, true)}>
                    +
                  </button>
                )}
                <div className={styles.plot}>
                  {open
                    ? <TimelineLane {...shared} height={openHeight(lane)} onSelectEra={onSelectEra} />
                    : <TimelineBand {...shared} layout={band} lane={merged.lanes[i]} dawnAt={dawnAt} merged={merged} path={paths.get(tradition)} top={lineOf(tradition) - band.line} traditionNames={traditionNames} filtering={filtering} />}
                </div>
              </section>
            );
          })}
          <Columns ticks={ticks} scale={scale} />
          <MergedLines merged={merged} paths={paths} scale={scale} lineOf={lineOf} />
        </div>
        {tip && (
          <div className={styles.tip} data-below={tip.below} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
            {tip.text}
          </div>
        )}
      </div>

      <div className={styles.foot} data-bar>
        {below > 0 && (
          <button type="button" className={styles.below} onClick={() => viewport.current?.scrollBy({ top: size.height - band.height, behavior: "smooth" })}>
            ↓ {below} more
          </button>
        )}
        <div className={styles.axis} aria-hidden="true">
          {squeezedBox.to > squeezedBox.from && <i style={{ left: squeezedBox.from, width: squeezedBox.to - squeezedBox.from }} />}
          {needsStart && <em>{startLabel}</em>}
          {dawnX >= 0 && <span style={{ left: dawnX }}>Dawn of time</span>}
          {ticks.filter(({ position }) => !needsStart || toPixel(scale, position) >= 0).map(({ position, label }) => (
            <span key={position} style={{ left: toPixel(scale, position) }}>{label}</span>
          ))}
        </div>
      </div>

      <TimelineControls lanes={lanes} limits={limits} view={view} jump={jump} glide={glide} labels={LABELS} />
    </div>
  );
}

/** The view that shows a range with some room around it. */
export const frameRange = (range: Range) => padRange(range, 0.06);
