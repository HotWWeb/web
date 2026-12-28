# Timeline data

| File | Holds |
| --- | --- |
| `events/<tradition>.json` | Events, one file per tradition that introduces them |
| `traditions.json` | Religions and beliefs, in the order of their bands. Those marked `shownFirst` are what a new visitor sees |
| `eras.json` | Eras, each belonging to one tradition |
| `regions.json` | Broad regions for filtering |
| `places.json` | Map points: WGS84 `lat` and `lng` in decimal degrees |
| `works.json` | Texts that events and journeys cite, scripture or otherwise |
| `people.json` | People whose journeys are plotted |
| `people-groups.json` | Headings that people are listed under, each belonging to one tradition |
| `journeys/<tradition>.json` | Journeys, one file per tradition that introduces them |
| `readings/<tradition>.json` | How a tradition tells events, people and journeys that another tradition introduced |
| `links.json` | Traditions whose closed bands run along one line for a time. A tradition can be listed with more than one other: its line joins the first that is next to it on the timeline |

## Event fields

- `kind`: `point` for something that happened at one time, `span` for something that lasted, such as a reign or dynasty.
- `date.precision`: `exact`, `approximate`, `traditional` (rests on scripture or religious tradition, without firm outside evidence) or `undated`.
- `date.start` and `date.end`: years, negative for BC. There is no year 0. For a `span` they are its beginning and end. For a `point` they are the earliest and latest likely year, and are equal when there is only one. Undated events have neither.
- `sequence`: order in the story within one tradition, which places undated events and settles ties. Steps of 10 leave room for additions. From AD 100 it follows the year, as described under Readings.
- `traditions`: every tradition the event belongs to. List a shared event once and add the other tradition's id.
- `sources`: a `work` from `works.json` and a `ref` within it.
- `locations` (optional): map points in order, each a `place` id from `places.json` and a `certainty`. `known` means the sources name the place and its site is established, `traditional` means the site rests on tradition or is disputed, and `approximate` means the point stands for a wider area. Leave `locations` out when there is no real basis for a point.
- `route` (optional): `true` when the locations are stops in travel order. Otherwise several locations are separate points.
- `place` (optional): the place as readers see it in text.
- `note` (optional): anything a reader should know about the date or source.

## Readings: sharing an event between traditions

An event has one era, and its wording and sources come from the tradition that introduced it. A second tradition adds its id to the event's `traditions` and says how it sees the event in its own readings file. Dates and map points are shared, and are never changed by a reading.

The file holds three lists, `events`, `people` and `journeys`:

- An event reading has `event` (the event's id) and `era` (one of this tradition's eras). It may also have `title`, `summary`, `note`, `place`, `sources` and `sequence`, each used in place of the event's own.
- A person reading has `person` and `group` (one of this tradition's groups), and may have `name`, `summary` and `sequence`.
- A journey reading has `journey`, and may have `title`, `summary` and `note`. It is needed only when the wording changes.
- `"note": null` leaves out the shared note.

The file may also have `works`, which swaps one cited work for another everywhere in this tradition. For example, `{"bible": "hebrew-bible"}` makes shared events and journeys cite the Hebrew Bible. Use it only when every reference that is swapped has the same numbering in both. Protestant Christianity corrects the events whose numbering differs. A few stops on journeys cannot be corrected this way, and the name of its Bible says so.

For events from AD 100 on, `sequence` is 10000 plus 10 times the start year, plus 1 to 9 to order events within a year. Earlier events stay below 10000. Shared events then fall in the right order in every tradition that follows this, and a reading needs its own `sequence` only where one does not.

## People and journeys

A person has an `id`, `name`, `group`, `summary`, `traditions` and a `sequence` that orders the list.

- `people`: ids of everyone who made the journey. List a shared journey once.
- `basis`: how the journey is known. `scripture` is told in the tradition's scripture, `early` is first recorded within about three centuries of it (for the apostles, up to Eusebius around AD 325), and `later` is first recorded after that. In Islam, `scripture` means the Qur'an, and hadith and the early lives of Muhammad count as `early` or `later`. In China, `scripture` means the classics or sutras of the person's own tradition, such as the Analects for Confucius, and the great histories count as `early` or `later`. In Buddhism, `scripture` means the early discourses and monastic rules, and the chronicles of Sri Lanka count as `later`. In Hinduism, `scripture` means the Vedas, epics and Puranas, whose dates here are those of tradition, and the lives of saints count as `early` or `later`. Greek and Norse religion had no scripture, so their journeys are only `early` or `later`. The same goes for Egypt and Mesopotamia, where royal inscriptions and temple records count as `early`. For Zoroastrianism no journey is marked `scripture`, because the Avesta tells of none. Those of legendary heroes, such as Odysseus, are `later` with a `traditional` date and a note that says they are legend. In Korea no journey counts as `scripture`. In Japan `scripture` means the Kojiki and Nihon shoki, for the legends they tell. In India `scripture` means the canon of the person's own tradition, such as the Kalpa Sutra for Mahavira, and the janamsakhis count as `later`. In Jainism `scripture` means the Shvetambara canon, and the Puranas and lives written later count as `later`. No Sikh journey is marked `scripture`, because the Guru Granth Sahib is a book of hymns and tells of none. Greek, Norse and Roman religion had no scripture, so their journeys are only `early` or `later`. Those of legendary heroes, such as Odysseus and Aeneas, are `later` with a `traditional` date and a note that says they are legend. In the Americas, Africa, Australia and the Pacific no journey counts as `scripture`. Inscriptions, painted books and accounts written within about three centuries count as `early`, and journeys known only from legend are `later` with a `traditional` date. Orthodox and Protestant Christianity follow the same rule as Catholicism: `scripture` means the Bible, and everyone after it is `early` or `later`. Keep these apart: never mix a stop from later tradition into a `scripture` journey.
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

## Beginnings

A tradition's `beginning` in `traditions.json` is the id of the event that tells how it sees the beginning of the world. Every band shows it as "Dawn of time", at the same place. It must be an undated `point` event and come first in the tradition's story order. Leave it out if the tradition has no such story, and never invent one. A view that there was no beginning counts, as in Buddhism.

The undated events that come before a tradition's first date share one stretch of the timeline with those of every other tradition, before the earliest year. All start at the same point and move on one step at a time in story order, and a story several traditions tell is at the same place in each. No tradition is drawn ahead of another unless a date puts it there.

## Links

A link joins a tradition's closed band to its neighbour's line from the beginning until they part. It is for a story both tell, not for a meeting such as a war or a mission.

- `tradition` and `with`: the tradition that branches off, and the one it runs along with. They must be next to each other in `traditions.json`, or the link is not drawn.
- `until`: the last event of the shared stretch. It must be a `point` event told by both.
- `mutual` (optional): `true` when neither broke away from the other. The shared line then runs between the two bands and both curve away from it.
- `label`: a few words shown in the empty part of the band. `note`: one or two sentences shown when it is pointed at.
- `certainty`: `accepted` if historians broadly agree, `debated` if they do not.
- `sources`: as for events.

## Dates before 1000 BC

Egypt follows the dates in *The Oxford History of Ancient Egypt*, edited by Ian Shaw. Mesopotamia follows the Middle Chronology, in which Hammurabi reigns from 1792 to 1750 BC. Use the same systems for any addition, so that events shared between traditions stay in step.

## Dates before 8000 BC

Give things from the deep past, such as early rock art and burials, an `approximate` date as wide as the likely range, with the age in the summary. The timeline squeezes the years before 3500 BC, and squeezes those before 10,000 BC much more, so a few very old events do not stretch it.

## Bands that hold many peoples

`north-america`, `africa`, `aboriginal-australia` and `pacific` are named for a region because they hold many separate peoples. Every entry in them names the people whose belief it is, and their `beginning` says that there are many beginnings. Never write as if they were one religion. Use only stories and ceremonies that the people themselves or published sources have shared openly, and leave out what is secret or restricted.

## Where map points come from

Some points are taken from, and most of the biblical ones were compared with, the [OpenBible.info Bible Geocoding Data](https://github.com/openbibleinfo/Bible-Geocoding-Data), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Coordinates were rounded. The site must credit it.

[Theographic Bible Metadata](https://github.com/robertrouse/theographic-bible-metadata) was used only for comparison. It is licensed under CC BY-SA 4.0, so do not copy its data into these files: adapted data has to be shared on the same terms. If any is ever added, keep it in its own file with its licence.

Most points in China and on the routes from it were compared with [Wikidata](https://www.wikidata.org/) (CC0), Wikipedia or GeoNames, and many archaeological and temple sites are taken from Wikidata, rounded. For towns, the reference is the modern place.

Points added for Catholicism after AD 100 come from Wikidata, rounded. `great-moravia` and `mincio` stand for wider areas.

Most points for Buddhism are taken from Wikidata, or from Wikipedia where Wikidata has none, rounded. `sri-ksetra` comes from the UNESCO World Heritage List. `pava` is placed at Fazilnagar from general knowledge, because the point given by Wikipedia and Wikidata falls at Kushinagar instead.

The points for Islam are taken from [Wikidata](https://www.wikidata.org/) (CC0), or from Wikipedia or GeoNames coordinates where Wikidata had none, and rounded. A town is often marked by its main mosque, shrine or monument.

Points for Greek and Norse religion are taken from Wikidata or Wikipedia, rounded. Sites of legend, such as those of the Odyssey, are the places that later tradition chose. `hofstadir`, `trendgarden`, `taygetus` and `svolder` use a nearby or wider place.

Most points added for Judaism are taken from Wikidata, rounded. `betar`, `usha`, `tudela` and `khmelnytskyi` come from Wikipedia. `tluste` has no reference behind it, and `gaza-border`, `sinai-peninsula` and `golan-heights` stand for wide areas.

Points for Korea were compared with Wikidata, rounded. `buyeo-state` stands for a kingdom whose centre is debated, `salsu` for a river, and `gobu` and `jolbon` for the area around them.

Points for Japan were compared with Wikidata, rounded. `awaji`, `takachiho`, `okayama`, `lake-biwa`, `saku` and `sakurai` stand for wider areas, and `edo` stands for Tokyo in every age.

Points for India were compared with Wikidata, rounded. `punjab`, `bengal`, `mithila`, `noakhali` and `jhelum` stand for wider areas.

Most points added for Hinduism were compared with Wikidata or Wikipedia, and corrected where they differed. Sites of the epics are the places that later tradition chose. `muara-kaman`, `my-son`, `loj`, `kamyaka` and `champaranya` need a second check, and `lanka` stands for all of Sri Lanka.

Most points for Egypt and Mesopotamia are taken from Wikidata, rounded. `el-bersha` and `sebennytos` come from Wikipedia. `philae`, `dendera`, `arbela`, `bahrain-island` and `akkad` have no reference behind them, and the site of Akkad is unknown. `kerma` stands for the land of Yam, `mount-lebanon` for the Cedar Forest and `bahrain-island` for Dilmun.

Points added for Zoroastrianism are taken from Wikidata, rounded. `mumbai` and `malabar-hill` are from general knowledge. `sanjan` is the railway station of the modern town, and `hulwan`, `avarayr`, `bahrot` and `istakhr` mark sites whose exact extent is uncertain.

Most points added for Jainism and Sikhism were compared with Wikidata, rounded. These have no reference behind them: `rijuvalika`, `vadner`, `vemulavada`, `malhargarh`, `kelwa`, `yarnal`, `songadh`, `ladnun`, `khambhat`, `gandhar`, `bagri-nagar`, `kunthalgiri` and `gangashahar` for Jainism, and `dina`, `kup`, `bhaini-sahib`, `saragarhi` and `panjokhra` for Sikhism. The sites of `rijuvalika`, `vadner` and `yarnal` are uncertain, `kahnuwan` stands for marshes and `air-india-memorial` for a place at sea.

Points for Roman religion are taken from Wikidata, or from Wikipedia where Wikidata has none, rounded. Rome has many separate points, so that temples on different hills show apart. `palestrina`, `alban-mount` and `campus-martius` have no reference behind them. `lake-regillus`, `falesia` and `barbagia` stand for uncertain or wider sites, and `ara-pacis` is where the altar stands today.

Most points for Orthodox and Protestant Christianity are taken from Wikipedia, rounded. `philadelphia`, `fontainebleau`, `low-hampton`, `whitechapel`, `zion-city-moria`, `flossenburg`, `birmingham-alabama`, `rostov`, `irkutsk`, `anapa`, `nimbschen` and `chitambo` are from general knowledge. `tegulet` uses Debre Berhan, `kolkondas` the monastery of Ardenica, `mudnabati` Bamangola, `linyanti` Sangwali, `osogun` Iseyin and `fener` Saint George's Cathedral, each a nearby place. `lake-peipus` and `saint-thomas` stand for wider areas.

Most points added for the Americas, Africa, Australia and the Pacific are taken from Wikidata, rounded. Points without a Wikidata entry come from Wikipedia. These have no close reference behind them or stand for wider areas, and need a second check: `ambum`, `apy-lands`, `arnhem-land`, `balsas-valley`, `cisteil`, `coatepec`, `culhuacan`, `dinetah`, `drauniivi`, `gxarha`, `huarochiri`, `isseke`, `kamberg`, `kaphirintiwa`, `madda-walabu`, `mahaiatea`, `mount-kibangu`, `mushenge`, `ngarambe`, `ngundeng-mound`, `nhlangakazi`, `osoogun`, `pacaritambo`, `paxil`, `quiche-highlands`, `rio-vermelho`, `wahaula`, `wandjina-country`, `whareongaonga`. `paxil`, `coatepec`, `mexcaltitan`, `pacaritambo` and `mount-kibangu` are places of legend or stand for a wider area.

These points stand for wide areas or uncertain sites and have no reference behind them: `jericho-road`, `gaza-road`, `desert-of-sin`, `plains-of-moab`, `scythia`, `modein`, `sainte-baume`, `fenyin`, `mount-baizhang`, `chongyang-palace`, `lanling`, `java`, `hindu-kush-camp`, `sarai`, `hara`, `jambukola`, `chishan`, `hue`, `hudaybiyya` and `sifawa`.

To add a religion, add it to `traditions.json`, add its eras, regions and works, and create its events file. If it shares events with a religion already here, create its readings file too. Its people need a group in `people-groups.json` and a journeys file.

Run `node scripts/timeline.mjs` after any change. It checks the data and rebuilds the readable lists in `docs/`.
