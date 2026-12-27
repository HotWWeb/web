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

export interface Size {
  width: number;
  height: number;
}

/** The map shows latitudes up to this, north and south. */
const MAX_LAT = 85.051129;
/** Pixels across the world at zoom 0. Each zoom level doubles it. */
const WORLD_WIDTH = 512;

/** The zoom at which one whole world just fits. */
export const wholeWorldZoom = ({ width, height }: Size) =>
  Math.log2(Math.min(width / WORLD_WIDTH, height / ((WORLD_WIDTH * 2 * MAX_LAT) / 360)));

/**
 * Moves the centre as little as it takes to keep the world's edges out of view, or centres the
 * world in a direction where all of it fits. Assumes degrees are evenly spaced, as they are when zoomed out.
 */
export function keepWorldInView([lng, lat]: Point, zoom: number, { width, height }: Size): Point {
  const degreesPerPixel = 360 / (WORLD_WIDTH * 2 ** zoom);
  const clamp = (value: number, edge: number, pixels: number) => {
    const reach = Math.max(0, edge - (pixels / 2) * degreesPerPixel);
    return Math.min(Math.max(value, -reach), reach);
  };
  return [clamp(lng, 180, width), clamp(lat, MAX_LAT, height)];
}
