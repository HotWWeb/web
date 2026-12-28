import { yearEndToPosition, yearToPosition } from "./dates.ts";
import type { Range } from "./placement.ts";
import type { Basis, Journey, Place } from "./types.ts";

export const BASES: readonly Basis[] = ["scripture", "early", "later"];

/** More colours than this cannot be told apart reliably on a map. */
export const MAX_FOLLOWED = 3;

/** Someone whose journeys are shown. The slot is their colour, kept while others come and go. */
export interface Followed {
  id: string;
  /** The tradition they are followed in, which tells their journeys. */
  teller: string;
  slot: number;
}

/** Adds someone in the first free colour, or removes them if they are already followed. */
export function toggleFollowed(followed: Followed[], id: string, teller: string): Followed[] {
  if (followed.some((person) => person.id === id)) return followed.filter((person) => person.id !== id);
  if (followed.length >= MAX_FOLLOWED) return followed;
  const taken = new Set(followed.map(({ slot }) => slot));
  let slot = 0;
  while (taken.has(slot)) slot++;
  return [...followed, { id, teller, slot }];
}

/** Those whom a chosen tradition tells of, each followed in one that is chosen. No choice keeps everyone. */
export function keepFollowed(followed: Followed[], chosen: string[], traditionsOf: (id: string) => string[]): Followed[] {
  if (!chosen.length) return followed;
  return followed.flatMap((person) => {
    if (chosen.includes(person.teller)) return [person];
    const teller = traditionsOf(person.id).find((id) => chosen.includes(id));
    return teller ? [{ ...person, teller }] : [];
  });
}

export interface FollowedJourney extends Range {
  journey: Journey;
  /** The colour of the first followed person who made it. */
  slot: number;
}

export const journeyRange = ({ date }: Journey): Range => ({ start: yearToPosition(date.start), end: yearEndToPosition(date.end) });

/** The journeys of everyone followed, in story order. A journey they shared appears once, as `tell` has it for the first of them. */
export function followedJourneys(
  journeys: Journey[], followed: Followed[], bases: ReadonlySet<Basis>, tell: (journey: Journey, teller: string) => Journey,
): FollowedJourney[] {
  return journeys
    .flatMap((journey) => {
      const person = followed.find(({ id }) => journey.people.includes(id));
      return person && bases.has(journey.basis) ? [{ journey: tell(journey, person.teller), slot: person.slot, ...journeyRange(journey) }] : [];
    })
    .sort((a, b) => a.journey.sequence - b.journey.sequence);
}

export interface Leg {
  from: Place;
  to: Place;
  /** True when no source gives one of its ends. */
  assumed: boolean;
}

/** The lines between a journey's stops. Staying in one place makes no line. */
export function journeyLegs({ stops }: Journey, places: ReadonlyMap<string, Place>): Leg[] {
  return stops.slice(1).flatMap((stop, i) => {
    const from = places.get(stops[i].place);
    const to = places.get(stop.place);
    return from && to && from !== to ? [{ from, to, assumed: Boolean(stops[i].assumed || stop.assumed) }] : [];
  });
}

export interface VisitedPlace {
  place: Place;
  /** Which stops these are, counting from 1. */
  visits: number[];
  /** True when no source puts them here. */
  assumed: boolean;
}

/** Each place on a journey once, however often it is visited. */
export function visitedPlaces({ stops }: Journey, places: ReadonlyMap<string, Place>): VisitedPlace[] {
  const visited = new Map<string, VisitedPlace>();
  stops.forEach((stop, i) => {
    const place = places.get(stop.place);
    if (!place) return;
    const known = visited.get(stop.place);
    if (known) {
      known.visits.push(i + 1);
      known.assumed &&= Boolean(stop.assumed);
    } else {
      visited.set(stop.place, { place, visits: [i + 1], assumed: Boolean(stop.assumed) });
    }
  });
  return [...visited.values()];
}

/** The range that covers all of these, or null if there are none. */
export function coveringRange(ranges: Range[]): Range | null {
  if (!ranges.length) return null;
  return { start: Math.min(...ranges.map(({ start }) => start)), end: Math.max(...ranges.map(({ end }) => end)) };
}
