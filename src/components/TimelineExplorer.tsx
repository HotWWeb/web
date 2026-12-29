"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import { filterEvents, isNarrowing, isTold, NO_FILTERS, type Filters } from "@/timeline/filter";
import { coveringRange, journeyRange, BASES, keepFollowed, toggleFollowed } from "@/timeline/journeys";
import { carryView, toggleOpen, wholeView } from "@/timeline/layout";
import { groupByPlace } from "@/timeline/map";
import { formatYear, positionToYear, SQUEEZES } from "@/timeline/dates";
import { buildTellings, tellOnce } from "@/timeline/readings";
import { buildLane, shareOpenings, type Openings, type Range } from "@/timeline/placement";
import type { Journey, Named, TimelineData, TimelineEvent } from "@/timeline/types";
import { BasisLine } from "./BasisLine";
import { EventList } from "./EventList";
import { EventPanel } from "./EventPanel";
import { FilterBar } from "./FilterBar";
import { JourneyPanel } from "./JourneyPanel";
import { BASIS_NOTES } from "./notes";
import { usePageZoomed, useSteadyBars } from "./pageZoom";
import { PeoplePanel } from "./PeoplePanel";
import { buildTrack } from "./PeopleTracks";
import { PlacePanel } from "./PlacePanel";
import { ReligionFilter } from "./ReligionFilter";
import { readReligions, saveReligions } from "./savedReligions";
import { TabIcon } from "./TabIcon";
import { TimelineControls } from "./TimelineControls";
import { TimelineStage, frameRange } from "./TimelineStage";
import { useBackGesture } from "./useBackGesture";
import { useFollowedPeople } from "./useFollowedPeople";
import { usePhone } from "./usePhone";
import { useEdgeMargin, useTimelineView } from "./useTimelineView";
import styles from "./TimelineExplorer.module.css";

// Mapbox is large and needs a browser, so it loads only when the map is opened.
const EventMap = dynamic(() => import("./EventMap"), { ssr: false, loading: () => <p className={styles.status}>Loading the map</p> });

const MAP_LABELS = {
  less: "More years", lessHint: "Show more years", more: "Fewer years", moreHint: "Show fewer years", all: "All years",
};
/** A phone has no room for the words beside the strip. */
const PHONE_MAP_LABELS = { ...MAP_LABELS, less: "−", more: "+" };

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
  const tellings = buildTellings(data);
  const eventsOf = (id: string) => [...tellings.byTradition.get(id)!.events.values()].filter(({ traditions }) => traditions.includes(id));
  const place = (openings?: Openings) => {
    const lanes = data.traditions
      .map(({ id, beginning }) => buildLane(id, eventsOf(id), data.eras, openings, beginning))
      .filter((lane) => lane !== null);
    // By telling, since traditions can place a shared event differently.
    const extents = new Map<TimelineEvent, Range>();
    for (const lane of lanes) {
      for (const { event, position } of lane.points) extents.set(event, { start: position, end: position });
      for (const { event, start, end } of lane.spans) extents.set(event, { start, end });
    }
    const eraRanges = new Map<string, Range>(lanes.flatMap((lane) => lane.eras.map(({ era, start, end }) => [era.id, { start, end }])));
    return { lanes, extents, eraRanges };
  };
  // Traditions shown together line up their undated openings. One shown alone keeps them beside its own first date.
  const together = place(shareOpenings(data.traditions.map(({ id }) => eventsOf(id))));
  const { lanes } = together;
  return {
    together,
    alone: place(),
    places: new Map(data.places.map((place) => [place.id, place])),
    placeNames: nameById(data.places),
    firstDated: Math.min(...lanes.map((lane) => lane.firstDated)),
    // A range ends where the following year begins.
    lastYear: Math.max(...lanes.map(({ range }) => range.end)) - 1,
    range: {
      start: Math.min(...lanes.map(({ range }) => range.start)),
      end: Math.max(...lanes.map(({ range }) => range.end), ...data.journeys.map((journey) => journeyRange(journey).end)),
    },
    tellings,
    people: data.traditions.flatMap(({ id }) =>
      [...tellings.byTradition.get(id)!.people.values()].filter((person) => tellings.tellerOf(person) === id).sort((a, b) => a.sequence - b.sequence),
    ),
    ranks: new Map(data.highlights.map((id, i) => [id, i])),
    traditionNames: nameById(data.traditions),
    eraNames: nameById(data.eras),
    regionNames: nameById(data.regions),
    workNames: nameById(data.works),
  };
}

export function TimelineExplorer({ data }: { data: TimelineData }) {
  const index = useMemo(() => indexData(data), [data]);
  const [filters, setFilters] = useState<Filters>(() => ({ ...NO_FILTERS, traditions: data.traditions.filter(({ shownFirst }) => shownFirst).map(({ id }) => id) }));
  const { byTradition, tellerOf, linkTo, find } = index.tellings;
  // Kept as told by the tradition they were opened from.
  const [selected, setSelected] = useState<TimelineEvent | null>(null);
  const [journey, setJourney] = useState<Journey | null>(null);
  const selectedId = selected?.id ?? null;
  const journeyId = journey?.id ?? null;
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("timeline");
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const chosen = filters.traditions;
  /** The traditions shown in full. A single one has nothing to share the timeline with, so it is always open. */
  const openIds = chosen.length === 1 ? chosen : openedIds.filter((id) => isTold([id], chosen));
  const placedFor = (chosen: string[]) => (chosen.length === 1 ? index.alone : index.together);
  const { lanes: allLanes, extents } = placedFor(chosen);
  const lanes = useMemo(() => allLanes.filter(({ tradition }) => isTold([tradition], chosen)), [allLanes, chosen]);
  const single = lanes.length === 1;
  /** The years of a tradition shown alone, or of the whole timeline, so that every one shown starts from the same point. Journeys can be earlier or later. */
  const limitsOf = (chosen: string[], journeys: Range[]) => {
    const lane = chosen.length === 1 && index.alone.lanes.find(({ tradition }) => tradition === chosen[0]);
    return coveringRange([lane ? lane.range : index.range, ...journeys])!;
  };
  const margin = useEdgeMargin();
  const phone = usePhone();
  const zoomed = usePageZoomed();
  useSteadyBars(phone);
  const shownJourneys = useMemo(() => data.journeys.filter(({ traditions }) => isTold(traditions, chosen)), [data, chosen]);
  const { followed, setFollowed, bases, toggleBasis, journeys, journeysOf, include } = useFollowedPeople(shownJourneys, index.tellings);
  const following = followed.length > 0;
  const { start: firstYear, end: finalYear } = limitsOf(chosen, journeys);
  const limits = useMemo(() => ({ start: firstYear, end: finalYear }), [firstYear, finalYear]);
  const home = wholeView(limits, margin);
  const { view, jump, glide } = useTimelineView(limits, margin);

  /** Every telling that passes the filters. */
  // Sequence is only comparable within a tradition, so the lanes follow one another.
  const matches = useMemo(() => filterEvents(lanes.flatMap((lane) => lane.events), filters), [lanes, filters]);
  const visible = useMemo(() => new Set(matches), [matches]);
  const events = useMemo(() => tellOnce(matches, openedIds, tellerOf), [matches, openedIds, tellerOf]);
  /** How many more events pass the filters in the traditions that are not shown. */
  const hidden = useMemo(() => {
    if (!isNarrowing(filters)) return 0;
    const shown = new Set(matches.map(({ id }) => id));
    return new Set(filterEvents(allLanes.flatMap((lane) => lane.events), filters).map(({ id }) => id).filter((id) => !shown.has(id))).size;
  }, [allLanes, filters, matches]);
  const tracks = useMemo(
    () => followed.flatMap(({ id, slot, teller }) => {
      const person = byTradition.get(teller)?.people.get(id);
      return person ? [buildTrack(person, slot, journeys)] : [];
    }),
    [followed, journeys, byTradition],
  );

  // Framed by the filters alone, so the map holds still while the years change.
  const framePlaces = useMemo(() => {
    if (!following) return groupByPlace(matches, index.places).map(({ place }) => place);
    const shown = journey ? [journey] : journeys.map((item) => item.journey);
    return shown.flatMap(({ stops }) => stops.flatMap((stop) => index.places.get(stop.place) ?? []));
  }, [matches, following, journey, journeys, index]);
  const groups = useMemo(() => {
    // Event circles would hide the journeys, so the map shows one or the other.
    if (mode !== "map" || following) return [];
    const inYears = events.filter((event) => {
      const extent = extents.get(event);
      return extent && extent.end >= view.start && extent.start <= view.end;
    });
    return groupByPlace(inYears, index.places);
  }, [mode, following, events, extents, index, view]);
  const mapJourneys = useMemo(
    () => journeys.filter((item) => item.journey.id === journeyId || (item.end > view.start && item.start < view.end)),
    [journeys, journeyId, view],
  );
  const mappedCount = new Set(groups.flatMap((group) => group.events.map(({ id }) => id))).size;
  const placeGroup = mode === "map" ? groups.find(({ place }) => place.id === placeId) : undefined;
  const yearAt = (position: number) => (position < index.firstDated ? "undated beginnings" : formatYear(positionToYear(position)));

  const toggleTradition = (id: string, alongside: boolean) => setOpenedIds(toggleOpen(openIds, id, alongside));

  /** Moves the timeline only as far as it takes to bring an event into view, after moving to all the years within the limits if asked. */
  const reveal = (extent: Range | undefined, within: Range, all = false) => {
    if (!extent) return;
    glide((view) => {
      const from = all ? carryView(view, home, wholeView(within, margin)) : view;
      const size = from.end - from.start;
      const inView = extent.end > from.start + size * EDGE && extent.start < from.end - size * EDGE;
      if (inView) return from;
      const middle = (extent.start + extent.end) / 2;
      return { start: middle - size / 2, end: middle + size / 2 };
    }, within);
  };

  const withTradition = (chosen: string[], tradition: string) => (isTold([tradition], chosen) ? chosen : [...chosen, tradition]);
  /** Adds a tradition to those chosen, so that what it tells can be shown. */
  const allow = (tradition: string) =>
    setFilters((current) => ({ ...current, traditions: withTradition(current.traditions, tradition) }));

  /** Opens an event, and the tradition telling it if that is closed. `among` is the traditions chosen. */
  const select = (event: TimelineEvent, among = chosen) => {
    allow(tellerOf(event));
    setSelected(event);
    window.history.replaceState(null, "", `#${linkTo(event)}`);
    const teller = tellerOf(event);
    const next = withTradition(among, teller);
    const within = limitsOf(next, journeys);
    const extent = placedFor(next).extents.get(event);
    if (openIds.includes(teller)) return reveal(extent, within);
    setOpenedIds([teller]);
    // The map shows the events of the years in view, so there the years stay as they are.
    reveal(extent, within, mode !== "map");
  };

  const selectJourney = (next: Journey, among = chosen) => {
    allow(tellerOf(next));
    include(next);
    setSelected(null);
    setJourney(next);
    window.history.replaceState(null, "", `#${linkTo(next)}`);
    reveal(journeyRange(next), limitsOf(withTradition(among, tellerOf(next)), [...journeys, journeyRange(next)]));
  };

  // Closes what is in front and goes back to what it was opened from: event, journey, people, place.
  const close = useCallback(() => {
    if (selected) setSelected(null);
    else if (journey) setJourney(null);
    else if (peopleOpen) setPeopleOpen(false);
    else setPlaceId(null);
    const behind = selected && journey ? `#${linkTo(journey)}` : "";
    window.history.replaceState(null, "", window.location.pathname + window.location.search + behind);
  }, [selected, journey, peopleOpen, linkTo]);

  const selectPlace = useCallback((id: string) => {
    setSelected(null);
    setPeopleOpen(false);
    setPlaceId(id);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, []);

  const togglePeople = () => {
    setPeopleOpen(!(peopleOpen && !selected && !journey));
    setSelected(null);
    setJourney(null);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  };

  /** Follows or stops following someone, and shows the years of everyone left. */
  const togglePerson = (id: string, teller: string) => {
    const next = toggleFollowed(followed, id, teller);
    setFollowed(next);
    const ranges = journeysOf(next);
    const range = coveringRange(ranges);
    const within = limitsOf(chosen, ranges);
    glide(() => (range ? frameRange(range) : wholeView(within, margin)), within);
  };

  const restore = useEffectEvent(() => {
    const traditions = readReligions(data.traditions.map(({ id }) => id));
    if (!traditions) return undefined;
    setFilters((current) => ({ ...current, traditions }));
    return traditions;
  });
  // A link such as /#pentecost or /#paul-to-rome opens that event or journey.
  const openLinked = useEffectEvent((among = chosen) => {
    const { event, journey: linkedJourney } = find(window.location.hash.slice(1));
    if (event) select(event, among);
    else if (linkedJourney) {
      selectJourney(linkedJourney, among);
      const ranges = data.journeys.filter(({ people }) => people.includes(linkedJourney.people[0])).map(journeyRange);
      const range = coveringRange(ranges);
      if (range) glide(() => frameRange(range), limitsOf(withTradition(among, tellerOf(linkedJourney)), ranges));
    }
  });
  useEffect(() => {
    const onHashChange = () => openLinked();
    const onOpen = () => {
      // First, because a link can add a religion to those shown.
      openLinked(restore());
    };
    onOpen();
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const panelOpen = Boolean(selected ?? journey ?? placeGroup) || peopleOpen;
  const filled = phone && mode === "timeline" && chosen.length !== 1 && openIds.length > 0;
  useBackGesture(phone && (panelOpen || filled), () => (panelOpen ? close() : setOpenedIds([])));

  useEffect(() => {
    // It handles Escape too.
    if (phone && "CloseWatcher" in window) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && !document.querySelector(":popover-open") && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, phone]);

  const changeFilters = (changed: Filters) => {
    const { traditions } = changed;
    const tradition = data.eras.find(({ id }) => id === changed.era)?.tradition;
    const next = tradition && !isTold([tradition], traditions) ? { ...changed, era: "" } : changed;
    setFilters(next);
    const within = limitsOf(traditions, journeys);
    if (traditions !== chosen) {
      saveReligions(traditions);
      setFollowed(keepFollowed(followed, traditions, (id) => data.people.find((person) => person.id === id)?.traditions ?? []));
      if (journey && !isTold(journey.traditions, traditions)) setJourney(null);
      if (next.era === filters.era) return glide((from) => carryView(from, home, wholeView(within, margin)), within);
    }
    if (next.era === filters.era) return;
    const range = placedFor(traditions).eraRanges.get(next.era);
    if (next.era && tradition && !openIds.includes(tradition)) setOpenedIds([tradition]);
    glide(() => (range ? frameRange(range) : wholeView(within, margin)), within);
  };

  const place = selected ? matches.indexOf(selected) : -1;
  const step = (by: number) => {
    const next = place < 0 ? undefined : matches[place + by];
    return next && (() => select(next));
  };

  const journeyPlace = journeys.findIndex((item) => item.journey.id === journeyId);
  const stepJourney = (by: number) => {
    const next = journeyPlace < 0 ? undefined : journeys[journeyPlace + by];
    return next && (() => selectJourney(next.journey));
  };
  const showMap = mode === "map" ? undefined : () => setMode("map");
  const journeyKey = BASES.map((basis) => <li key={basis}><BasisLine basis={basis} />{BASIS_NOTES[basis].name}</li>);
  const narrowing = isNarrowing(filters);
  const peopleLabel = following ? `People (${followed.length})` : "People";
  const status = (
    <>
      {chosen.length ? `${chosen.length} of ${data.traditions.length}` : `All ${data.traditions.length}`} shown, with {events.length} {events.length === 1 ? "event" : "events"}
      {hidden > 0 && `. ${hidden} more ${hidden === 1 ? "matches" : "match"} in religions not shown`}
      {!events.length && !hidden && ". Nothing matches. Try fewer words or clear the filters."}
    </>
  );
  const openMode = (id: Mode) => {
    // Pressed again, the timeline goes back to all the traditions.
    if (filled && id === mode) setOpenedIds([]);
    setMode(id);
  };

  return (
    <>
      <header className={styles.header} data-bar data-panel-open={panelOpen} data-zoomed={zoomed}>
        <h1>History of the World</h1>
        <button type="button" className={styles.keyButton} popoverTarget="key">Key</button>
        <div id="filters" popover="auto" className={styles.filterSheet}>
          <FilterBar filters={filters} traditions={data.traditions} eras={data.eras} regions={data.regions} onChange={changeFilters}>
            <button type="button" className={styles.people} aria-expanded={peopleOpen} onClick={togglePeople}>{peopleLabel}</button>
          </FilterBar>
          <p className={styles.found}>{status}</p>
        </div>
        <div className={styles.modes} role="group" aria-label="View">
          {MODES.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={mode === id} onClick={() => openMode(id)}><TabIcon shape={id} />{name}</button>
          ))}
          <button type="button" className={styles.tab} onClick={togglePeople}><TabIcon shape="people" />{peopleLabel}</button>
          <button type="button" className={styles.tab} data-on={narrowing} popoverTarget="filters"><TabIcon shape="search" />Search</button>
        </div>
      </header>

      <main className={styles.main} data-zoomed={zoomed}>
        <div className={styles.content}>
          <div className={styles.above}>
            <ReligionFilter traditions={data.traditions} chosen={chosen} onChange={(traditions) => changeFilters({ ...filters, traditions })} />
            <p className={styles.status} role="status" data-narrowing={narrowing}>{status}</p>
          </div>
          {mode === "map" && (
            <>
              <EventMap groups={groups} chosen={chosen} places={index.places} framePlaces={framePlaces} selectedEvent={selected ?? undefined} selectedPlaceId={placeId} onSelectPlace={selectPlace}
                journeys={mapJourneys}
                selectedJourneyId={journeyId}
                onSelectJourney={(id) => {
                  const next = journeys.find((item) => item.journey.id === id)?.journey;
                  if (next) selectJourney(next);
                }}
              />
              <p className={styles.years}>
                {following ? `${mapJourneys.length} ${mapJourneys.length === 1 ? "journey" : "journeys"}` : `${mappedCount} events`}, {yearAt(view.start)} to {yearAt(Math.min(view.end, index.lastYear))}
              </p>
              <TimelineControls lanes={lanes} limits={home} view={view} jump={jump} glide={glide} labels={phone ? PHONE_MAP_LABELS : MAP_LABELS} />
            </>
          )}
          {mode === "timeline" && (
            <>
              <TimelineStage
                lanes={lanes}
                limits={home}
                view={view}
                jump={jump}
                glide={glide}
                traditionNames={index.traditionNames}
                openTraditions={openIds}
                links={data.links}
                onToggleTradition={single ? undefined : toggleTradition}
                visible={visible}
                filtering={narrowing}
                ranks={index.ranks}
                selectedId={selectedId}
                onSelect={select}
                onSelectEra={(era) => changeFilters({ ...filters, era })}
                tracks={tracks}
                selectedJourneyId={journeyId}
                onSelectJourney={selectJourney}
              />
            </>
          )}
          {mode === "list" && (
            <EventList lanes={lanes} traditionNames={index.traditionNames} visible={visible} selectedId={selectedId} onSelect={select} />
          )}
          <div id="key" popover="auto" className={styles.keySheet}>
            {mode === "map" && (following ? (
              <ul className={styles.key}>{journeyKey}<li>Faint lines start from an assumed place.</li></ul>
            ) : (
              <p className={styles.key}>Drag along the strip to move through time. Circles show how many events happened at each place.</p>
            ))}
            {mode === "timeline" && following && (
              <ul className={styles.key}>{journeyKey}<li>Bars cover the likely years, not how long a journey took.</li></ul>
            )}
            {mode === "timeline" && (
              <ul className={styles.key}>
                <li><i data-precision="dawn" />Dawn of time</li>
                <li><i data-precision="exact" />Dated</li>
                <li><i data-precision="traditional" />Traditional date</li>
                <li><i data-precision="undated" />No agreed date</li>
                <li>Faint line: no dated events yet</li>
                <li>Same dates spread in story order</li>
                <li>Squeezed before {SQUEEZES.map(({ before }) => formatYear(before)).join(", and more before ")}</li>
                {openIds.length < lanes.length && <li>Point at or tap a mark for its name</li>}
              </ul>
            )}
            <ul className={styles.gestures}>
              {mode === "timeline" && <li>Drag to move through time, and pinch to zoom.</li>}
              {mode === "timeline" && <li>Tap a religion to fill the screen with it.</li>}
              <li>Drag the details up for more, or down to close them. Swipe them sideways for the next event.</li>
            </ul>
            <nav className={styles.legal}><Link href="/about#credits">Credits</Link><Link href="/about#terms">Terms</Link><Link href="/about#privacy">Privacy</Link></nav>
          </div>
        </div>
        {selected && (
          <EventPanel
            key={mode}
            event={selected}
            teller={tellerOf(selected)}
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
            onShowMap={selected.locations?.length ? showMap : undefined}
          />
        )}
        {!selected && journey && (
          <JourneyPanel
            key={mode}
            journey={journey}
            slot={journeys[journeyPlace]?.slot ?? 0}
            names={{ places: index.placeNames, works: index.workNames }}
            telling={byTradition.get(tellerOf(journey))!}
            conflicts={(journey.conflictsWith ?? []).flatMap((id) => byTradition.get(tellerOf(journey))!.journeys.get(id) ?? [])}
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
            people={index.people}
            personOf={({ id, teller }) => byTradition.get(teller)?.people.get(id)}
            groups={data.peopleGroups.filter(({ tradition }) => isTold([tradition], chosen))}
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
