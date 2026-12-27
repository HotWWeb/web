# Timeline data

| File | Holds |
| --- | --- |
| `events/<tradition>.json` | Events, one file per tradition that introduces them |
| `traditions.json` | Religions and beliefs |
| `eras.json` | Eras, each belonging to one tradition |
| `regions.json` | Broad regions for filtering |
| `works.json` | Texts that events cite, scripture or otherwise |

## Event fields

- `kind`: `point` for something that happened at one time, `span` for something that lasted, such as a reign or dynasty.
- `date.precision`: `exact`, `approximate`, `traditional` (rests on scripture or religious tradition, without firm outside evidence) or `undated`.
- `date.start` and `date.end`: years, negative for BC. There is no year 0. For a `span` they are its beginning and end. For a `point` they are the earliest and latest likely year, and are equal when there is only one. Undated events have neither.
- `sequence`: order in the story within one tradition, which places undated events and settles ties. It is not comparable between traditions. Steps of 10 leave room for additions.
- `traditions`: every tradition the event belongs to. List a shared event once and add the other tradition's id.
- `sources`: a `work` from `works.json` and a `ref` within it.
- `place` and `note` are optional.

To add a religion, add it to `traditions.json`, add its eras, regions and works, and create its events file.

Run `node scripts/timeline.mjs` after any change. It checks the data and rebuilds the readable list in `docs/`.
