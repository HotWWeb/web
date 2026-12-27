"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { filterEvents, isFiltering, NO_FILTERS, type Filters } from "@/timeline/filter";
import { coveringRange, followedJourneys, journeyRange, BASES, toggleFollowed } from "@/timeline/journeys";
import { carryView, toggleOpen } from "@/timeline/layout";
import { groupByPlace } from "@/timeline/map";
import { formatYear, positionToYear } from "@/timeline/dates";
import { buildLane, type Range } from "@/timeline/placement";
import type { Journey, Named, TimelineData, TimelineEvent } from "@/timeline/types";
import { BasisLine } from "./BasisLine";
import { EventList } from "./EventList";
import { EventPanel } from "./EventPanel";
import { FilterBar } from "./FilterBar";
import { JourneyPanel } from "./JourneyPanel";
import { BASIS_NOTES } from "./notes";
import { PeoplePanel } from "./PeoplePanel";
import { buildTrack } from "./PeopleTracks";
import { PlacePanel } from "./PlacePanel";
import { TimelineControls } from "./TimelineControls";
import { TimelineStage, frameRange } from "./TimelineStage";
import { useFollowedPeople } from "./useFollowedPeople";
import { useTimelineView } from "./useTimelineView";
import styles from "./TimelineExplorer.module.css";

// Mapbox is large and needs a browser, so it loads only when the map is opened.
const EventMap = dynamic(() => import("./EventMap"), { ssr: false, loading: () => <p className={styles.status}>Loading the map</p> });

const MAP_LABELS = {
  less: "More years", lessHint: "Show more years", more: "Fewer years", moreHint: "Show fewer years", all: "All years",
};

/** An event nearer the edge than this share of the view is brought in. Less than the room frameRange leaves. */
const EDGE = 0.05;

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
  const erasOf = new Map<string, string[]>();
  for (const { event, era } of lanes.flatMap((lane) => lane.events)) erasOf.set(event.id, [...(erasOf.get(event.id) ?? []), era]);
  for (const journey of data.journeys) extents.set(journey.id, journeyRange(journey));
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
      end: Math.max(...lanes.map(({ range }) => range.end), ...data.journeys.map((journey) => journeyRange(journey).end)),
    }),
    eraRanges: new Map<string, Range>(lanes.flatMap((lane) => lane.eras.map(({ era, start, end }) => [era.id, { start, end }]))),
    // Sequence is only comparable within a tradition, so the lanes follow one another.
    storyOrder: [...new Set(lanes.flatMap((lane) => lane.events.map(({ event }) => event)))],
    erasOf,
    eventById: new Map(data.events.map((event) => [event.id, event])),
    journeyById: new Map(data.journeys.map((journey) => [journey.id, journey])),
    personById: new Map(data.people.map((person) => [person.id, person])),
    personNames: nameById(data.people),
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
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("timeline");
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  // A single tradition has nothing to share the timeline with, so it is always open.
  const single = index.lanes.length === 1;
  const openIds = single ? [index.lanes[0].tradition] : openedIds;
  /** The years of everything open, or of the whole timeline. */
  const yearsOf = (ids: string[]) => {
    const range = coveringRange(index.lanes.filter(({ tradition }) => ids.includes(tradition)).map((lane) => lane.range));
    return range && !single ? frameRange(range) : index.limits;
  };
  const home = yearsOf(openIds);
  const { followed, setFollowed, bases, toggleBasis, journeys, include } = useFollowedPeople(data.journeys);
  const following = followed.length > 0;
  const { view, jump, glide } = useTimelineView(index.limits);

  const events = useMemo(() => filterEvents(index.storyOrder, filters, index.erasOf), [index, filters]);
  const visible = useMemo(() => new Set(events.map(({ id }) => id)), [events]);
  const selected = selectedId ? index.eventById.get(selectedId) : undefined;
  const journey = journeyId ? index.journeyById.get(journeyId) : undefined;
  const tracks = useMemo(
    () => followed.flatMap(({ id, slot }) => {
      const person = index.personById.get(id);
      return person ? [buildTrack(person, slot, journeys)] : [];
    }),
    [followed, journeys, index],
  );

  // Framed by the filters alone, so the map holds still while the years change.
  const framePlaces = useMemo(() => {
    if (!following) return groupByPlace(events, index.places).map(({ place }) => place);
    const shown = journey ? [journey] : journeys.map((item) => item.journey);
    return shown.flatMap(({ stops }) => stops.flatMap((stop) => index.places.get(stop.place) ?? []));
  }, [events, following, journey, journeys, index]);
  const groups = useMemo(() => {
    // Event circles would hide the journeys, so the map shows one or the other.
    if (mode !== "map" || following) return [];
    const inYears = events.filter(({ id }) => {
      const extent = index.extents.get(id);
      return extent && extent.end >= view.start && extent.start <= view.end;
    });
    return groupByPlace(inYears, index.places);
  }, [mode, following, events, index, view]);
  const mapJourneys = useMemo(
    () => journeys.filter((item) => item.journey.id === journeyId || (item.end > view.start && item.start < view.end)),
    [journeys, journeyId, view],
  );
  const mappedCount = new Set(groups.flatMap((group) => group.events.map(({ id }) => id))).size;
  const placeGroup = mode === "map" ? groups.find(({ place }) => place.id === placeId) : undefined;
  const yearAt = (position: number) => (position < index.firstDated ? "undated beginnings" : formatYear(positionToYear(position)));

  const toggleTradition = (id: string, alongside: boolean) => {
    const next = toggleOpen(openIds, id, alongside);
    setOpenedIds(next);
    glide((from) => carryView(from, home, yearsOf(next)));
  };

  /** Moves the timeline only as far as it takes to bring an event into view, after moving to `years` if given. */
  const reveal = (id: string, years?: Range) => {
    const extent = index.extents.get(id);
    if (!extent) return;
    glide((view) => {
      const from = years ? carryView(view, home, years) : view;
      const size = from.end - from.start;
      const inView = extent.end > from.start + size * EDGE && extent.start < from.end - size * EDGE;
      if (inView) return from;
      const middle = (extent.start + extent.end) / 2;
      return { start: middle - size / 2, end: middle + size / 2 };
    });
  };

  /** Opens an event, and its tradition if every tradition it belongs to is closed. */
  const select = (event: TimelineEvent) => {
    setSelectedId(event.id);
    window.history.replaceState(null, "", `#${event.id}`);
    if (event.traditions.some((id) => openIds.includes(id))) return reveal(event.id);
    const next = event.traditions.slice(0, 1);
    setOpenedIds(next);
    // The map shows the events of the years in view, so there the years stay as they are.
    reveal(event.id, mode === "map" ? undefined : yearsOf(next));
  };

  const selectJourney = (next: Journey) => {
    include(next);
    setSelectedId(null);
    setJourneyId(next.id);
    window.history.replaceState(null, "", `#${next.id}`);
    reveal(next.id);
  };

  // Closes what is in front and goes back to what it was opened from: event, journey, people, place.
  const close = useCallback(() => {
    if (selectedId) setSelectedId(null);
    else if (journeyId) setJourneyId(null);
    else if (peopleOpen) setPeopleOpen(false);
    else setPlaceId(null);
    const behind = selectedId && journeyId ? `#${journeyId}` : "";
    window.history.replaceState(null, "", window.location.pathname + window.location.search + behind);
  }, [selectedId, journeyId, peopleOpen]);

  const selectPlace = useCallback((id: string) => {
    setSelectedId(null);
    setPeopleOpen(false);
    setPlaceId(id);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);

  const togglePeople = () => {
    setPeopleOpen(!(peopleOpen && !selected && !journey));
    setSelectedId(null);
    setJourneyId(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  /** Follows or stops following someone, and shows the years of everyone left. */
  const togglePerson = (id: string) => {
    const next = toggleFollowed(followed, id);
    setFollowed(next);
    const range = coveringRange(followedJourneys(data.journeys, next, bases));
    glide(() => (range ? frameRange(range) : home));
  };

  // A link such as /#pentecost or /#paul-to-rome opens that event or journey.
  const openLinked = useEffectEvent(() => {
    const id = window.location.hash.slice(1);
    const event = index.eventById.get(id);
    const linkedJourney = index.journeyById.get(id);
    if (event) select(event);
    else if (linkedJourney) {
      selectJourney(linkedJourney);
      const range = coveringRange(data.journeys.filter(({ people }) => people.includes(linkedJourney.people[0])).map(journeyRange));
      if (range) glide(() => frameRange(range));
    }
  });
  useEffect(() => {
    const onHashChange = () => openLinked();
    onHashChange();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  const changeFilters = (next: Filters) => {
    setFilters(next);
    if (next.era === filters.era) return;
    const range = index.eraRanges.get(next.era);
    const tradition = data.eras.find(({ id }) => id === next.era)?.tradition;
    if (tradition && !openIds.includes(tradition)) setOpenedIds([tradition]);
    glide(() => (range ? frameRange(range) : home));
  };

  const place = events.findIndex(({ id }) => id === selectedId);
  const step = (by: number) => {
    const next = place < 0 ? undefined : events[place + by];
    return next && (() => select(next));
  };

  const journeyPlace = journeys.findIndex((item) => item.journey.id === journeyId);
  const stepJourney = (by: number) => {
    const next = journeyPlace < 0 ? undefined : journeys[journeyPlace + by];
    return next && (() => selectJourney(next.journey));
  };
  const showMap = mode === "map" ? undefined : () => setMode("map");
  const journeyKey = BASES.map((basis) => <li key={basis}><BasisLine basis={basis} />{BASIS_NOTES[basis].name}</li>);

  return (
    <>
      <header className={styles.header} data-panel-open={Boolean(selected ?? journey ?? placeGroup) || peopleOpen}>
        <h1>History of the World</h1>
        <FilterBar filters={filters} traditions={data.traditions} eras={data.eras} regions={data.regions} onChange={changeFilters}>
          <button type="button" aria-expanded={peopleOpen} onClick={togglePeople}>{following ? `People (${followed.length})` : "People"}</button>
        </FilterBar>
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
              <EventMap groups={groups} places={index.places} framePlaces={framePlaces} selectedEvent={selected} selectedPlaceId={placeId} onSelectPlace={selectPlace}
                journeys={mapJourneys}
                selectedJourneyId={journeyId}
                onSelectJourney={(id) => {
                  const next = index.journeyById.get(id);
                  if (next) selectJourney(next);
                }}
              />
              <p className={styles.years}>
                {following ? `${mapJourneys.length} journeys` : `${mappedCount} events`}, {yearAt(view.start)} to {yearAt(Math.min(view.end, index.lastYear))}
              </p>
              <TimelineControls lanes={index.lanes} limits={index.limits} view={view} jump={jump} glide={glide} labels={MAP_LABELS} />
              {following ? (
                <ul className={styles.key}>{journeyKey}<li>Faint lines start from an assumed place.</li></ul>
              ) : (
                <p className={styles.key}>Drag along the strip to move through time. Circles show how many events happened at each place.</p>
              )}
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
                openTraditions={openIds}
                onToggleTradition={single ? undefined : toggleTradition}
                visible={visible}
                filtering={isFiltering(filters)}
                ranks={index.ranks}
                selectedId={selectedId}
                onSelect={select}
                onSelectEra={(era) => changeFilters({ ...filters, era })}
                tracks={tracks}
                selectedJourneyId={journeyId}
                onSelectJourney={selectJourney}
              />
              {following && (
                <ul className={styles.key}>{journeyKey}<li>Bars cover the likely years, not how long a journey took.</li></ul>
              )}
              <ul className={styles.key} data-following={following}>
                <li><i data-precision="exact" />Dated</li>
                <li><i data-precision="traditional" />Traditional date</li>
                <li><i data-precision="undated" />No agreed date</li>
                <li>Events with the same date are spread out in story order.</li>
                {openIds.length < index.lanes.length && <li>Bands show key events. Open one to see everything.</li>}
              </ul>
            </>
          )}
          {mode === "list" && (
            <EventList lanes={index.lanes} traditionNames={index.traditionNames} visible={visible} selectedId={selectedId} onSelect={select} />
          )}
        </div>
        {selected && (
          <EventPanel
            event={selected}
            names={{
              era: (index.erasOf.get(selected.id) ?? [selected.era]).map((id) => index.eraNames.get(id) ?? id).join(", "),
              region: index.regionNames.get(selected.region) ?? selected.region,
              traditions: selected.traditions.map((id) => index.traditionNames.get(id) ?? id),
              works: index.workNames,
              places: index.placeNames,
            }}
            onPrevious={step(-1)}
            onNext={step(1)}
            onClose={close}
            onShowMap={selected.locations?.length ? showMap : undefined}
          />
        )}
        {!selected && journey && (
          <JourneyPanel
            journey={journey}
            slot={journeys[journeyPlace]?.slot ?? 0}
            names={{ people: index.personNames, places: index.placeNames, works: index.workNames }}
            eventById={index.eventById}
            conflicts={(journey.conflictsWith ?? []).flatMap((id) => index.journeyById.get(id) ?? [])}
            onSelectEvent={select}
            onSelectJourney={selectJourney}
            onPrevious={stepJourney(-1)}
            onNext={stepJourney(1)}
            onClose={close}
            onShowMap={showMap}
          />
        )}
        {!selected && !journey && peopleOpen && (
          <PeoplePanel
            people={data.people}
            groups={data.peopleGroups}
            followed={followed}
            journeys={journeys}
            bases={bases}
            onToggle={togglePerson}
            onToggleBasis={toggleBasis}
            onSelect={selectJourney}
            onClose={close}
          />
        )}
        {!selected && !journey && !peopleOpen && placeGroup && <PlacePanel group={placeGroup} onSelect={select} onClose={close} />}
      </main>
    </>
  );
}
