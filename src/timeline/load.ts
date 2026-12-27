import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import type { TimelineData, TimelineEvent } from "./types.ts";

const DATA = path.join(process.cwd(), "data", "timeline");

const readJson = <T>(...file: string[]): T => JSON.parse(readFileSync(path.join(DATA, ...file), "utf8"));

/** Reads the data files. Their contents are checked by scripts/timeline.mjs. */
export function loadTimeline(): TimelineData {
  return {
    traditions: readJson("traditions.json"),
    eras: readJson("eras.json"),
    regions: readJson("regions.json"),
    works: readJson("works.json"),
    places: readJson("places.json"),
    highlights: readJson("highlights.json"),
    events: readdirSync(path.join(DATA, "events"))
      .filter((file) => file.endsWith(".json"))
      .sort()
      .flatMap((file) => readJson<TimelineEvent[]>("events", file)),
  };
}
