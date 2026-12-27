"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { filterEvents, isFiltering, NO_FILTERS, type Filters } from "@/timeline/filter";
import { groupByPlace } from "@/timeline/map";
import { formatYear, positionToYear } from "@/timeline/dates";
import { buildLane, type Range } from "@/timeline/placement";
import type { Named, TimelineData, TimelineEvent } from "@/timeline/types";
import { EventList } from "./EventList";
import { EventPanel } from "./EventPanel";
import { FilterBar } from "./FilterBar";
import { PlacePanel } from "./PlacePanel";
import { TimelineControls } from "./TimelineControls";
import { TimelineStage, frameRange } from "./TimelineStage";
import { useTimelineView } from "./useTimelineView";
import styles from "./TimelineExplorer.module.css";

// Mapbox is large and needs a browser, so it loads only when the map is opened.
const EventMap = dynamic(() => import("./EventMap"), { ssr: false, loading: () => <p className={styles.status}>Loading the map</p> });

const MAP_LABELS = {
  less: "More years", lessHint: "Show more years", more: "Fewer years", moreHint: "Show fewer years", all: "All years",
};

const MODES = [
  { id: "timeline", name: "Timeline" },
  { id: "map", name: "Map" },
  { id: "list", name: "List" },
] as const;
type Mode = (typeof MODES)[number]["id"];

const nameById = (items: Named[]) => new Map(items.map(({ id, name }) => [id, name]));

function indexData(data: TimelineData) {
  const lanes = data.traditions.map(({ id }) => buildLane(id, data.events, data.eras)).filter((lane) => lane !== null);
  const extents = new Map<string, Range>();
  for (const lane of lanes) {
    for (const { event, position } of lane.points) extents.set(event.id, { start: position, end: position });
    for (const { event, start, end } of lane.spans) extents.set(event.id, { start, end });
  }
  return {
    lanes,
    extents,
    places: new Map(data.places.map((place) => [place.id, place])),
    placeNames: nameById(data.places),
    firstDated: Math.min(...lanes.map(({ range, prologue }) => prologue?.end ?? range.start)),
    // A range ends where the following year begins.
    lastYear: Math.max(...lanes.map(({ range }) => range.end)) - 1,
    limits: frameRange({
      start: Math.min(...lanes.map(({ range }) => range.start)),
      end: Math.max(...lanes.map(({ range }) => range.end)),
    }),
    eraRanges: new Map<string, Range>(lanes.flatMap((lane) => lane.eras.map(({ era, start, end }) => [era.id, { start, end }]))),
    // Sequence is only comparable within a tradition, so the lanes follow one another.
    storyOrder: [...new Set(lanes.flatMap(({ tradition }) =>
      data.events.filter(({ traditions }) => traditions.includes(tradition)).sort((a, b) => a.sequence - b.sequence),
    ))],
    eventById: new Map(data.events.map((event) => [event.id, event])),
    ranks: new Map(data.highlights.map((id, i) => [id, i])),
    traditionNames: nameById(data.traditions),
    eraNames: nameById(data.eras),
    regionNames: nameById(data.regions),
    workNames: nameById(data.works),
  };
}

export function TimelineExplorer({ data }: { data: TimelineData }) {
  const index = useMemo(() => indexData(data), [data]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("timeline");
  const { view, jump, glide } = useTimelineView(index.limits);

  const events = useMemo(() => filterEvents(index.storyOrder, filters), [index, filters]);
  const visible = useMemo(() => new Set(events.map(({ id }) => id)), [events]);
  const selected = selectedId ? index.eventById.get(selectedId) : undefined;

  // Framed by the filters alone, so the map holds still while the years change.
  const framePlaces = useMemo(() => groupByPlace(events, index.places).map(({ place }) => place), [events, index]);
  const groups = useMemo(() => {
    if (mode !== "map") return [];
    const inYears = events.filter(({ id }) => {
      const extent = index.extents.get(id);
      return extent && extent.end >= view.start && extent.start <= view.end;
    });
    return groupByPlace(inYears, index.places);
  }, [mode, events, index, view]);
  const mappedCount = new Set(groups.flatMap((group) => group.events.map(({ id }) => id))).size;
  const placeGroup = mode === "map" ? groups.find(({ place }) => place.id === placeId) : undefined;
  const yearAt = (position: number) => (position < index.firstDated ? "undated beginnings" : formatYear(positionToYear(position)));

  /** Moves the timeline only as far as it takes to bring an event into view. */
  const reveal = useCallback((id: string) => {
    const extent = index.extents.get(id);
    if (!extent) return;
    glide((from) => {
      const size = from.end - from.start;
      const inView = extent.end > from.start + size * 0.08 && extent.start < from.end - size * 0.08;
      if (inView) return from;
      const middle = (extent.start + extent.end) / 2;
      return { start: middle - size / 2, end: middle + size / 2 };
    });
  }, [index, glide]);

  const select = useCallback((event: TimelineEvent) => {
    setSelectedId(event.id);
    window.history.replaceState(null, "", `#${event.id}`);
    reveal(event.id);
  }, [reveal]);

  // Closing an event opened from a place goes back to that place.
  const close = useCallback(() => {
    if (!selectedId) setPlaceId(null);
    setSelectedId(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [selectedId]);

  const selectPlace = useCallback((id: string) => {
    close();
    setPlaceId(id);
  }, [close]);

  // A link such as /#pentecost opens that event.
  useEffect(() => {
    const openLinked = () => {
      const event = index.eventById.get(window.location.hash.slice(1));
      if (event) select(event);
    };
    openLinked();
    window.addEventListener("hashchange", openLinked);
    return () => window.removeEventListener("hashchange", openLinked);
  }, [index, select]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const changeFilters = (next: Filters) => {
    setFilters(next);
    if (next.era === filters.era) return;
    const range = index.eraRanges.get(next.era);
    glide(() => (range ? frameRange(range) : index.limits));
  };

  const place = events.findIndex(({ id }) => id === selectedId);
  const step = (by: number) => {
    const next = place < 0 ? undefined : events[place + by];
    return next && (() => select(next));
  };

  return (
    <>
      <header className={styles.header} data-panel-open={Boolean(selected ?? placeGroup)}>
        <h1>History of the World</h1>
        <FilterBar filters={filters} traditions={data.traditions} eras={data.eras} regions={data.regions} onChange={changeFilters} />
        <div className={styles.modes} role="group" aria-label="View">
          {MODES.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => setMode(id)}>{name}</button>
          ))}
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.content}>
          <p className={styles.status} role="status">
            {data.traditions.map(({ name }) => name).join(", ")}
            {": "}
            {isFiltering(filters) ? `${events.length} of ${data.events.length} events` : `${events.length} events`}
            {!events.length && ". Nothing matches. Try fewer words or clear the filters."}
          </p>
          {mode === "map" && (
            <>
              <EventMap groups={groups} places={index.places} framePlaces={framePlaces} selectedEvent={selected} selectedPlaceId={placeId} onSelectPlace={selectPlace} />
              <p className={styles.years}>
                {mappedCount} events, {yearAt(view.start)} to {yearAt(Math.min(view.end, index.lastYear))}
              </p>
              <TimelineControls lanes={index.lanes} limits={index.limits} view={view} jump={jump} glide={glide} labels={MAP_LABELS} />
              <p className={styles.key}>Drag along the strip to move through time. Circles show how many events happened at each place.</p>
            </>
          )}
          {mode === "timeline" && (
            <>
              <TimelineStage
                lanes={index.lanes}
                limits={index.limits}
                view={view}
                jump={jump}
                glide={glide}
                traditionNames={index.traditionNames}
                visible={visible}
                ranks={index.ranks}
                selectedId={selectedId}
                onSelect={select}
                onSelectEra={(era) => changeFilters({ ...filters, era })}
              />
              <ul className={styles.key}>
                <li><i data-precision="exact" />Dated</li>
                <li><i data-precision="traditional" />Traditional date</li>
                <li><i data-precision="undated" />No agreed date</li>
                <li>Events with the same date are spread out in story order.</li>
              </ul>
            </>
          )}
          {mode === "list" && (
            <EventList events={events} eras={data.eras} traditions={data.traditions} selectedId={selectedId} onSelect={select} />
          )}
        </div>
        {selected && (
          <EventPanel
            event={selected}
            names={{
              era: index.eraNames.get(selected.era) ?? selected.era,
              region: index.regionNames.get(selected.region) ?? selected.region,
              traditions: selected.traditions.map((id) => index.traditionNames.get(id) ?? id),
              works: index.workNames,
              places: index.placeNames,
            }}
            onPrevious={step(-1)}
            onNext={step(1)}
            onClose={close}
            onShowMap={mode !== "map" && selected.locations?.length ? () => setMode("map") : undefined}
          />
        )}
        {!selected && placeGroup && <PlacePanel group={placeGroup} onSelect={select} onClose={close} />}
      </main>
    </>
  );
}
