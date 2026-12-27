import { useCallback, useMemo, useState } from "react";
import { BASES, followedJourneys, MAX_FOLLOWED, toggleFollowed, type Followed } from "@/timeline/journeys";
import type { Basis, Journey } from "@/timeline/types";

/** Who is being followed, and which of their journeys to show. */
export function useFollowedPeople(allJourneys: Journey[]) {
  const [followed, setFollowed] = useState<Followed[]>([]);
  const [bases, setBases] = useState<ReadonlySet<Basis>>(() => new Set(BASES));
  const journeys = useMemo(() => followedJourneys(allJourneys, followed, bases), [allJourneys, followed, bases]);

  const toggleBasis = useCallback((basis: Basis) => {
    setBases((current) => new Set(BASES.filter((candidate) => current.has(candidate) !== (candidate === basis))));
  }, []);

  /** Follows someone who made the journey, if nobody followed did, and lets its basis through. */
  const include = useCallback((journey: Journey) => {
    setFollowed((current) => {
      if (current.some(({ id }) => journey.people.includes(id))) return current;
      return toggleFollowed(current.length < MAX_FOLLOWED ? current : [], journey.people[0]);
    });
    setBases((current) => (current.has(journey.basis) ? current : new Set([...current, journey.basis])));
  }, []);

  return { followed, setFollowed, bases, toggleBasis, journeys, include };
}
