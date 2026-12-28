import type { TimelineEvent } from "./types.ts";

/** Something empty means no limit. */
export interface Filters {
  traditions: string[];
  era: string;
  region: string;
  query: string;
}

export const NO_FILTERS: Filters = { traditions: [], era: "", region: "", query: "" };

/** Whether these leave out some of a tradition's own events. */
export const isNarrowing = ({ era, region, query }: Filters) => Boolean(era || region || query.trim());

/** Shows or hides a tradition. Showing them all is no limit, and the last one shown stays. */
export function toggleShown(chosen: string[], id: string, all: string[]): string[] {
  const shown = (other: string) => isTold([other], chosen);
  const next = all.filter((other) => shown(other) !== (other === id));
  if (!next.length) return chosen;
  return next.length === all.length ? [] : next;
}

/** Whether something is told by any of the chosen traditions. */
export const isTold = (tellers: string[], chosen: string[]) => !chosen.length || tellers.some((id) => chosen.includes(id));

const normalise = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("’", "'").toLowerCase();

const searchText = (event: TimelineEvent) =>
  normalise([event.title, event.summary, event.place, event.note, ...event.sources.map(({ ref }) => ref)].join(" "));

/** The events that pass, leaving traditions to the caller, who knows which of them tells each. */
export function filterEvents(events: TimelineEvent[], { era, region, query }: Omit<Filters, "traditions">): TimelineEvent[] {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  return events.filter((event) => {
    if (era && event.era !== era) return false;
    if (region && event.region !== region) return false;
    if (!words.length) return true;
    const text = searchText(event);
    return words.every((word) => text.includes(word));
  });
}
