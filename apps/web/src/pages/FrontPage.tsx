import { loadAyahsByKeys, loadSimilarVerses } from "@mindfulverse/core/data";
import { markShared, similarTo } from "@mindfulverse/core/similar";
import type { ArabicPart } from "@mindfulverse/core/similar";
import { TRANSLATION_CREDIT } from "@mindfulverse/core/translation";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ClothMark } from "../components/Adire";
import Cartouche from "../components/Cartouche";
import { StarMark, StarPattern } from "../components/Star";
import { AppleLogo, GooglePlayLogo } from "../components/StoreLogos";

import "./front.css";

const TITLE = "MindfulVerse: sit with one surah, live what it says";
const DESCRIPTION =
  "Ponder a surah verse by verse with Ibn Kathir. Write what it says to you and one thing you will do. A week later, MindfulVerse asks if you did it. Free, no ads, works offline.";

// The pair shown under "See verses worded alike".
const SIMILAR_FROM = "1:2";
const SIMILAR_VERSE = "37:182";

const KHATM_DAYS = [1, 2, 3, 4, 5, 6, 7];
const KHATM_TODAY = 3;

/** The stars beside the phone: strongest at the top right, gone where the
 *  words are. */
const fade = (column: number, row: number) =>
  Math.max(0, Math.min(1, (column + 1) / 7 - row / 9));

function dayTone(n: number) {
  if (n === KHATM_TODAY) {
    return "today";
  }
  return n < KHATM_TODAY ? "done" : "todo";
}

function usePageMeta() {
  useEffect(() => {
    const meta = document.querySelector('meta[name="description"]');
    const before = {
      description: meta?.getAttribute("content"),
      title: document.title,
    };
    document.title = TITLE;
    meta?.setAttribute("content", DESCRIPTION);
    return () => {
      document.title = before.title;
      if (before.description) {
        meta?.setAttribute("content", before.description);
      }
    };
  }, []);
}

interface Worded {
  parts: (ArabicPart & { at: number })[];
  translation: string;
}

/** 37:182 from the app's own data, with the words it shares with 1:2 marked. */
function useWordedAlike(): Worded | null {
  const [worded, setWorded] = useState<Worded | null>(null);
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const [similar, [ayah]] = await Promise.all([
          loadSimilarVerses(),
          loadAyahsByKeys([SIMILAR_VERSE]),
        ]);
        const match = similarTo(similar, SIMILAR_FROM).find(
          (m) => m.verseKey === SIMILAR_VERSE
        );
        if (live && ayah && match) {
          let at = 0;
          const parts = markShared(ayah.arabic, match.shared).map((part) => {
            const keyed = { ...part, at };
            at += part.text.length;
            return keyed;
          });
          setWorded({
            parts,
            translation: ayah.translation,
          });
        }
      } catch {
        /* offline before the data was ever fetched: the card shows its reference */
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, []);
  return worded;
}

function SimilarPicture() {
  const worded = useWordedAlike();
  return (
    <div className="front-similar">
      {worded ? (
        <>
          <p className="front-similar-ar" lang="ar" dir="rtl">
            {worded.parts.map((part) =>
              part.shared ? <mark key={part.at}>{part.text}</mark> : part.text
            )}
          </p>
          <p className="front-similar-tr">{worded.translation}</p>
        </>
      ) : null}
      <p className="front-similar-ref">
        As-Saffat 37:182, worded like Al-Fatihah 1:2
      </p>
    </div>
  );
}

export default function FrontPage() {
  usePageMeta();
  return (
    <main className="front" id="main-content">
      <div className="front-hero">
        <div className="front-copy">
          <header className="front-nav">
            <div className="front-logo">
              <ClothMark />
              MindfulVerse
            </div>
            <nav aria-label="Main">
              <ul className="front-links">
                <li>
                  <Link to="/read">Read</Link>
                </li>
                <li>
                  <Link to="/circles">Circles</Link>
                </li>
                <li>
                  <Link to="/khatm">Khatm plan</Link>
                </li>
                <li>
                  <Link to="/account">Sign in</Link>
                </li>
              </ul>
            </nav>
          </header>

          <div className="front-main">
            <p className="front-tag">New for Ramadan: a 7-day Khatm plan</p>
            <h1>
              Sit with one surah.
              <br />
              Live what it says.
            </h1>
            <p className="front-lead">
              Ponder it verse by verse with Ibn Kathir. Write what it says to
              you and one thing you will do. A week later, MindfulVerse asks if
              you did it.
            </p>
            <div className="front-actions">
              <Cartouche to="/">Start reading</Cartouche>
              <Cartouche second to="/circles">
                Start a circle
              </Cartouche>
            </div>
            <ul className="front-facts">
              <li>
                <b>Free.</b> No ads.
              </li>
              <li>Every word from a real source.</li>
            </ul>
            <div className="front-stores">
              <p id="front-stores">Coming soon to</p>
              <ul aria-labelledby="front-stores">
                <li>
                  <GooglePlayLogo />
                  Google Play
                </li>
                <li>
                  <AppleLogo />
                  App Store
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="front-side">
          <StarPattern
            className="front-stars"
            columns={8}
            rows={9}
            opacity={fade}
          />
          <figure className="front-stage">
            <div className="front-phone">
              <picture>
                <source srcSet="/front/home.webp" type="image/webp" />
                <img
                  src="/front/home.png"
                  width={640}
                  height={1385}
                  alt="The MindfulVerse Home screen: days of returning as stars, your surah and today’s verse."
                />
              </picture>
            </div>
            <div className="front-ask" aria-hidden="true">
              <p className="front-ask-k">A week on</p>
              <p className="front-ask-h">Ash-Sharh 94:5</p>
              <p className="front-ask-q">
                You wrote: “Pray two rak’ahs before I open my inbox.”
              </p>
              <p className="front-ask-h2">Did you do it?</p>
              <div className="front-ask-row">
                <span className="on">Yes</span>
                <span>Partly</span>
                <span>Not yet</span>
              </div>
            </div>
          </figure>
        </div>
      </div>

      <section className="front-more" aria-labelledby="front-more-title">
        <h2 id="front-more-title">More ways to stay with the Qur’an</h2>
        <p className="front-more-sub">All free.</p>
        <div className="front-cols">
          <article>
            <div className="front-pic" aria-hidden="true">
              <div className="front-circle">
                <StarMark n={18} tone="today" size={56} />
                <div>
                  <p className="front-small">Your circle is reading</p>
                  <p className="front-circle-name">Al-Kahf</p>
                  <p className="front-small">This week: verses 1 to 10</p>
                </div>
              </div>
              <p className="front-small">6 reading, 4 reflected this week.</p>
            </div>
            <h3>Read together in a circle</h3>
            <p>
              Pick a surah and share the link. Each of you reflects in your own
              words.
            </p>
          </article>
          <article>
            <div className="front-pic" aria-hidden="true">
              <p className="front-day">Day 3 of 7. Today: manzil 3</p>
              <div className="front-days">
                {KHATM_DAYS.map((n) => (
                  <StarMark key={n} n={n} tone={dayTone(n)} />
                ))}
              </div>
            </div>
            <h3>Finish the Qur’an this Ramadan</h3>
            <p>
              30 days, a juz a day. Or 7 days, a manzil a day. Mark it done when
              you’ve read it.
            </p>
          </article>
          <article>
            <div className="front-pic">
              <SimilarPicture />
            </div>
            <h3>See verses worded alike</h3>
            <p>
              On any verse, see others worded almost the same, with the shared
              words marked.
            </p>
          </article>
        </div>
        <p className="front-credit">{TRANSLATION_CREDIT}</p>
      </section>
    </main>
  );
}
