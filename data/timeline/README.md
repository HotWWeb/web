# Timeline data

| File | Holds |
| --- | --- |
| `events/<tradition>.json` | Events, one file per tradition that introduces them |
| `traditions.json` | Religions and beliefs |
| `eras.json` | Eras, each belonging to one tradition |
| `regions.json` | Broad regions for filtering |
| `places.json` | Map points: WGS84 `lat` and `lng` in decimal degrees |
| `works.json` | Texts that events and journeys cite, scripture or otherwise |
| `people.json` | People whose journeys are plotted |
| `people-groups.json` | Headings that people are listed under, each belonging to one tradition |
| `journeys/<tradition>.json` | Journeys, one file per tradition that introduces them |

## Event fields

- `kind`: `point` for something that happened at one time, `span` for something that lasted, such as a reign or dynasty.
- `date.precision`: `exact`, `approximate`, `traditional` (rests on scripture or religious tradition, without firm outside evidence) or `undated`.
- `date.start` and `date.end`: years, negative for BC. There is no year 0. For a `span` they are its beginning and end. For a `point` they are the earliest and latest likely year, and are equal when there is only one. Undated events have neither.
- `sequence`: order in the story within one tradition, which places undated events and settles ties. A shared event uses the same number in every tradition, so events after AD 100 use 10000 + 10 × the start year, plus 1 to 9 for ties. Earlier events stay below 10000, in steps of 10, and are not comparable between traditions.
- `traditions`: every tradition the event belongs to. List a shared event once and add the other tradition's id.
- `sources`: a `work` from `works.json` and a `ref` within it.
- `locations` (optional): map points in order, each a `place` id from `places.json` and a `certainty`. `known` means the sources name the place and its site is established, `traditional` means the site rests on tradition or is disputed, and `approximate` means the point stands for a wider area. Leave `locations` out when there is no real basis for a point.
- `route` (optional): `true` when the locations are stops in travel order. Otherwise several locations are separate points.
- `place` (optional): the place as readers see it in text.
- `note` (optional): anything a reader should know about the date or source.

## People and journeys

A person has an `id`, `name`, `group`, `summary`, `traditions` and a `sequence` that orders the list.

- `people`: ids of everyone who made the journey. List a shared journey once.
- `basis`: how the journey is known. `scripture` is told in the tradition's scripture, `early` is first recorded within about three centuries of it (for the apostles, up to Eusebius around AD 325), and `later` is first recorded after that. In China, `scripture` means the classics or sutras of the person's own tradition, such as the Analects for Confucius, and the great histories count as `early` or `later`. Keep these apart: never mix a stop from later tradition into a `scripture` journey.
- `date`: as for events, but never `undated`. When the source gives no date it is the widest likely range, and the `note` says so.
- `sequence`: order in the story, which puts one person's journeys in order.
- `stops`: places in travel order. A journey with one stop records where someone stayed or died.
- `event` (optional): the event that tells the same story.
- `conflictsWith` (optional): ids of journeys that give a different account of the same years. Each lists the other.
- `note` (optional): anything a reader should know about the sources or doubts.

Each stop has a `summary` and `sources`, and:

- `place` and `certainty`: as for event locations. This is how sure the site is on the map. `basis` tells how well attested the journey is.
- `by` (optional): `land` or `sea`, how they reached this stop, when the source or the map makes it clear.
- `date` (optional): when it differs from the journey's, and always inside it.
- `event` (optional): the event that happened there.
- `assumed` (optional): `true` when the source does not state the stop and it only gives the line somewhere to start. It has no sources.

Lines between stops show their order. They are not the roads or sea lanes people took.

## Where map points come from

Some points are taken from, and most of the biblical ones were compared with, the [OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates were rounded. The site must credit it.

[Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata) was used only for comparison. It is licensed under CC BY-SA 4.0, so do not copy its data into these files: adapted data has to be shared on the same terms. If any is ever added, keep it in its own file with its licence.

Most points in China and on the routes from it were compared with [Wikidata](https://www.wikidata.org/) (CC0), Wikipedia or GeoNames, and many archaeological and temple sites are taken from Wikidata, rounded. For towns, the reference is the modern place.

These points stand for wide areas or uncertain sites and have no reference behind them: `jericho-road`, `gaza-road`, `desert-of-sin`, `plains-of-moab`, `scythia`, `modein`, `sainte-baume`, `fenyin`, `mount-baizhang`, `chongyang-palace`, `lanling`, `java` and `hindu-kush-camp`.

To add a religion, add it to `traditions.json`, add its eras, regions and works, and create its events file. Its people need a group in `people-groups.json` and a journeys file.

Run `node scripts/timeline.mjs` after any change. It checks the data and rebuilds the readable lists in `docs/`.
