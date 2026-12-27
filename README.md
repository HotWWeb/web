# History of the World

An interactive timeline and map of the world's religions and beliefs, built with Next.js. It starts with Catholicism, from Creation to the early Church, and follows the journeys of its key people.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

The map needs a Mapbox public token. Copy `.env.example` to `.env.local` and add it there, then restart. The rest of the site works without one.

| Command | Does |
| --- | --- |
| `npm run build` | Builds the site for production |
| `npm test` | Tests dates, placement, layout and filters, using the real data |
| `npm run typecheck`, `npm run lint` | Checks the code |
| `npm run data` | Checks the event data and rebuilds the readable lists in `docs/` |

## Where things are

| Path | Holds |
| --- | --- |
| `data/timeline/` | All content. Its [README](data/timeline/README.md) explains the format |
| `src/timeline/` | Dates, placement, layout and filtering, with no React |
| `src/components/` | The interface |
| `src/app/` | The page and global styles |

`src/timeline/placement.ts` decides where each event sits on the shared scale. `src/timeline/layout.ts` decides what fits on screen at the current zoom. `src/timeline/journeys.ts` works out whose journeys to show, and `src/components/journeyLayers.ts` draws them on the map.

`src/components/EventMap.tsx` is the only file that uses Mapbox.

## Add a religion

1. Add its data as described in the [data README](data/timeline/README.md). It gets its own lane on the shared scale, and its dynasties or reigns are drawn as bars.
2. Add the ids of its main events to `data/timeline/highlights.json`, most important first. These are named first when space is short.
3. Give it a colour in `src/app/globals.css`, next to `catholicism`. Without one it is grey.
4. Run `npm run data` and `npm test`.
