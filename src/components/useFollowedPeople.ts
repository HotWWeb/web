import { useCallback, useMemo, useState } from "react";
import { BASES, followedJourneys, MAX_FOLLOWED, toggleFollowed, type Followed } from "@/timeline/journeys";
import type { Tellings } from "@/timeline/readings";
import type { Basis, Journey } from "@/timeline/types";

/** Who is being followed, and which of their journeys to show. */
export function useFollowedPeople(allJourneys: Journey[], { byTradition, tellerOf }: Tellings) {
  const [followed, setFollowed] = useState<Followed[]>([]);
  const [bases, setBases] = useState<ReadonlySet<Basis>>(() => new Set(BASES));
  const journeysOf = useCallback(
    (people: Followed[]) => followedJourneys(allJourneys, people, bases, ({ id }, teller) => byTradition.get(teller)!.journeys.get(id)!),
    [allJourneys, byTradition, bases],
  );
  const journeys = useMemo(() => journeysOf(followed), [journeysOf, followed]);

  const toggleBasis = useCallback((basis: Basis) => {
    setBases((current) => new Set(BASES.filter((candidate) => current.has(candidate) !== (candidate === basis))));
  }, []);

  /** Follows someone who made the journey, if nobody followed did, and lets its basis through. */
  const include = useCallback((journey: Journey) => {
    setFollowed((current) => {
      if (current.some(({ id }) => journey.people.includes(id))) return current;
      return toggleFollowed(current.length < MAX_FOLLOWED ? current : [], journey.people[0], tellerOf(journey));
    });
    setBases((current) => (current.has(journey.basis) ? current : new Set([...current, journey.basis])));
  }, [tellerOf]);

  return { followed, setFollowed, bases, toggleBasis, journeys, journeysOf, include };
}
