// Readings: how a tradition tells events, people and journeys that another tradition introduced.
import { existsSync, readFileSync, readdirSync } from "node:fs";

/** What each list may replace. Dates and map points are shared, so they are not here. */
const KINDS = {
  events: { key: "event", home: "era", replaces: ["era", "sequence", "title", "summary", "note", "place", "sources"] },
  people: { key: "person", home: "group", replaces: ["group", "sequence", "name", "summary"] },
  journeys: { key: "journey", replaces: ["title", "summary", "note"] },
};

export function loadReadings(folder) {
  if (!existsSync(folder)) return new Map();
  const files = readdirSync(folder).filter((file) => file.endsWith(".json"));
  return new Map(files.map((file) => [file.slice(0, -5), JSON.parse(readFileSync(new URL(file, folder), "utf8"))]));
}

/** The items as one tradition tells them. `works` swaps a cited work for this tradition's own, such as its own Bible. */
export function applyReadings(readings, items) {
  const cite = (sources) => sources?.map(({ work, ref }) => ({ work: readings?.works?.[work] ?? work, ref }));
  const applyKind = ([kind, list]) => {
    const { key } = KINDS[kind];
    const byItem = new Map((readings?.[kind] ?? []).map(({ [key]: id, ...changes }) => [id, changes]));
    return [kind, list.map((item) => {
      const told = { ...item, ...byItem.get(item.id) };
      if (told.sources) told.sources = cite(told.sources);
      if (told.stops) told.stops = told.stops.map((stop) => ({ ...stop, sources: cite(stop.sources) }));
      return told;
    })];
  };
  return Object.fromEntries(Object.entries(items).map(applyKind));
}

export function validateReadings(readings, items, { lookup, errors, validateSources }) {
  for (const id of readings.keys()) if (!lookup.tradition.has(id)) errors.push(`readings/${id}.json: unknown tradition`);
  for (const [tradition, { works = {} }] of readings) {
    for (const id of Object.entries(works).flat()) if (!lookup.work.has(id)) errors.push(`readings/${tradition}.json: unknown work "${id}"`);
  }

  for (const [kind, { key, home, replaces }] of Object.entries(KINDS)) {
    const byId = new Map(items[kind].map((item) => [item.id, item]));
    for (const [tradition, lists] of readings) {
      const seen = new Set();
      for (const reading of lists[kind] ?? []) {
        const id = reading[key];
        const fail = (message) => errors.push(`${tradition} reading of ${key} ${id ?? "(no id)"}: ${message}`);
        if (!byId.has(id)) {
          fail(`unknown ${key}`);
          continue;
        }
        if (seen.has(id)) fail("listed twice");
        seen.add(id);
        if (!byId.get(id).traditions.includes(tradition)) fail(`the ${key} does not list this tradition`);
        for (const field of Object.keys(reading)) if (field !== key && !replaces.includes(field)) fail(`cannot replace "${field}"`);
        for (const field of ["title", "name", "summary"]) if (field in reading && !reading[field]) fail(`${field} is empty`);
        if ("sequence" in reading && !Number.isInteger(reading.sequence)) fail("sequence must be a whole number");
        if ("sources" in reading) validateSources(reading.sources, fail);
        if (home && lookup[home].get(reading[home])?.tradition !== tradition) fail(`needs one of this tradition's ${home}s`);
      }
    }
    if (!home) continue;
    for (const item of items[kind]) {
      for (const tradition of item.traditions) {
        const told = readings.get(tradition)?.[kind]?.some((reading) => reading[key] === item.id);
        const owner = lookup[home].get(item[home])?.tradition;
        if (owner !== tradition && !told) errors.push(`${key} ${item.id}: needs a reading in readings/${tradition}.json, because its ${home} belongs to ${owner}`);
      }
    }
  }
}
