// The share kit: images, messages and logos for people who want to tell others
// about MindfulVerse. Like the front page, it stands outside the app shell.
import { useEffect } from "react";
import { Link } from "react-router-dom";

import CopyButton from "../components/CopyButton";

import "./share.css";

const FLYERS = [
  { file: "read-a-surah-together", title: "Read a surah together" },
  {
    file: "finish-the-quran-this-ramadan",
    title: "Finish the Qur’an this Ramadan",
  },
  { file: "start-with-how-you-feel", title: "Start with how you feel" },
  { file: "write-it-then-live-it", title: "Write it. Then live it." },
];

const MESSAGES = [
  {
    text: "Let’s read a surah together this month. MindfulVerse gives us one place to read, and to share what each verse says to us. It’s free, with no ads: https://mindfulverse.app/circles",
    title: "For a group",
  },
  {
    text: "Planning to finish the Qur’an this Ramadan? MindfulVerse can set out a daily portion for you and keep your place. It’s free, with no ads: https://mindfulverse.app/khatm",
    title: "For Ramadan",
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

export default function Share() {
  useEffect(() => {
    document.title = "Share MindfulVerse";
  }, []);

  return (
    <main className="share" id="main-content">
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
        For masjids, student groups and friends. Save an image, copy a message
        and send it. Everything here is free to use.
      </p>

      <section aria-labelledby="share-images">
        <h2 id="share-images">Images</h2>
        <p className="share-sub">For WhatsApp, Instagram or a noticeboard.</p>
        <ul className="share-flyers">
          {FLYERS.map(({ file, title }) => (
            <li key={file}>
              <img
                src={`/share/${file}-small.webp`}
                alt={title}
                width={640}
                height={800}
              />
              <a
                className="btn secondary"
                href={`/share/${file}.png`}
                download={`mindfulverse-${file}.png`}
                aria-label={`Save image: ${title}`}
              >
                Save image
              </a>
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
              <CopyButton label={`Copy message: ${title}`} text={text}>
                Copy message
              </CopyButton>
            </article>
          ))}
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
              <a
                className="btn secondary"
                href={`/share/${file}.png`}
                download={`${file}.png`}
                aria-label={`Save logo: ${title}`}
              >
                {title}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
