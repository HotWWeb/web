export type DatePrecision = "exact" | "approximate" | "traditional" | "undated";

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
  place?: string;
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

export interface TimelineData {
  traditions: Named[];
  eras: Era[];
  regions: Named[];
  works: Named[];
  events: TimelineEvent[];
  /** Event ids, most important first. These are named first when space is short. */
  highlights: string[];
}
