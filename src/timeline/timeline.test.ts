import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDate, positionToYear, yearToPosition } from "./dates.ts";
import { NO_FILTERS, filterEvents } from "./filter.ts";
import { BASES, followedJourneys, journeyLegs, MAX_FOLLOWED, toggleFollowed, visitedPlaces } from "./journeys.ts";
import { buildTicks, clampView, clusterPoints, placeLabels, stackSpans, toPixel } from "./layout.ts";
import { loadTimeline } from "./load.ts";
import { boundsOf, eventPlaces, groupByPlace, keepWorldInView, wholeWorldZoom } from "./map.ts";
import { buildLane } from "./placement.ts";
import type { EventDate, Journey, TimelineEvent } from "./types.ts";

const data = loadTimeline();

const event = (id: string, sequence: number, date: EventDate, extra: Partial<TimelineEvent> = {}): TimelineEvent => ({
  id, sequence, date, title: id, summary: id, kind: "point", era: "e", region: "r", traditions: ["t"],
  sources: [{ work: "w", ref: "1" }], ...extra,
});
const exact = (start: number, end = start): EventDate => ({ precision: "exact", start, end });
const undated: EventDate = { precision: "undated" };
const eras = [{ id: "e", name: "Era", tradition: "t" }];

test("1 BC is followed directly by AD 1", () => {
  assert.equal(yearToPosition(1) - yearToPosition(-1), 1);
  for (const year of [-2000, -1, 1, 30]) assert.equal(positionToYear(yearToPosition(year)), year);
});

test("dates read naturally", () => {
  assert.equal(formatDate({ precision: "approximate", start: -6, end: -4 }), "c. 6–4 BC");
  assert.equal(formatDate(exact(-5, 3)), "5 BC – AD 3");
  assert.equal(formatDate(undated), "Undated");
});

test("undated events sit between their neighbours, and openings come before all dates", () => {
  const lane = buildLane("t", [event("start", 1, undated), event("a", 2, exact(-100)), event("mid", 3, undated), event("b", 4, exact(50))], eras)!;
  assert.deepEqual(lane.points.map((point) => point.event.id), ["start", "a", "mid", "b"]);
  assert.ok(lane.points[0].position < yearToPosition(-100));
  assert.equal(lane.prologue?.end, yearToPosition(-100));
});

test("an event whose date contradicts the story order keeps its date", () => {
  const lane = buildLane("t", [event("late", 1, exact(50)), event("early", 2, exact(-100)), event("next", 3, exact(60))], eras)!;
  assert.deepEqual(lane.points.map((point) => positionToYear(point.position)), [-100, 50, 60]);
});

for (const tradition of data.traditions) {
  test(`${tradition.name}: every event is placed once, inside its dates`, () => {
    const lane = buildLane(tradition.id, data.events, data.eras)!;
    const expected = data.events.filter((item) => item.traditions.includes(tradition.id));
    assert.equal(lane.points.length + lane.spans.length, expected.length);
    for (const { event: { id, date }, position } of lane.points) {
      if (date.precision === "undated") continue;
      assert.ok(position >= yearToPosition(date.start) && position <= yearToPosition(date.end) + 1, id);
    }
    const positions = lane.points.map(({ position }) => position);
    assert.equal(new Set(positions).size, positions.length, "no two points share a position");
    lane.eras.forEach((era, i) => assert.ok(era.start < era.end && (i === 0 || era.start === lane.eras[i - 1].end), era.era.id));
  });
}

test("every highlight is an event", () => {
  const ids = new Set(data.events.map(({ id }) => id));
  assert.deepEqual(data.highlights.filter((id) => !ids.has(id)), []);
});

test("ticks never show a year 0", () => {
  for (const view of [{ start: -3, end: 4 }, { start: -900, end: 700 }]) {
    const labels = buildTicks({ view, width: 800 }, 80).map(({ label }) => label);
    assert.ok(labels.includes("AD 1"));
    assert.ok(!labels.some((label) => /\b0\b/.test(label)));
  }
});

test("a view stays inside the limits", () => {
  assert.deepEqual(clampView({ start: -50, end: 50 }, { start: 0, end: 1000 }), { start: 0, end: 100 });
  assert.deepEqual(clampView({ start: -50, end: 5000 }, { start: 0, end: 1000 }), { start: 0, end: 1000 });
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

test("people keep their colour as others come and go, up to the limit", () => {
  const all = ["a", "b", "c", "d"].reduce(toggleFollowed, []);
  assert.deepEqual(all.map(({ id }) => id), ["a", "b", "c"]);
  assert.equal(all.length, MAX_FOLLOWED);
  const swapped = toggleFollowed(toggleFollowed(all, "a"), "d");
  assert.deepEqual(swapped, [{ id: "b", slot: 1 }, { id: "c", slot: 2 }, { id: "d", slot: 0 }]);
});

test("a shared journey is followed once, and the basis filter hides the rest", () => {
  const followed = [{ id: "paul", slot: 0 }, { id: "barnabas", slot: 1 }];
  const all = followedJourneys(data.journeys, followed, new Set(BASES));
  assert.equal(new Set(all.map(({ journey }) => journey.id)).size, all.length);
  assert.equal(all.find(({ journey }) => journey.id === "paul-first-journey")?.slot, 0);
  assert.ok(all.some(({ journey, slot }) => journey.id === "barnabas-to-antioch" && slot === 1));
  assert.ok(followedJourneys(data.journeys, followed, new Set(["later"])).every(({ journey }) => journey.basis === "later"));
});

test("legs from an assumed start are marked, and repeat visits share one place", () => {
  const places = new Map(["a", "b"].map((id, i) => [id, { id, name: id, lat: i, lng: i }]));
  const stop = (place: string, assumed = false) => ({ place, assumed, certainty: "known" as const, summary: "" });
  const journey = { stops: [stop("a", true), stop("b"), stop("b"), stop("a")] } as Journey;
  assert.deepEqual(journeyLegs(journey, places).map(({ from, to, assumed }) => [from.id, to.id, assumed]), [["a", "b", true], ["b", "a", false]]);
  assert.deepEqual(visitedPlaces(journey, places).map(({ place, visits, assumed }) => [place.id, visits, assumed]), [["a", [1, 4], false], ["b", [2, 3], false]]);
});

test("everyone has a journey to follow, and links to events and journeys cannot be confused", () => {
  for (const { id } of data.people) assert.ok(data.journeys.some(({ people }) => people.includes(id)), id);
  const events = new Set(data.events.map(({ id }) => id));
  assert.deepEqual(data.journeys.filter(({ id }) => events.has(id)), []);
});

test("zooming out stops at one whole world, which stays in view", () => {
  for (const size of [{ width: 1280, height: 524 }, { width: 375, height: 327 }, { width: 2560, height: 900 }]) {
    const zoom = wholeWorldZoom(size);
    const across = 512 * 2 ** zoom;
    assert.ok(across <= size.width + 1e-6 && across * (170.102258 / 360) <= size.height + 1e-6);
    const [lng, lat] = keepWorldInView([120, -60], zoom, size);
    assert.ok(Math.abs(lng) < 1e-6 && Math.abs(lat) < 1e-6, "the whole world is centred");
  }
  assert.deepEqual(keepWorldInView([35, 32], 5, { width: 1280, height: 524 }), [35, 32]);
  const [edge] = keepWorldInView([179, 0], 5, { width: 1280, height: 524 });
  assert.ok(edge < 179 && edge > 160);
});
