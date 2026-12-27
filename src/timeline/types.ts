export type DatePrecision = "exact" | "approximate" | "traditional" | "undated";

export type LocationCertainty = "known" | "traditional" | "approximate";

/** Years are negative for BC. There is no year 0. */
export type EventDate =
  | { precision: "undated"; start?: undefined; end?: undefined }
  | { precision: Exclude<DatePrecision, "undated">; start: number; end: number };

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

export interface Named {
  id: string;
  name: string;
}

export interface Era extends Named {
  tradition: string;
}

export interface Place extends Named {
  lat: number;
  lng: number;
}

export interface TimelineData {
  traditions: Named[];
  eras: Era[];
  regions: Named[];
  works: Named[];
  places: Place[];
  events: TimelineEvent[];
  /** Event ids, most important first. These are named first when space is short. */
  highlights: string[];
}
