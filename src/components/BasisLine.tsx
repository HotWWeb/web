import type { Basis } from "@/timeline/types";

/** Dash lengths in line widths. The map draws the same patterns. */
export const BASIS_DASHES: Record<Basis, number[] | undefined> = { scripture: undefined, early: [2, 2], later: [0.1, 2] };

const WIDTH = 3;

/** A short sample of the line that shows how a journey is known. */
export function BasisLine({ basis }: { basis: Basis }) {
  return (
    <svg width="34" height="8" aria-hidden="true">
      <line x1="2" y1="4" x2="32" y2="4" stroke="currentColor" strokeWidth={WIDTH} strokeLinecap="round" strokeDasharray={BASIS_DASHES[basis]?.map((dash) => dash * WIDTH).join(" ")} />
    </svg>
  );
}
