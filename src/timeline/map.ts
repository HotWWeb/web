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

/** A line through some points, in pieces. A step that is shorter over the date line leaves one edge of the map and returns at the other. */
export function mapLine(points: Point[]): Point[][] {
  const lines: Point[][] = [points.slice(0, 1)];
  points.slice(1).forEach(([lng, lat], i) => {
    const [fromLng, fromLat] = points[i];
    if (Math.abs(lng - fromLng) > 180) {
      const edge = fromLng > 0 ? 180 : -180;
      const share = (edge - fromLng) / (lng + 2 * edge - fromLng);
      const crossing = fromLat + (lat - fromLat) * share;
      lines.at(-1)!.push([edge, crossing]);
      lines.push([[-edge, crossing]]);
    }
    lines.at(-1)!.push([lng, lat]);
  });
  return lines;
}

/** The south-west and north-east corners around some points, or null if there are none. */
export function boundsOf(points: Point[]): [Point, Point] | null {
  if (!points.length) return null;
  const lngs = points.map(([lng]) => lng);
  const lats = points.map(([, lat]) => lat);
  return [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
}
