import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Journey, Person, TimelineData, TimelineEvent } from "./types.ts";

const DATA = path.join(process.cwd(), "data", "timeline");

const readJson = <T>(...file: string[]): T => JSON.parse(readFileSync(path.join(DATA, ...file), "utf8"));

/** Reads a folder that has one file per tradition. */
const readFolder = <T>(folder: string): T[] =>
  readdirSync(path.join(DATA, folder))
    .filter((file) => file.endsWith(".json"))
    .sort()
    .flatMap((file) => readJson<T[]>(folder, file));

/** Reads the data files. Their contents are checked by scripts/timeline.mjs. */
export function loadTimeline(): TimelineData {
  return {
    traditions: readJson("traditions.json"),
    eras: readJson("eras.json"),
    regions: readJson("regions.json"),
    works: readJson("works.json"),
    places: readJson("places.json"),
    highlights: readJson("highlights.json"),
    events: readFolder<TimelineEvent>("events"),
    people: readJson<Person[]>("people.json").sort((a, b) => a.sequence - b.sequence),
    peopleGroups: readJson("people-groups.json"),
    journeys: readFolder<Journey>("journeys"),
  };
}
