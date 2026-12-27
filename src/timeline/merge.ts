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

/** Joins the lines of closed neighbours for as long as they tell one story. */
export function mergeBands(lanes: Lane[], links: Link[], openTraditions: string[], visible: ReadonlySet<TimelineEvent>): MergedBands {
  const drawn = [...lanes];
  const branches = new Map<string, Branch>();
  const guests = new Map<TimelineEvent, string>();
  const placeOf = (id: string) => (openTraditions.includes(id) ? -1 : lanes.findIndex(({ tradition }) => tradition === id));

  for (const link of links) {
    const from = placeOf(link.tradition);
    const to = placeOf(link.with);
    if (from < 0 || to < 0 || Math.abs(from - to) !== 1) continue;
    const branch = lanes[from];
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
    for (const { event } of [...points, ...spans]) guests.set(event, link.tradition);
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
