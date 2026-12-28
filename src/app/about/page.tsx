import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./about.module.css";

export const metadata: Metadata = {
  title: "Credits, terms and privacy – History of the World",
  description: "Who made History of the World, the sources it uses, the terms for using it, and what happens to visitors' information.",
};

// Everything here has to match what the site does. Check it again when adding a host, analytics, accounts or forms.
const UPDATED = "28 December 2026";
const OWNER = "Kinetic Dragon";
const EMAIL = "hotw@kineticdragon.co.za";

const CC_BY = <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>;
const CC_BY_SA = <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>;

interface Credit {
  name: string;
  url: string;
  licence?: ReactNode;
  use: string;
}

const PLACE_CREDITS: Credit[] = [
  {
    name: "OpenBible.info Bible Geocoding Data",
    url: "https://github.com/openbibleinfo/Bible-Geocoding-Data",
    licence: CC_BY,
    use: "Some of our map points come from this data, and most biblical points were checked against it. We chose which coordinates to use and rounded them.",
  },
  {
    name: "Wikipedia",
    url: "https://en.wikipedia.org/",
    licence: CC_BY_SA,
    use: "Some map points come from its articles, rounded. It was also used to research later traditions about the journeys, and to check dates and facts in the later timelines. None of its text is copied.",
  },
  {
    name: "Wikidata",
    url: "https://www.wikidata.org/",
    licence: <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>,
    use: "Many map points come from this data, rounded, and most others in China, Korea, Japan and India were compared with it.",
  },
  {
    name: "GeoNames",
    url: "https://www.geonames.org/",
    licence: <a href="https://www.geonames.org/export/">Creative Commons Attribution</a>,
    use: "Used to check the positions of modern cities.",
  },
  {
    name: "Theographic Bible Metadata",
    url: "https://github.com/robertrouse/theographic-bible-metadata",
    licence: CC_BY_SA,
    use: "Used for comparison only. Nothing is copied from it.",
  },
];

const TEXT_CREDITS: Credit[] = [
  {
    name: "World English Bible",
    url: "https://worldenglish.bible/",
    licence: "Public domain",
    use: "Used to check the Bible references for the journeys. It is not quoted.",
  },
  {
    name: "Bible Passage Reference Parser, by Stephen Smith",
    url: "https://github.com/openbibleinfo/Bible-Passage-Reference-Parser",
    licence: "MIT licence",
    use: "Used to check that the Bible references for the events exist.",
  },
  {
    name: "Open Scriptures Hebrew Bible",
    url: "https://github.com/openscriptures/morphhb",
    licence: CC_BY,
    use: "Used to check that the Hebrew Bible references for Judaism exist in Jewish chapter and verse numbering. It is not quoted.",
  },
  {
    name: "Sefaria",
    url: "https://www.sefaria.org/",
    use: "Its English Talmud was used to check the Talmud references for Judaism. It is not quoted.",
  },
  {
    name: "Quran JSON 3.1.2, by Risan Bagja Pradana",
    url: "https://www.npmjs.com/package/quran-json",
    licence: CC_BY,
    use: "Used to check the Qur'an references. It is not quoted.",
  },
  {
    name: "Hadith API, by Fawaz Ahmed",
    url: "https://github.com/fawazahmed0/hadith-api",
    licence: "The Unlicense",
    use: "Used to check the hadith references. It is not quoted.",
  },
];

const HISTORY_CREDITS: Credit[] = [
  {
    name: "Stanford Encyclopedia of Philosophy",
    url: "https://plato.stanford.edu/",
    use: "Used to check facts about Chinese thinkers. It is not quoted.",
  },
  {
    name: "A Record of Buddhistic Kingdoms, by Faxian, translated by James Legge",
    url: "https://www.gutenberg.org/ebooks/2124",
    licence: "Public domain in the United States",
    use: "Used to check part of Faxian's journey. It is not quoted.",
  },
  {
    name: "Pew Research Center, 2025 report on Buddhist population change",
    url: "https://www.pewresearch.org/",
    use: "Used for the number of Buddhists in 2010 and 2020. It is not quoted.",
  },
  {
    name: "Office of the Dalai Lama, statement of 2 July 2025",
    url: "https://www.dalailama.com/",
    use: "Used for the event about the Dalai Lama's succession. It is not quoted.",
  },
  {
    name: "National Museum of Denmark",
    url: "https://en.natmus.dk/historical-knowledge/denmark/prehistoric-period-until-1050-ad/the-viking-age/religion-magic-death-and-rituals/human-sacrifices/",
    use: "Used to check the Viking Age finds at Trelleborg. It is not quoted.",
  },
  {
    name: "Medievalists.net, on Hofstaðir in Iceland",
    url: "https://www.medievalists.net/2010/03/bloody-slaughter-ritual-decapitation-and-display-at-the-viking-settlement-of-hofsta%C3%B0ir-iceland/",
    use: "Used to check the cattle sacrifices at Hofstaðir. It is not quoted.",
  },
  {
    name: "John Monfasani, “Pletho's date of death and the burning of his Laws”",
    url: "https://doi.org/10.1515/BYZS.2005.459",
    use: "Its abstract was used to check when Plethon died. It is not quoted.",
  },
];

const SITE_CREDITS: Credit[] = [
  {
    name: "Mapbox",
    url: "https://www.mapbox.com/about/maps",
    use: "Provides the map and the software that draws it.",
  },
  {
    name: "OpenStreetMap contributors",
    url: "https://www.openstreetmap.org/copyright",
    licence: "Open Database Licence",
    use: "Provide data used in the Mapbox map.",
  },
  {
    name: "Alegreya and Alegreya Sans, by Juan Pablo del Peral",
    url: "https://fonts.google.com/specimen/Alegreya",
    licence: "SIL Open Font Licence",
    use: "The typefaces used on this site.",
  },
];

function Credits({ items }: { items: Credit[] }) {
  return (
    <ul className={styles.credits}>
      {items.map(({ name, url, licence, use }) => (
        <li key={name}>
          <a href={url}><strong>{name}</strong></a>
          {licence && <span className={styles.licence}>{licence}</span>}
          <p>{use}</p>
        </li>
      ))}
    </ul>
  );
}

const Contact = () => <a href={`mailto:${EMAIL}`}>{EMAIL}</a>;

export default function About() {
  return (
    <main className={styles.page}>
      <article>
        <p><Link href="/">Back to the timeline</Link></p>
        <h1>Credits, terms and privacy</h1>
        <p>
          History of the World is owned and run by {OWNER}. Write to <Contact /> with any question or correction.
        </p>
        <p className={styles.updated}>Last updated {UPDATED}</p>

        <section id="credits">
          <h2>Credits</h2>
          <h3>Places and journeys</h3>
          <Credits items={PLACE_CREDITS} />
          <h3>Scripture references</h3>
          <p>
            Bible references follow the numbering of the New American Bible, Revised Edition. Under Judaism they follow Jewish editions of the
            Hebrew Bible. Neither text is quoted.
          </p>
          <Credits items={TEXT_CREDITS} />
          <h3>History</h3>
          <Credits items={HISTORY_CREDITS} />
          <h3>Map and typefaces</h3>
          <Credits items={SITE_CREDITS} />
          <h3>How the content was made</h3>
          <p>
            The events, summaries, dates and journeys were written with the help of AI. The works listed as sources for an
            event are there so that you can read further. The event text has not been checked against them.
            Please tell us if you find a mistake.
          </p>
        </section>

        <section id="terms">
          <h2>Terms and conditions</h2>
          <p>By using this site you agree to these terms. If you do not agree with them, please do not use it.</p>
          <h3>What the site is for</h3>
          <p>
            The site is for general interest and learning. It presents what religious traditions say about their own past,
            alongside dates and places that are often approximate, traditional or disputed. Showing a belief or a journey
            here does not claim that it happened, and is not meant to favour or criticise any religion.
          </p>
          <h3>Accuracy</h3>
          <p>
            We try to be accurate and to show where there is doubt, but we cannot promise that everything is correct,
            complete or up to date. Please check important facts elsewhere before relying on them.
          </p>
          <h3>Using our content</h3>
          <p>
            You are welcome to link to any page and to quote short passages if you credit History of the World. Please ask
            us before copying more than that. The sources, map and typefaces credited above belong to their owners and
            keep their own licences.
          </p>
          <h3>Fair use of the site</h3>
          <p>Please do not try to break, overload or gain unauthorised access to the site, or use it for anything unlawful.</p>
          <h3>Other websites</h3>
          <p>We link to websites that we do not run, and we are not responsible for what is on them.</p>
          <h3>Responsibility</h3>
          <p>
            The site is free and is provided as it is. As far as the law allows, {OWNER} is not responsible for loss that
            comes from using it or from being unable to use it. Nothing here limits rights that the law does not allow
            to be limited.
          </p>
          <h3>Changes</h3>
          <p>We may change the site or these terms. The date at the top of this page shows when they last changed.</p>
        </section>

        <section id="privacy">
          <h2>Privacy</h2>
          <p>
            {OWNER} is responsible for personal information collected through this site. The site has no accounts, forms,
            advertising or analytics, and sets no cookies. What you search for and choose stays in your browser and is
            not sent to us. The religions you choose to show are saved there for your next visit, until you clear this
            site&apos;s data.
          </p>
          <h3>When you open the map</h3>
          <p>
            The map comes from Mapbox, a company in the United States. Your browser connects to Mapbox only when you open
            the map. Mapbox then receives:
          </p>
          <ul>
            <li>your IP address, which it says it keeps for 30 days</li>
            <li>details of your browser and device, and the address of this site</li>
            <li>which parts of the map you look at, and when</li>
            <li>a random number that counts map visits</li>
          </ul>
          <p>
            Mapbox uses these to provide the map, for billing and for security. The random number is saved in your browser
            and replaced when you open the map more than a day later. Pieces of the map are also saved in your browser so
            that it loads faster. Clearing this site&apos;s data in your browser removes both. The site never asks for your
            location.
          </p>
          <p>
            See <a href="https://www.mapbox.com/legal/privacy#product-privacy-policy">Mapbox&apos;s privacy policy</a>. If
            you would rather not connect to Mapbox, the timeline and list have the same events without the map.
          </p>
          <h3>When you visit any page</h3>
          <p>
            The company that hosts the site receives your IP address and browser details, because it needs them to send you
            the page and keep the site secure. <mark>Hosting company, and how long it keeps this, to be added before launch.</mark>
          </p>
          <h3>When you write to us</h3>
          <p>
            We use your email address and message to reply, and keep them only for as long as we need them for that. You
            do not have to give us any information to use the site.
          </p>
          <h3>Your rights</h3>
          <p>
            You can ask what information we hold about you, and ask us to correct or delete it, by writing to <Contact />.
            If you are not happy with our answer, you can complain to the data protection regulator where you live. In
            South Africa, that is the <a href="https://inforegulator.org.za/">Information Regulator</a>.
          </p>
        </section>
      </article>
    </main>
  );
}
