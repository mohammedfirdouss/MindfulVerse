import { loadAyahsByKeys, loadSimilarVerses } from "@mindfulverse/core/data";
import { markShared, similarTo } from "@mindfulverse/core/similar";
import type { ArabicPart } from "@mindfulverse/core/similar";
import { TRANSLATION_CREDIT } from "@mindfulverse/core/translation";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { ClothMark } from "../components/Adire";

import "./front.css";

const TITLE = "MindfulVerse: sit with one surah, live what it says";
const DESCRIPTION =
  "Ponder a surah verse by verse with Ibn Kathir. Write what it says to you and one thing you will do. A week later, MindfulVerse asks if you did it. Free, no ads, works offline.";

// The pair shown under "See verses worded alike".
const SIMILAR_FROM = "1:2";
const SIMILAR_VERSE = "37:182";

const KHATM_DAYS = [1, 2, 3, 4, 5, 6, 7];
const KHATM_TODAY = 3;
const CIRCLE_READERS = [true, true, true, false, false];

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

function DiamondIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 10 10">
      <path d="M5 1.2 8.8 5 5 8.8 1.2 5Z" fill="currentColor" />
    </svg>
  );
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

export default function FrontPage({ onEnter }: { onEnter: () => void }) {
  usePageMeta();
  return (
    <main className="front" id="main-content">
      <div className="front-band" aria-hidden="true" />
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
            <p className="front-tag">
              <DiamondIcon />
              New for Ramadan: a 7-day Khatm plan
            </p>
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
              <Link to="/" className="btn front-btn" onClick={onEnter}>
                Start reading
              </Link>
              <Link to="/circles" className="btn secondary front-btn">
                Start a circle
              </Link>
            </div>
            <ul className="front-facts">
              <li>
                <b>Free.</b> No ads.
              </li>
              <li>Every word from a real source.</li>
              <li>Web and Android.</li>
            </ul>
          </div>
        </div>

        <div className="front-cloth">
          <ClothMark />
          <figure className="front-stage">
            <div className="front-phone">
              <picture>
                <source srcSet="/front/home.avif" type="image/avif" />
                <source srcSet="/front/home.webp" type="image/webp" />
                <img
                  src="/front/home.png"
                  width={640}
                  height={1385}
                  alt="The MindfulVerse Home screen: begin with a surah, the Khatm plan and today’s verse."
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
        <p className="front-more-sub">All free, on the web and Android.</p>
        <div className="front-cols">
          <article>
            <div className="front-pic" aria-hidden="true">
              <div className="front-circle">
                <p className="front-circle-k">Your circle is reading</p>
                <p className="front-circle-name">Al-Kahf</p>
                <p className="front-circle-s">This week: verses 1 to 10</p>
                <div className="front-circle-who">
                  {CIRCLE_READERS.map((done, i) => (
                    // oxlint-disable-next-line no-array-index-key -- a fixed row
                    <i key={i} className={done ? "on" : undefined} />
                  ))}
                </div>
              </div>
            </div>
            <h3>Read together in a circle</h3>
            <p>
              Pick a surah and share the link. Each of you reflects in your own
              words.
            </p>
          </article>
          <article>
            <div className="front-pic" aria-hidden="true">
              <div className="front-days">
                <p>Day 3 of 7. Today: manzil 3</p>
                <div className="front-days-row">
                  {KHATM_DAYS.map((n) => {
                    let state = "";
                    if (n < KHATM_TODAY) {
                      state = "on";
                    } else if (n === KHATM_TODAY) {
                      state = "today";
                    }
                    return (
                      <span key={n} className={state || undefined}>
                        <em>{n}</em>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
            <h3>Finish the Qur’an this Ramadan</h3>
            <p>
              30 days, a juz a day. Or 7 days, a manzil a day. Tap Done when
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
