import type { Place, TimelineEvent } from "./types.ts";

export type Point = [lng: number, lat: number];

export interface PlaceEvents {
  place: Place;
  /** In the order given. */
  events: TimelineEvent[];
}

/** Groups events by the places they happened. An event appears once per place, even if a route returns there. */
export function groupByPlace(events: TimelineEvent[], places: ReadonlyMap<string, Place>): PlaceEvents[] {
  const groups = new Map<string, PlaceEvents>();
  for (const event of events) {
    for (const id of new Set(event.locations?.map((location) => location.place))) {
      const place = places.get(id);
      if (!place) continue;
      const group = groups.get(id);
      if (group) group.events.push(event);
      else groups.set(id, { place, events: [event] });
    }
  }
  return [...groups.values()];
}

/** The event's places in order. A route may pass through the same place twice. */
export function eventPlaces(event: TimelineEvent, places: ReadonlyMap<string, Place>): Place[] {
  return (event.locations ?? []).flatMap(({ place }) => places.get(place) ?? []);
}

/** The south-west and north-east corners around some points, or null if there are none. */
export function boundsOf(points: Point[]): [Point, Point] | null {
  if (!points.length) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}
