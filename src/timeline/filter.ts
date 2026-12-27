import type { TimelineEvent } from "./types.ts";

/** An empty string means no limit. */
export interface Filters {
  era: string;
  region: string;
  query: string;
}

export const NO_FILTERS: Filters = { era: "", region: "", query: "" };

export const isFiltering = (filters: Filters) => Boolean(filters.era || filters.region || filters.query.trim());

const normalise = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("’", "'").toLowerCase();

const searchText = (event: TimelineEvent) =>
  normalise([event.title, event.summary, event.place, event.note, ...event.sources.map(({ ref }) => ref)].join(" "));

export function filterEvents(events: TimelineEvent[], { era, region, query }: Filters): TimelineEvent[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  return events.filter((event) => {
    if (era && event.era !== era) return false;
    if (region && event.region !== region) return false;
    if (!words.length) return true;
    const text = searchText(event);
    return words.every((word) => text.includes(word));
  });
}
