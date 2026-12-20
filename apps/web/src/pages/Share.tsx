// The share kit: images, videos, messages, a poster and logos for people who want to tell others
// about MindfulVerse. Like the front page, it stands outside the app shell.
import { useEffect } from "react";
import { Link } from "react-router-dom";

import Cartouche from "../components/Cartouche";
import CopyButton from "../components/CopyButton";
import { StarPattern } from "../components/Star";

import "./share.css";

// Drawn by apps/promo/scripts/make-share-images.mjs.
const FLYERS = [
  { file: "read-a-surah-together", title: "Read a surah together" },
  {
    file: "finish-the-quran-this-ramadan",
    title: "Finish the Qur’an this Ramadan",
  },
  { file: "start-with-how-you-feel", title: "Start with how you feel" },
  { file: "write-it-then-live-it", title: "Write it. Then live it." },
  { file: "go-deeper-verse-by-verse", title: "Go deeper, verse by verse" },
  { file: "listen-to-the-quran", title: "Listen to the Qur’an" },
  { file: "come-back-to-your-words", title: "Come back to your words" },
  { file: "verses-worded-alike", title: "Verses worded alike" },
];

const VIDEOS = [
  {
    about: "Writing a reflection, finding it again and saving it as a PDF.",
    file: "video-write-it-keep-it",
    title: "Write it. Keep it.",
  },
  {
    about:
      "Listen, reflections from others, a 7-day Khatm plan and verses worded alike.",
    file: "video-four-new-things",
    title: "Four new things",
  },
];

const MESSAGES = [
  {
    text: "Let’s read a surah together this month. MindfulVerse gives us a few verses each week, and each of us reflects in our own words. It’s free, with no ads: https://mindfulverse.app/circles",
    title: "For a group",
  },
  {
    text: "Planning to finish the Qur’an this Ramadan? MindfulVerse can set out a daily portion for you and keep your place. It’s free, with no ads: https://mindfulverse.app/khatm",
    title: "For Ramadan",
  },
  {
    text: "Salaam! Try sitting with one verse today. MindfulVerse gives you a verse with its translation and commentary, and keeps what you write about it. It’s free, with no ads: https://mindfulverse.app",
    title: "For a friend",
  },
  {
    text: "Would you like to reflect more on the Qur’an you read? MindfulVerse takes you through a surah verse by verse, with Ibn Kathir’s commentary and a private journal. It’s free, with no ads: https://mindfulverse.app",
    title: "For a masjid",
  },
  {
    text: "Ten minutes between lectures? Sit with a short surah, one verse at a time, and write down what stays with you. MindfulVerse is free, with no ads: https://mindfulverse.app/sessions",
    title: "For students",
  },
];

const LOGOS = [
  { file: "mindfulverse-logo", title: "For light backgrounds" },
  {
    file: "mindfulverse-logo-for-dark-backgrounds",
    onDark: true,
    title: "For dark backgrounds",
  },
  { file: "mindfulverse-icon", title: "Icon only" },
];

/** Strongest at the top right, gone before the words. */
const fade = (column: number, row: number) =>
  Math.max(0, (column + 1) / 4 - row * 0.45);

export default function Share() {
  useEffect(() => {
    document.title = "Share MindfulVerse";
  }, []);

  return (
    <main className="share" id="main-content">
      <StarPattern
        className="share-stars"
        columns={4}
        rows={2}
        opacity={fade}
      />
      <header className="share-nav">
        <Link to="/welcome" className="share-logo">
          <img
            src="/share/mindfulverse-icon.png"
            alt=""
            width={32}
            height={32}
          />
          MindfulVerse
        </Link>
        <Link to="/">Open the app</Link>
      </header>

      <h1>Share MindfulVerse</h1>
      <p className="share-lead">
        For masjids, student groups and friends. Save an image or a video, copy
        a message and send it. Everything here is free to use.
      </p>

      <section aria-labelledby="share-images">
        <h2 id="share-images">Images</h2>
        <p className="share-sub">
          For WhatsApp and Instagram. The tall ones fill a Status or Story.
        </p>
        <ul className="share-flyers">
          {FLYERS.map(({ file, title }) => (
            <li key={file}>
              <img
                src={`/share/${file}-small.webp`}
                alt={title}
                width={640}
                height={800}
                loading="lazy"
              />
              <Cartouche
                second
                to={`/share/${file}.png`}
                download={`mindfulverse-${file}.png`}
                label={`Save image: ${title}`}
              >
                Save image
              </Cartouche>
              <a
                className="share-tall"
                href={`/share/${file}-tall.png`}
                download={`mindfulverse-${file}-tall.png`}
                aria-label={`Save tall image for Status: ${title}`}
              >
                Save for Status
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="share-videos">
        <h2 id="share-videos">Videos</h2>
        <p className="share-sub">
          For Status, Reels or a group. Soft background sound, no voice.
        </p>
        <ul className="share-videos">
          {VIDEOS.map(({ about, file, title }) => (
            <li key={file}>
              {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- nobody speaks in these; the words are on screen */}
              <video
                controls
                playsInline
                preload="none"
                poster={`/share/${file}-small.webp`}
                src={`/share/${file}.mp4`}
                aria-label={title}
                width={720}
                height={1280}
              />
              <div>
                <h3>{title}</h3>
                <p>{about}</p>
                <Cartouche
                  second
                  to={`/share/${file}.mp4`}
                  download={`mindfulverse-${file}.mp4`}
                  label={`Save video: ${title}`}
                >
                  Save video
                </Cartouche>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="share-messages">
        <h2 id="share-messages">Messages</h2>
        <p className="share-sub">Ready to send with an image.</p>
        <div className="share-messages">
          {MESSAGES.map(({ text, title }) => (
            <article key={title}>
              <h3>{title}</h3>
              <p className="share-message">{text}</p>
              <CopyButton pointed label={`Copy message: ${title}`} text={text}>
                Copy message
              </CopyButton>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="share-poster">
        <h2 id="share-poster">Poster</h2>
        <p className="share-sub">
          A4, for a noticeboard. People scan the code to open MindfulVerse.
        </p>
        <div className="share-poster">
          <img
            src="/share/mindfulverse-poster-a4-small.webp"
            alt="Poster: Sit with one surah, with a code to scan"
            width={640}
            height={904}
            loading="lazy"
          />
          <Cartouche
            second
            to="/share/mindfulverse-poster-a4.pdf"
            download="mindfulverse-poster-a4.pdf"
          >
            Save poster (PDF)
          </Cartouche>
        </div>
      </section>

      <section aria-labelledby="share-logos">
        <h2 id="share-logos">Logo</h2>
        <p className="share-sub">Please don’t change the colours or shape.</p>
        <ul className="share-logos">
          {LOGOS.map(({ file, onDark, title }) => (
            <li key={file}>
              <div className={onDark ? "on-dark" : undefined}>
                <img src={`/share/${file}.png`} alt="" />
              </div>
              <Cartouche
                second
                to={`/share/${file}.png`}
                download={`${file}.png`}
                label={`Save logo: ${title}`}
              >
                {title}
              </Cartouche>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
