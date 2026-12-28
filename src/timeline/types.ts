export type DatePrecision = "exact" | "approximate" | "traditional" | "undated";

export type LocationCertainty = "known" | "traditional" | "approximate";

/** Years are negative for BC. There is no year 0. */
export type EventDate =
  | { precision: "undated"; start?: undefined; end?: undefined }
  | DatedEventDate;

export interface DatedEventDate {
  precision: Exclude<DatePrecision, "undated">;
  start: number;
  end: number;
}

export interface TimelineEvent {
  id: string;
  title: string;
  summary: string;
  kind: "point" | "span";
  date: EventDate;
  sequence: number;
  era: string;
  region: string;
  /** The place as readers see it. */
  place?: string;
  /** Points on the map, in order. Missing when there is no real basis for a point. */
  locations?: { place: string; certainty: LocationCertainty }[];
  /** True when the locations are stops in travel order. */
  route?: boolean;
  traditions: string[];
  sources: { work: string; ref: string }[];
  note?: string;
}

/**
 * How a journey is known: told in the tradition's scripture, first recorded within about three
 * centuries of it, or first recorded after that.
 */
export type Basis = "scripture" | "early" | "later";

export interface JourneyStop {
  place: string;
  /** How sure the site is on the map, not whether anyone went there. */
  certainty: LocationCertainty;
  summary: string;
  /** Missing only when the stop is assumed. */
  sources?: { work: string; ref: string }[];
  by?: "land" | "sea";
  /** Given when it differs from the journey's date. */
  date?: DatedEventDate;
  event?: string;
  /** True when no source gives the stop, and it only gives the line somewhere to start. */
  assumed?: boolean;
}

export interface Journey {
  id: string;
  title: string;
  summary: string;
  people: string[];
  basis: Basis;
  date: DatedEventDate;
  sequence: number;
  traditions: string[];
  /** In travel order. One stop records where someone stayed or died. */
  stops: JourneyStop[];
  event?: string;
  /** Journeys that give a different account of the same years. */
  conflictsWith?: string[];
  note?: string;
}

export interface Named {
  id: string;
  name: string;
}

export interface Tradition extends Named {
  /** The event that tells how it sees the beginning, if it has one. */
  beginning?: string;
  /** Whether it is shown before a visitor has chosen which to see. */
  shownFirst?: boolean;
}

export interface Era extends Named {
  tradition: string;
}

export interface Place extends Named {
  lat: number;
  lng: number;
}

export interface PeopleGroup extends Named {
  tradition: string;
}

export interface Person extends Named {
  group: string;
  summary: string;
  sequence: number;
  traditions: string[];
}

/** How a tradition tells what another tradition introduced. Each value replaces the shared one, and a null note removes it. */
export interface Readings {
  /** Cited works to swap for this tradition's own, such as its own Bible. */
  works?: Record<string, string>;
  events?: ({ event: string; note?: string | null } & Pick<TimelineEvent, "era"> & Partial<Pick<TimelineEvent, "sequence" | "title" | "summary" | "place" | "sources">>)[];
  people?: ({ person: string } & Pick<Person, "group"> & Partial<Pick<Person, "sequence" | "name" | "summary">>)[];
  journeys?: ({ journey: string; note?: string | null } & Partial<Pick<Journey, "title" | "summary">>)[];
}

/** Says that a tradition tells one story with its neighbour up to an event, so their closed bands share a line. */
export interface Link {
  /** The tradition that branches off, and the one it runs along with until then. */
  tradition: string;
  with: string;
  /** The last event of the shared stretch, told by both. */
  until: string;
  /** Whether both part from the line they share, so that neither runs straight on. */
  mutual?: boolean;
  label: string;
  note: string;
  /** Whether historians broadly accept the link, or argue over it. */
  certainty: "accepted" | "debated";
  sources: TimelineEvent["sources"];
}

export interface TimelineData {
  traditions: Tradition[];
  eras: Era[];
  regions: Named[];
  works: Named[];
  places: Place[];
  events: TimelineEvent[];
  people: Person[];
  peopleGroups: PeopleGroup[];
  journeys: Journey[];
  /** By tradition. */
  readings: Record<string, Readings>;
  /** Event ids, most important first. These are named first when space is short. */
  highlights: string[];
  links: Link[];
}
