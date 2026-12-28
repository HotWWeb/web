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

/** Part of the way a tradition's line goes. */
export interface Stretch {
  /** Where it ends, on the timeline's scale, and the tradition whose parting ends it. */
  until: number;
  parting?: string;
  /** The height of the lines that run together here. */
  middle: number;
  /** How many places from the middle this one is, so that no two overlap. */
  strand: number;
}

/** The way a tradition's line goes, along the lines it shares and then its own. `lineOf` is the height of each band's own line. */
export function stretchesOf(branches: MergedBands["branches"], tradition: string, lineOf: (tradition: string) => number): Stretch[] {
  const own = lineOf(tradition);
  const awayFrom = (other: string) => Math.sign(own - lineOf(other));
  const stretches: Stretch[] = [];
  const branch = branches.get(tradition);
  if (branch) {
    // The host's own way, one place further out, for as long as they run together.
    for (const stretch of stretchesOf(branches, branch.host, lineOf)) {
      if (stretches.length && stretches.at(-1)!.until >= branch.end) break;
      const parts = stretch.until >= branch.end;
      stretches.push({ ...stretch, strand: stretch.strand + awayFrom(branch.host), ...(parts && { until: branch.end, parting: tradition }) });
    }
  }
  for (const [other, { host, end, link }] of branches) {
    if (!link.mutual || host !== tradition || end <= (branch?.end ?? -Infinity)) continue;
    stretches.push({ until: end, parting: other, middle: (own + lineOf(other)) / 2, strand: awayFrom(other) / 2 });
  }
  return [...stretches, { until: Infinity, middle: own, strand: 0 }];
}

/** The tradition whose line a tradition's starts out on. */
export function rootOf(branches: MergedBands["branches"], tradition: string): string {
  const branch = branches.get(tradition);
  return branch ? rootOf(branches, branch.host) : tradition;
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
    const erasAfter = ({ eras }: Lane) => eras.filter((era) => era.end > end).map((era) => ({ ...era, start: Math.max(era.start, end) }));
    // Every band keeps its own story of the beginning.
    const isDawn = ({ event }: PlacedPoint) => event === branch.dawn?.event;
    const points = branch.points.filter((point) => point.position <= end && !isDawn(point));
    const spans = branch.spans.filter(({ start }) => start <= end);
    for (const { event } of [...points, ...spans]) if (!guests.has(event)) guests.set(event, link.tradition);
    drawn[to] = {
      ...host,
      points: join(host.points, points, ({ position }) => position),
      spans: join(host.spans, spans, ({ start }) => start),
      // What they share belongs to neither band when both part from it.
      eras: link.mutual ? erasAfter(host) : host.eras,
    };
    drawn[from] = {
      ...branch,
      points: branch.points.filter((point) => point.position > end || isDawn(point)),
      spans: branch.spans.filter(({ start }) => start > end),
      eras: erasAfter(branch),
      prologue: null,
      firstDated: end,
    };
    branches.set(link.tradition, { link, host: link.with, end });
  }
  return { lanes: drawn, branches, guests };
}
