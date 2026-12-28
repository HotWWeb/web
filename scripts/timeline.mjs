// Checks the timeline data and rebuilds the review documents in docs/ from it.
// Usage: node scripts/timeline.mjs [--check]
//   --check  fail if the review documents are out of date, instead of rewriting it
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { journeysDocument, validateJourneys, validatePeople } from "./journeys.mjs";
import { applyReadings, loadReadings, validateReadings } from "./readings.mjs";

const root = new URL("../", import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`data/timeline/${name}.json`, root), "utf8"));

const traditions = load("traditions");
const eras = load("eras");
const regions = load("regions");
const works = load("works");
const places = load("places");
const events = readdirSync(new URL("data/timeline/events/", root))
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => load(`events/${file.slice(0, -5)}`));
const groups = load("people-groups");
const people = load("people");
const journeys = readdirSync(new URL("data/timeline/journeys/", root))
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => load(`journeys/${file.slice(0, -5)}`));
const readings = loadReadings(new URL("data/timeline/readings/", root));

const byId = (list) => new Map(list.map((item) => [item.id, item]));
const lookup = { tradition: byId(traditions), era: byId(eras), region: byId(regions), work: byId(works), place: byId(places), group: byId(groups), person: byId(people), event: byId(events) };
const errors = [];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CERTAINTIES = ["known", "traditional", "approximate"];

function validateSources(sources, fail) {
  if (!sources?.length) fail("at least one source is required");
  for (const source of sources ?? []) {
    if (!lookup.work.has(source.work)) fail(`unknown work "${source.work}"`);
    if (!source.ref) fail("source ref is required");
  }
}

function validateTraditions(ids, fail) {
  if (!ids?.length) fail("at least one tradition is required");
  for (const id of ids ?? []) if (!lookup.tradition.has(id)) fail(`unknown tradition "${id}"`);
}

function validateLocation({ place, certainty }, fail) {
  if (!lookup.place.has(place)) fail(`unknown place "${place}"`);
  if (!CERTAINTIES.includes(certainty)) fail(`unknown location certainty "${certainty}"`);
}

function validateYears({ precision, start, end } = {}, fail) {
  if (!["exact", "approximate", "traditional"].includes(precision)) return fail(`unknown date precision "${precision}"`);
  if (![start, end].every((year) => Number.isInteger(year) && year !== 0)) fail("start and end must be non-zero years");
  if (start > end) fail("start is after end");
}

function validate(event, seen) {
  const fail = (message) => errors.push(`${event.id ?? "(no id)"}: ${message}`);
  if (!ID.test(event.id ?? "")) fail("id must be lowercase words joined by hyphens");
  if (seen.has(event.id)) fail("duplicate id");
  seen.add(event.id);
  if (!event.title || !event.summary) fail("title and summary are required");
  if (!["point", "span"].includes(event.kind)) fail(`unknown kind "${event.kind}"`);
  if (!Number.isInteger(event.sequence)) fail("sequence must be a whole number");
  if (!lookup.era.has(event.era)) fail(`unknown era "${event.era}"`);
  if (!lookup.region.has(event.region)) fail(`unknown region "${event.region}"`);
  validateTraditions(event.traditions, fail);
  validateSources(event.sources, fail);

  if (event.locations !== undefined && !event.locations.length) fail("leave locations out when there are none");
  for (const location of event.locations ?? []) validateLocation(location, fail);
  if (event.route !== undefined && (event.route !== true || !(event.locations?.length > 1))) fail("route must be true and needs at least two locations");

  const { precision, start, end } = event.date ?? {};
  if (precision !== "undated") {
    validateYears(event.date, fail);
    if (event.kind === "span" && start === end) fail("a span needs different start and end years");
  } else {
    if (start !== undefined || end !== undefined) fail("undated events cannot have years");
    if (event.kind === "span") fail("a span needs years");
  }
}

function formatDate({ precision, start, end }) {
  if (precision === "undated") return "Undated";
  const era = (year) => (year < 0 ? "BC" : "AD");
  const digits = (year) => (Math.abs(year) < 10000 ? `${Math.abs(year)}` : Math.abs(year).toLocaleString("en-GB"));
  const single = (year) => (year < 0 ? `${digits(year)} BC` : `AD ${year}`);
  let text = single(start);
  if (end !== start) {
    if (era(start) !== era(end)) text = `${single(start)} – ${single(end)}`;
    else text = start < 0 ? `${digits(start)}–${digits(end)} BC` : `AD ${start}–${end}`;
  }
  return { exact: text, approximate: `c. ${text}`, traditional: `${text} (traditional)` }[precision];
}

const SCRIPTURES = new Set(["bible", "hebrew-bible", "orthodox-bible", "protestant-bible"]);
const formatSource = ({ work, ref }) => (SCRIPTURES.has(work) ? ref : `${lookup.work.get(work).name}, ${ref}`);

function formatLocations({ locations, route }) {
  if (!locations) return "Not on the map";
  return locations
    .map(({ place, certainty }) => lookup.place.get(place).name + (certainty === "known" ? "" : ` (${certainty})`))
    .join(route ? " → " : "; ");
}

function reviewDocument(tradition, events) {
  const list = events.filter((event) => event.traditions.includes(tradition.id)).sort((a, b) => a.sequence - b.sequence);
  const lines = [
    `# ${tradition.name}: timeline events`,
    "",
    "<!-- Generated by scripts/timeline.mjs. Edit the files in data/timeline instead. -->",
    "",
    `${list.length} events in ${eras.filter((era) => era.tradition === tradition.id).length} eras. "c." means approximate. "Traditional" means the date rests on scripture or religious tradition, without firm outside evidence. "Undated" events are placed in story order. On the map, "traditional" sites rest on tradition or are disputed, and "approximate" points stand for a wider area.`,
    "",
  ];
  for (const era of eras.filter((era) => era.tradition === tradition.id)) {
    lines.push(`## ${era.name}`, "", "| Event | Date | Place | On the map | Summary | Source |", "| --- | --- | --- | --- | --- | --- |");
    for (const event of list.filter((item) => item.era === era.id)) {
      const summary = event.note ? `${event.summary} _${event.note}_` : event.summary;
      const cells = [
        `**${event.title}**`,
        formatDate(event.date) + (event.kind === "span" ? " (span)" : ""),
        event.place ?? lookup.region.get(event.region).name,
        formatLocations(event),
        summary,
        event.sources.map(formatSource).join("; "),
      ];
      lines.push(`| ${cells.map((cell) => cell.replaceAll("|", "\\|")).join(" | ")} |`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

const placeIds = new Set();
for (const { id, name, lat, lng } of places) {
  if (placeIds.has(id)) errors.push(`place ${id}: duplicate id`);
  placeIds.add(id);
  if (!name) errors.push(`place ${id}: name is required`);
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) errors.push(`place ${id}: lat or lng is missing or out of range`);
}

const seenIds = new Set();
for (const event of events) validate(event, seenIds);
for (const era of eras) if (!lookup.tradition.has(era.tradition)) errors.push(`era ${era.id}: unknown tradition "${era.tradition}"`);

for (const { id, beginning } of traditions) {
  if (!beginning) continue;
  const fail = (message) => errors.push(`tradition ${id}: ${message}`);
  const event = lookup.event.get(beginning);
  if (!event?.traditions.includes(id)) {
    fail(`beginning "${beginning}" is not one of its events`);
    continue;
  }
  const { events: told } = applyReadings(readings.get(id), { events: events.filter(({ traditions }) => traditions.includes(id)) });
  const first = told.reduce((a, b) => (b.sequence < a.sequence ? b : a));
  if (first.id !== beginning) fail(`beginning must come first in story order, but ${first.id} does`);
  if (event.kind !== "point" || event.date.precision !== "undated") fail("beginning must be an undated point event");
}

const checks = { ID, lookup, errors, validateSources, validateTraditions, validateLocation, validateYears };
validatePeople(people, groups, checks);
validateJourneys(journeys, checks);
validateReadings(readings, { events, people, journeys }, checks);
const links = load("links");
/** Whether following the links from band to band can lead back to where they started. */
function goesRound({ tradition }) {
  const reached = new Set([tradition]);
  for (const id of reached) for (const link of links) if (link.tradition === id) reached.add(link.with);
  return links.some((link) => reached.has(link.tradition) && link.with === tradition);
}
for (const link of links) {
  const fail = (message) => errors.push(`link ${link.tradition} with ${link.with}: ${message}`);
  validateTraditions([link.tradition, link.with], fail);
  const until = lookup.event.get(link.until);
  if (until?.kind !== "point") fail(`until must be a point event, not "${link.until}"`);
  else if (![link.tradition, link.with].every((id) => until.traditions.includes(id))) fail("until must be told by both");
  if (goesRound(link)) fail("the links go round in a circle");
  if (!link.label || !link.note) fail("label and note are required");
  if (!["accepted", "debated"].includes(link.certainty)) fail(`unknown certainty "${link.certainty}"`);
  validateSources(link.sources, fail);
}

function publish(name, text) {
  const file = new URL(`docs/${name}`, root);
  if (!process.argv.includes("--check")) writeFileSync(file, text);
  else if (!existsSync(file) || readFileSync(file, "utf8") !== text) errors.push(`docs/${name} is out of date; run node scripts/timeline.mjs`);
}

if (!errors.length) {
  for (const tradition of traditions) {
    const seen = applyReadings(readings.get(tradition.id), { events, people, journeys });
    publish(`${tradition.id}-events.md`, reviewDocument(tradition, seen.events));
    publish(`${tradition.id}-journeys.md`, journeysDocument(tradition, { ...seen, groups, lookup, formatDate, formatSource }));
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`${events.length} events, ${people.length} people and ${journeys.length} journeys OK`);
