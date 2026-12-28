import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDate, positionToYear, yearEndToPosition, yearToPosition } from "./dates.ts";
import { NO_FILTERS, filterEvents, isTold, toggleShown } from "./filter.ts";
import { BASES, followedJourneys, journeyLegs, keepFollowed, MAX_FOLLOWED, toggleFollowed, visitedPlaces, type Followed } from "./journeys.ts";
import { buildTicks, carryView, clampView, clusterPoints, fitSpans, placeLabels, stackSpans, toggleOpen, toPixel } from "./layout.ts";
import { loadTimeline } from "./load.ts";
import { boundsOf, eventPlaces, groupByPlace, mapLine } from "./map.ts";
import { mergeBands, stretchesOf } from "./merge.ts";
import { buildLane, shareOpenings } from "./placement.ts";
import { buildTellings, tellOnce } from "./readings.ts";
import type { EventDate, Journey, TimelineData, TimelineEvent } from "./types.ts";

const data = loadTimeline();
const tellings = buildTellings(data);
const eventsOf = (tradition: string) => [...tellings.byTradition.get(tradition)!.events.values()].filter(({ traditions }) => traditions.includes(tradition));

const event = (id: string, sequence: number, date: EventDate, extra: Partial<TimelineEvent> = {}): TimelineEvent => ({
  id, sequence, date, title: id, summary: id, kind: "point", era: "e", region: "r", traditions: ["t"],
  sources: [{ work: "w", ref: "1" }], ...extra,
});
const exact = (start: number, end = start): EventDate => ({ precision: "exact", start, end });
const undated: EventDate = { precision: "undated" };
const eras = [{ id: "e", name: "Era", tradition: "t" }];

test("1 BC is followed directly by AD 1", () => {
  assert.equal(yearToPosition(1) - yearToPosition(-1), 1);
  for (const year of [-75000, -10001, -10000, -9999, -9001, -5400, -3501, -3500, -3499, -2000, -1, 1, 30]) assert.equal(positionToYear(yearToPosition(year)), year);
});

test("dates read naturally", () => {
  assert.equal(formatDate({ precision: "approximate", start: -6, end: -4 }), "c. 6–4 BC");
  assert.equal(formatDate(exact(-5, 3)), "5 BC – AD 3");
  assert.equal(formatDate({ precision: "approximate", start: -10950, end: -9000 }), "c. 10,950–9000 BC");
  assert.equal(formatDate(undated), "Undated");
});

test("undated events sit between their neighbours, and openings come before all dates", () => {
  const lane = buildLane("t", [event("start", 1, undated), event("a", 2, exact(-100)), event("mid", 3, undated), event("b", 4, exact(50))], eras)!;
  assert.deepEqual(lane.points.map((point) => point.event.id), ["start", "a", "mid", "b"]);
  assert.ok(lane.points[0].position < yearToPosition(-100));
  assert.equal(lane.prologue?.end, yearToPosition(-100));
});

test("undated openings start together and keep step, whatever each tradition's first date", () => {
  const story = (id: string, first: number) => [event(`${id}1`, 1, undated, { traditions: [id] }), event(`${id}2`, 2, undated, { traditions: [id] }), event(`${id}3`, 3, exact(first), { traditions: [id] })];
  const all = [...story("t", -3000), ...story("u", -600)];
  const share = (events: TimelineEvent[], ids: string[]) => shareOpenings(ids.map((id) => events.filter(({ traditions }) => traditions.includes(id))));
  const openings = share(all, ["t", "u"]);
  const [t, u] = ["t", "u"].map((id) => buildLane(id, all, eras, openings, `${id}1`)!);
  assert.equal(t.dawn!.position, u.dawn!.position);
  assert.equal(buildLane("t", all, eras, openings)!.dawn, null, "only an event named as the beginning is one");
  assert.equal(t.points[1].position, u.points[1].position);
  assert.ok(u.points[1].position < yearToPosition(-3000));
  assert.equal(u.firstDated, yearToPosition(-600));

  const told = (id: string, sequence: number, ...traditions: string[]) => event(id, sequence, undated, { traditions });
  const { positions } = share([told("a", 1, "t"), told("b", 2, "t"), told("shared", 3, "t", "u"), told("c", 1, "u"), told("d", 4, "u"), event("later", 9, exact(-900), { traditions: ["t", "u"] })], ["t", "u"]);
  const at = (id: string) => positions.get(id)!;
  assert.equal(at("a"), at("c"));
  assert.ok(at("b") < at("shared") && at("shared") < at("d"), "a story both tell waits for the tradition that tells more before it");
});

test("closed neighbours share a line until they part, with nothing lost or drawn twice", () => {
  const both = { traditions: ["t", "u"] };
  const all = [event("a", 1, exact(-900), both), event("b", 2, exact(-800), { traditions: ["u"] }), event("c", 3, exact(-700), both), event("d", 4, exact(-600), both)];
  const lanes = ["t", "u", "v"].map((id) => buildLane(id, [...all, event("v", 5, exact(1), { traditions: ["v"] })], eras)!);
  const link = { tradition: "u", with: "t", until: "c", label: "", note: "", certainty: "accepted" as const, sources: [] };
  const merge = (open: string[], links = [link]) => mergeBands(lanes, links, open, new Set(all));
  const idsOf = (merged: ReturnType<typeof merge>) => merged.lanes.map(({ points }) => points.map((point) => point.event.id).join(""));

  const merged = merge([]);
  assert.deepEqual(idsOf(merged), ["abcd", "d", "v"]);
  assert.equal(merged.branches.get("u")!.end, lanes[1].points[2].position);
  assert.equal(merged.guests.get(all[1]), "u");
  assert.deepEqual(idsOf(merge(["v"])), ["abcd", "d", "v"]);
  assert.deepEqual(idsOf(merge(["u"])), ["acd", "abcd", "v"], "an open tradition has its whole line");
  const withDawn = lanes.map((lane) => ({ ...lane, dawn: lane.points[0] }));
  assert.deepEqual(idsOf(mergeBands(withDawn, [link], [], new Set(all))), ["abcd", "ad", "v"], "each band keeps its own beginning");
  assert.equal(merge([], [{ ...link, tradition: "t", with: "v", until: "a" }]).branches.size, 0, "lines never cross a band between them");
});

test("a joined band can have another joined to it, which hands on what they all tell", () => {
  const all = [event("a", 1, exact(-900), { traditions: ["t", "u", "w"] }), event("b", 2, exact(-800), { traditions: ["w"] }), event("c", 3, exact(-700), { traditions: ["t", "u"] }), event("d", 4, exact(-600), { traditions: ["u", "w"] }), event("e", 5, exact(-500), { traditions: ["w"] })];
  const lanes = ["t", "u", "w"].map((id) => buildLane(id, all, eras)!);
  const link = (tradition: string, other: string, until: string) => ({ tradition, with: other, until, label: "", note: "", certainty: "accepted" as const, sources: [] });
  const { branches, guests, lanes: drawn } = mergeBands(lanes, [link("u", "t", "c"), link("w", "u", "d")], [], new Set(all));
  assert.deepEqual(drawn.map(({ points }) => points.map((point) => point.event.id).join("")), ["abc", "d", "e"]);
  assert.equal(guests.get(all[1]), "w", "an event handed on twice keeps its teller");
  // The bands are 10 apart, from the last up.
  const heights = { t: 20, u: 10, w: 0 };
  const way = (shown: typeof branches, id: string) => stretchesOf(shown, id, (other) => heights[other as keyof typeof heights]).map(({ middle, strand }) => [middle, strand]);
  assert.deepEqual(way(branches, "w"), [[20, -2], [10, -1], [0, 0]]);
  const early = mergeBands(lanes, [link("u", "t", "c"), link("w", "u", "a")], [], new Set(all)).branches;
  assert.deepEqual(way(early, "w"), [[20, -2], [0, 0]], "it leaves the first line itself when it parts before its neighbour does");
  const both = mergeBands(lanes, [link("u", "t", "a"), { ...link("w", "u", "d"), mutual: true }], [], new Set(all)).branches;
  assert.deepEqual(way(both, "u"), [[20, -1], [5, 0.5], [10, 0]], "a line both part from is between them");
  assert.deepEqual(way(both, "w"), [[20, -2], [5, -0.5], [0, 0]]);
  const either = [link("w", "u", "d"), link("w", "t", "a"), link("u", "t", "c")];
  const hostOfW = (shown: typeof lanes) => mergeBands(shown, either, [], new Set(all)).branches.get("w")?.host;
  assert.equal(hostOfW(lanes), "u");
  assert.equal(hostOfW([lanes[0], lanes[2]]), "t", "it joins another when its first choice is not shown");
});

test("an event whose date contradicts the story order keeps its date", () => {
  const lane = buildLane("t", [event("late", 1, exact(50)), event("early", 2, exact(-100)), event("next", 3, exact(60))], eras)!;
  assert.deepEqual(lane.points.map((point) => positionToYear(point.position)), [-100, 50, 60]);
});

test("no tradition's beginning is ahead of another's", () => {
  const openings = shareOpenings(data.traditions.map(({ id }) => eventsOf(id)));
  const lanes = data.traditions.map(({ id, beginning }) => buildLane(id, eventsOf(id), data.eras, openings, beginning)!);
  assert.equal(new Set(lanes.flatMap(({ dawn }) => dawn?.position ?? [])).size, 1);
  for (const { tradition, points } of lanes) {
    const opening = points.filter(({ position }) => position < openings.end).map(({ event }) => event);
    assert.ok(opening.every(({ date }) => date.precision === "undated"), tradition);
    assert.ok(opening.every(({ sequence }, i) => i === 0 || sequence > opening[i - 1].sequence), `${tradition} keeps its story order`);
  }
});

for (const tradition of data.traditions) {
  test(`${tradition.name}: every event is placed once, inside its dates`, () => {
    const lane = buildLane(tradition.id, eventsOf(tradition.id), data.eras)!;
    const expected = data.events.filter((item) => item.traditions.includes(tradition.id));
    assert.equal(lane.points.length + lane.spans.length, expected.length);
    const own = new Set(lane.eras.map(({ era }) => era.id));
    assert.deepEqual(lane.events.filter(({ era }) => !own.has(era)).map(({ id }) => id), [], "every event is in one of its eras");
    for (const { event: { id, date }, position } of lane.points) {
      if (date.precision === "undated") continue;
      assert.ok(position >= yearToPosition(date.start) && position <= yearEndToPosition(date.end), id);
    }
    const positions = lane.points.map(({ position }) => position);
    assert.equal(new Set(positions).size, positions.length, "no two points share a position");
    lane.eras.forEach((era, i) => assert.ok(era.start < era.end && (i === 0 || era.start >= lane.eras[i - 1].end), era.era.id));
  });
}

test("a shared event, person or journey is told in each tradition's own words", () => {
  const shared = event("s", 5, undated, { era: "e", traditions: ["t", "u"], note: "Theirs", sources: [{ work: "w", ref: "1" }] });
  const journey = { id: "j", title: "Journey", people: ["p"], traditions: ["t", "u"], stops: [{ place: "x", sources: [{ work: "w", ref: "2" }] }, { place: "y", assumed: true }] };
  const sample = {
    ...data,
    traditions: [{ id: "t", name: "T" }, { id: "u", name: "U" }],
    eras: [...eras, { id: "e2", name: "Other", tradition: "u" }],
    peopleGroups: [{ id: "g", name: "G", tradition: "t" }, { id: "g2", name: "G2", tradition: "u" }],
    events: [shared, event("only", 6, exact(1)), event("p", 7, exact(2))],
    people: [{ id: "p", name: "Name", group: "g", summary: "", sequence: 1, traditions: ["t", "u"] }],
    journeys: [journey],
    readings: { u: { works: { w: "w2" }, events: [{ event: "s", era: "e2", title: "Retold", note: null }], people: [{ person: "p", group: "g2" }] } },
  } as unknown as TimelineData;
  const { byTradition, tellerOf, linkTo, find } = buildTellings(sample);
  const [t, u] = ["t", "u"].map((id) => byTradition.get(id)!);
  const [first, second] = [t.events.get("s")!, u.events.get("s")!];
  assert.deepEqual([first.title, first.era, first.note, first.sources[0].work], ["s", "e", "Theirs", "w"]);
  assert.deepEqual([second.title, second.era, second.note, second.sources[0].work], ["Retold", "e2", undefined, "w2"]);
  assert.equal(u.people.get("p")!.group, "g2");
  assert.equal(u.journeys.get("j")!.stops[0].sources![0].work, "w2");
  assert.equal(u.events.get("only"), t.events.get("only"), "what a tradition does not tell is as its own does");
  assert.equal(u.events.get("p")!.title, "p", "an event and a person can share an id");
  assert.deepEqual([first, second].map(linkTo), ["s", "u/s"]);
  assert.deepEqual([find("s").event, find("u/s").event, find("nothing").event], [first, second, undefined]);
  assert.deepEqual(tellOnce([first, second], ["u"], tellerOf), [second]);
  assert.deepEqual(tellOnce([first, second], [], tellerOf), [first]);
});

test("every highlight is an event", () => {
  const ids = new Set(data.events.map(({ id }) => id));
  assert.deepEqual(data.highlights.filter((id) => !ids.has(id)), []);
});

test("every tradition has key events to mark on its band", () => {
  const key = new Set(data.highlights);
  for (const { id, name } of data.traditions) assert.ok(data.events.some((item) => key.has(item.id) && item.traditions.includes(id)), name);
});

test("opening a tradition closes the others, unless it opens alongside", () => {
  assert.deepEqual(toggleOpen(["a"], "b", false), ["b"]);
  assert.deepEqual(toggleOpen(["a"], "b", true), ["a", "b"]);
  assert.deepEqual(toggleOpen(["a", "b"], "a", false), ["b"]);
});

test("opening and closing keeps a closer look, and otherwise shows all the years", () => {
  const all = { start: 0, end: 1000 };
  const one = { start: 0, end: 400 };
  assert.deepEqual(carryView(all, all, one), one);
  assert.deepEqual(carryView(one, one, all), all);
  assert.deepEqual(carryView({ start: 100, end: 200 }, all, one), { start: 100, end: 200 });
  assert.deepEqual(carryView({ start: 600, end: 700 }, all, one), one);
});

test("the most important spans get the rows of a band", () => {
  const spans = [{ start: 0, end: 10 }, { start: 5, end: 15 }, { start: 10, end: 20 }];
  const fitted = fitSpans(spans, ({ start }) => (start === 5 ? 0 : Infinity), 1);
  assert.deepEqual(fitted.map(({ span }) => span.start), [5]);
  assert.equal(fitSpans(spans, () => 0, 2).length, 3);
});

test("ticks never show a year 0", () => {
  for (const view of [{ start: -3, end: 4 }, { start: -900, end: 700 }]) {
    const labels = buildTicks({ view, width: 800 }, 80).map(({ label }) => label);
    assert.ok(labels.includes("AD 1"));
    assert.ok(!labels.some((label) => /\b0\b/.test(label)));
  }
});

test("every second tick stays the same one as the timeline is dragged", () => {
  const ticks = [-900, -780, 300].flatMap((start) => buildTicks({ view: { start, end: start + 1000 }, width: 800 }, 80));
  const odd = new Map(ticks.map(({ label, odd }) => [label, odd]));
  assert.ok(ticks.every((tick) => tick.odd === odd.get(tick.label)));
  assert.notEqual(odd.get("AD 1"), odd.get("AD 100"));
});

test("the earliest years are squeezed, in order and without crowding the ticks", () => {
  assert.ok(yearToPosition(-3500) - yearToPosition(-5400) < 200);
  assert.equal(yearEndToPosition(-3501), yearToPosition(-3500));
  const scale = { view: { start: yearToPosition(-75000), end: 2000 }, width: 1200 };
  const at = buildTicks(scale, 84).map(({ position }) => toPixel(scale, position));
  assert.ok(at.every((x, i) => i === 0 || x - at[i - 1] >= 80), at.join());
});

test("a view stays inside the limits", () => {
  assert.deepEqual(clampView({ start: -50, end: 50 }, { start: 0, end: 1000 }), { start: 0, end: 100 });
  assert.deepEqual(clampView({ start: -50, end: 5000 }, { start: 0, end: 1000 }), { start: 0, end: 1000 });
  const close = (actual: { start: number; end: number }, start: number, end: number) => assert.ok(Math.abs(actual.start - start) + Math.abs(actual.end - end) < 1e-6, JSON.stringify(actual));
  close(clampView({ start: -50, end: 50 }, { start: 0, end: 1000 }, 0.1), -10, 90);
  close(clampView({ start: 990, end: 1000.5 + 9.5 }, { start: 0, end: 1000 }, 0.1), 982, 1002);
  close(clampView({ start: -5000, end: 5000 }, { start: 0, end: 800 }, 0.1), -100, 900);
});

test("markers keep their distance and lose no events, and labels never overlap", () => {
  const lane = buildLane(data.traditions[0].id, data.events, data.eras)!;
  for (const width of [360, 1200]) {
    const scale = { view: lane.range, width };
    const markers = clusterPoints(lane.points, scale, 24);
    assert.equal(markers.reduce((sum, marker) => sum + marker.points.length, 0), lane.points.length);
    for (let i = 1; i < markers.length; i++) assert.ok(markers[i].x - markers[i - 1].x >= 24);
    const ranks = new Map(data.highlights.map((id, i) => [id, i]));
    const labels = placeLabels(markers, (point) => ranks.get(point.event.id) ?? Infinity, () => 150, width, 6);
    assert.ok(labels.length > 1);
    for (const a of labels) for (const b of labels) {
      if (a === b || a.row !== b.row) continue;
      assert.ok(a.left + a.width <= b.left || b.left + b.width <= a.left);
    }
    for (const upper of labels) for (const lower of labels) {
      if (upper.row <= lower.row) continue;
      assert.ok(upper.markerX < lower.left || upper.markerX > lower.left + lower.width, "no line crosses a name");
    }
  }
  assert.equal(toPixel({ view: { start: 0, end: 10 }, width: 100 }, 5), 50);
});

test("overlapping spans get their own rows", () => {
  const span = (id: string, start: number, end: number) => ({ event: event(id, 1, exact(start, end), { kind: "span" }), start, end });
  assert.equal(stackSpans([span("a", 1, 10), span("b", 5, 12), span("c", 10, 20)]).length, 2);
});

test("filters combine, and search ignores accents and curly quotes", () => {
  const events = [
    event("a", 1, exact(1), { title: "Śākyamuni’s birth", region: "india" }),
    event("b", 2, exact(1), { title: "Birth", region: "syria" }),
  ];
  const ids = (filters: object) => filterEvents(events, { ...NO_FILTERS, ...filters }).map(({ id }) => id);
  assert.deepEqual(ids({ query: "sakyamuni's BIRTH" }), ["a"]);
  assert.deepEqual(ids({ query: "birth", region: "syria" }), ["b"]);
  assert.deepEqual(ids({}), ["a", "b"]);
});

test("events are grouped by place once, while a route keeps every stop", () => {
  const places = new Map([
    ["a", { id: "a", name: "A", lat: 1, lng: 10 }],
    ["b", { id: "b", name: "B", lat: 5, lng: 20 }],
  ]);
  const stop = (place: string) => ({ place, certainty: "known" as const });
  const journey = event("journey", 1, exact(1), { route: true, locations: [stop("a"), stop("b"), stop("a")] });
  const groups = groupByPlace([journey, event("nowhere", 2, exact(1)), event("stay", 3, exact(1), { locations: [stop("b")] })], places);
  assert.deepEqual(groups.map(({ place, events }) => [place.id, events.map(({ id }) => id)]), [["a", ["journey"]], ["b", ["journey", "stay"]]]);
  assert.deepEqual(eventPlaces(journey, places).map(({ id }) => id), ["a", "b", "a"]);
  assert.deepEqual(boundsOf([[20, 1], [10, 5]]), [[10, 1], [20, 5]]);
  assert.equal(boundsOf([]), null);
});

test("a line over the date line leaves one edge of the map and returns at the other", () => {
  assert.deepEqual(mapLine([[0, 0], [100, 5]]), [[[0, 0], [100, 5]]]);
  assert.deepEqual(mapLine([[170, 0], [-170, 10]]), [[[170, 0], [180, 5]], [[-180, 5], [-170, 10]]]);
  assert.deepEqual(mapLine([[-170, 10], [170, 0], [100, 0]]), [[[-170, 10], [-180, 5]], [[180, 5], [170, 0], [100, 0]]]);
});

test("people keep their colour as others come and go, up to the limit", () => {
  const all = ["a", "b", "c", "d"].reduce<Followed[]>((followed, id) => toggleFollowed(followed, id, "t"), []);
  assert.deepEqual(all.map(({ id }) => id), ["a", "b", "c"]);
  assert.equal(all.length, MAX_FOLLOWED);
  const swapped = toggleFollowed(toggleFollowed(all, "a", "t"), "d", "t");
  assert.deepEqual(swapped, [{ id: "b", teller: "t", slot: 1 }, { id: "c", teller: "t", slot: 2 }, { id: "d", teller: "t", slot: 0 }]);
});

test("something shared shows for any chosen tradition, and followed people move to one that is chosen", () => {
  assert.ok(isTold(["a", "b"], ["b", "c"]) && isTold(["a"], []) && !isTold(["a"], ["b"]));
  const followed = [{ id: "shared", teller: "a", slot: 0 }, { id: "other", teller: "a", slot: 1 }];
  const traditionsOf = (id: string) => (id === "shared" ? ["a", "b"] : ["a"]);
  assert.deepEqual(keepFollowed(followed, ["b"], traditionsOf), [{ id: "shared", teller: "b", slot: 0 }]);
  assert.deepEqual(keepFollowed(followed, ["b", "a"], traditionsOf), followed);
  assert.deepEqual(keepFollowed(followed, [], traditionsOf), followed);
});

test("a shared journey is followed once, and the basis filter hides the rest", () => {
  const followed = [{ id: "paul", teller: "catholicism", slot: 0 }, { id: "barnabas", teller: "catholicism", slot: 1 }];
  const asIs = (journey: Journey) => journey;
  const all = followedJourneys(data.journeys, followed, new Set(BASES), asIs);
  assert.equal(new Set(all.map(({ journey }) => journey.id)).size, all.length);
  assert.equal(all.find(({ journey }) => journey.id === "paul-first-journey")?.slot, 0);
  assert.ok(all.some(({ journey, slot }) => journey.id === "barnabas-to-antioch" && slot === 1));
  assert.ok(followedJourneys(data.journeys, followed, new Set(["later"]), asIs).every(({ journey }) => journey.basis === "later"));
});

test("legs from an assumed start are marked, and repeat visits share one place", () => {
  const places = new Map(["a", "b"].map((id, i) => [id, { id, name: id, lat: i, lng: i }]));
  const stop = (place: string, assumed = false) => ({ place, assumed, certainty: "known" as const, summary: "" });
  const journey = { stops: [stop("a", true), stop("b"), stop("b"), stop("a")] } as Journey;
  assert.deepEqual(journeyLegs(journey, places).map(({ from, to, assumed }) => [from.id, to.id, assumed]), [["a", "b", true], ["b", "a", false]]);
  assert.deepEqual(visitedPlaces(journey, places).map(({ place, visits, assumed }) => [place.id, visits, assumed]), [["a", [1, 4], false], ["b", [2, 3], false]]);
});

test("religions are shown and hidden one at a time, and never all hidden", () => {
  const all = ["a", "b", "c"];
  assert.deepEqual(toggleShown([], "b", all), ["a", "c"], "hiding one of all leaves the others");
  assert.deepEqual(toggleShown(["c"], "a", all), ["a", "c"]);
  assert.deepEqual(toggleShown(["a", "c"], "b", all), [], "showing the last one missing shows all");
  assert.deepEqual(toggleShown(["a"], "a", all), ["a"]);
  assert.ok(data.traditions.some(({ shownFirst }) => shownFirst));
});

test("everyone has a journey to follow, and links to events and journeys cannot be confused", () => {
  for (const { id } of data.people) assert.ok(data.journeys.some(({ people }) => people.includes(id)), id);
  const events = new Set(data.events.map(({ id }) => id));
  assert.deepEqual(data.journeys.filter(({ id }) => events.has(id)), []);
});
