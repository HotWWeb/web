import type { Journey, Person, Readings, TimelineData, TimelineEvent } from "./types.ts";

/** Everything as one tradition tells it, by id. Anything it does not tell is as its own tradition does. */
export interface Telling {
  events: ReadonlyMap<string, TimelineEvent>;
  people: ReadonlyMap<string, Person>;
  journeys: ReadonlyMap<string, Journey>;
}

export interface Tellings {
  byTradition: ReadonlyMap<string, Telling>;
  /** Which tradition an event, person or journey in a telling is told by. */
  tellerOf: (item: TimelineEvent | Person | Journey) => string;
  /** The address of an event or journey: its id, after the tradition's when that is not its own. */
  linkTo: (item: TimelineEvent | Journey) => string;
  /** What an address leads to. */
  find: (link: string) => { event?: TimelineEvent; journey?: Journey };
}

/** The item with a reading's values in place of its own, and its cited works swapped. A null leaves a value out. */
function applyReading<T extends TimelineEvent | Person | Journey>(item: T, reading: object = {}, works: Record<string, string>): T {
  const changes = Object.entries(reading).map(([key, value]) => [key, value ?? undefined]);
  const told: T = { ...item, ...Object.fromEntries(changes) };
  const cite = (sources: TimelineEvent["sources"]) => sources.map(({ work, ref }) => ({ work: works[work] ?? work, ref }));
  if ("sources" in told) return { ...told, sources: cite(told.sources) };
  if ("stops" in told) return { ...told, stops: told.stops.map((stop) => (stop.sources ? { ...stop, sources: cite(stop.sources) } : stop)) };
  return told;
}

/** Works out how each tradition tells its events, people and journeys, including those it shares. */
export function buildTellings(data: TimelineData): Tellings {
  const traditionOf = new Map([...data.eras, ...data.peopleGroups].map(({ id, tradition }) => [id, tradition]));
  const homeOf = (item: TimelineEvent | Person | Journey) =>
    ("era" in item ? traditionOf.get(item.era) : "group" in item ? traditionOf.get(item.group) : undefined) ?? item.traditions[0];
  const tellers = new Map<object, string>();
  const own = new Map<string, TimelineEvent | Person | Journey>();

  const tell = <T extends TimelineEvent | Person | Journey>(
    items: T[], tradition: string, works: Readings["works"], readingOf: (id: string) => object | undefined,
  ) =>
    items.filter(({ traditions }) => traditions.includes(tradition)).map((item) => {
      const told = applyReading(item, readingOf(item.id), works ?? {});
      tellers.set(told, tradition);
      if (homeOf(item) === tradition) own.set(item.id, told);
      return told;
    });

  const told = data.traditions.map(({ id }) => {
    const { works, events = [], people = [], journeys = [] } = data.readings[id] ?? {};
    return {
      id,
      events: tell(data.events, id, works, (event) => events.find((reading) => reading.event === event)),
      people: tell(data.people, id, works, (person) => people.find((reading) => reading.person === person)),
      journeys: tell(data.journeys, id, works, (journey) => journeys.find((reading) => reading.journey === journey)),
    };
  });

  const index = <T extends { id: string }>(all: T[], items: T[]) =>
    new Map([...all.map(({ id }) => [id, own.get(id) as unknown as T] as const), ...items.map((item) => [item.id, item] as const)]);
  const byTradition = new Map(told.map(({ id, events, people, journeys }) => [id, {
    events: index(data.events, events),
    people: index(data.people, people),
    journeys: index(data.journeys, journeys),
  }]));

  const tellerOf = (item: object) => tellers.get(item)!;
  return {
    byTradition,
    tellerOf,
    linkTo: (item) => (own.get(item.id) === item ? item.id : `${tellerOf(item)}/${item.id}`),
    find: (link) => {
      const [id, tradition] = link.split("/").reverse();
      const telling = byTradition.get(tradition ?? data.traditions[0].id);
      return { event: telling?.events.get(id), journey: telling?.journeys.get(id) };
    },
  };
}

/** Each event once, as told by the first of the preferred traditions that tells it, or else the first that does. */
export function tellOnce(events: TimelineEvent[], preferred: string[], tellerOf: Tellings["tellerOf"]): TimelineEvent[] {
  const chosen = new Map<string, TimelineEvent>();
  for (const event of events) {
    const current = chosen.get(event.id);
    if (!current || (preferred.includes(tellerOf(event)) && !preferred.includes(tellerOf(current)))) chosen.set(event.id, event);
  }
  return [...chosen.values()];
}
