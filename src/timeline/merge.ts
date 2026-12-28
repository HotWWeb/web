import type { Lane, PlacedPoint, PlacedSpan } from "./placement.ts";
import type { Link, TimelineEvent } from "./types.ts";

/** A closed band whose line starts out joined to its neighbour's. */
export interface Branch {
  link: Link;
  /** The neighbour, which draws what both tell. */
  host: string;
  /** Where the two part, on the timeline's scale. */
  end: number;
}

export interface MergedBands {
  /** The bands as drawn: what is told together sits with the host only. */
  lanes: Lane[];
  /** By the tradition that branches off. */
  branches: ReadonlyMap<string, Branch>;
  /** Whose telling an event on another band's line is. */
  guests: ReadonlyMap<TimelineEvent, string>;
}

/** The branches a tradition's line follows, from its own back to the first line it starts out on. A branch it has left by then is skipped. */
export function chainOf(branches: MergedBands["branches"], tradition: string): Branch[] {
  const chain: Branch[] = [];
  for (let next = branches.get(tradition); next; next = branches.get(next.host)) {
    if (chain.length && next.end >= chain.at(-1)!.end) chain[chain.length - 1] = { ...chain.at(-1)!, host: next.host };
    else chain.push(next);
  }
  return chain;
}

/**
 * Joins the lines of closed neighbours for as long as they tell one story. A joined band can have others joined to it.
 * A tradition with several links uses the first that leads to a neighbour.
 */
export function mergeBands(lanes: Lane[], links: Link[], openTraditions: string[], visible: ReadonlySet<TimelineEvent>): MergedBands {
  const drawn = [...lanes];
  const branches = new Map<string, Branch>();
  const guests = new Map<TimelineEvent, string>();
  const placeOf = (id: string) => (openTraditions.includes(id) ? -1 : lanes.findIndex(({ tradition }) => tradition === id));

  const isNextTo = (id: string, other: string) => placeOf(id) >= 0 && placeOf(other) >= 0 && Math.abs(placeOf(id) - placeOf(other)) === 1;
  const joined = new Map<string, Link>();
  for (const link of links) if (!joined.has(link.tradition) && isNextTo(link.tradition, link.with)) joined.set(link.tradition, link);
  const depthOf = (id: string): number => {
    const link = joined.get(id);
    return link ? 1 + depthOf(link.with) : 0;
  };
  // The furthest branches first, so that a band hands on what has joined it.
  for (const link of [...joined.values()].sort((a, b) => depthOf(b.tradition) - depthOf(a.tradition))) {
    const from = placeOf(link.tradition);
    const to = placeOf(link.with);
    const branch = drawn[from];
    const until = branch.points.find(({ event }) => event.id === link.until);
    if (!until) continue;
    const end = until.position;
    const host = drawn[to];

    const isTold = ({ event }: PlacedPoint | PlacedSpan) => host.events.some(({ id }) => id === event.id);
    /** The host's telling of each event, unless only the branch's passes the filters, with the branch's own events added. */
    const join = <T extends PlacedPoint | PlacedSpan>(kept: T[], joining: T[], startOf: (item: T) => number) => {
      const byId = new Map(joining.map((item) => [item.event.id, item]));
      const told = kept.map((item) => {
        const other = byId.get(item.event.id);
        return other && !visible.has(item.event) && visible.has(other.event) ? { ...item, event: other.event } : item;
      });
      return [...told, ...joining.filter((item) => !isTold(item))].sort((a, b) => startOf(a) - startOf(b));
    };
    // Every band keeps its own story of the beginning.
    const isDawn = ({ event }: PlacedPoint) => event === branch.dawn?.event;
    const points = branch.points.filter((point) => point.position <= end && !isDawn(point));
    const spans = branch.spans.filter(({ start }) => start <= end);
    for (const { event } of [...points, ...spans]) if (!guests.has(event)) guests.set(event, link.tradition);
    drawn[to] = {
      ...host,
      points: join(host.points, points, ({ position }) => position),
      spans: join(host.spans, spans, ({ start }) => start),
    };
    drawn[from] = {
      ...branch,
      points: branch.points.filter((point) => point.position > end || isDawn(point)),
      spans: branch.spans.filter(({ start }) => start > end),
      eras: branch.eras.filter((era) => era.end > end).map((era) => ({ ...era, start: Math.max(era.start, end) })),
      prologue: null,
      firstDated: end,
    };
    branches.set(link.tradition, { link, host: link.with, end });
  }
  return { lanes: drawn, branches, guests };
}
