import { useEffect } from "react";
import { Link } from "react-router-dom";

import FeedbackLink from "../components/FeedbackLink";

import "./privacy.css";

/** The terms of use, in plain words. Linked from Privacy and Account; keep
 *  it true to what the app does. */
export default function Terms() {
  useEffect(() => {
    document.title = "Terms of use | MindfulVerse";
  }, []);

  return (
    <article className="stack privacy">
      <header>
        <h1>Terms of use</h1>
        <p className="soft">Last updated 20 December 2026</p>
      </header>

      <p>
        MindfulVerse is a free app for pondering the Qur’an. By using it, on the
        web or on Android, you agree to these terms. They are short on purpose.
      </p>

      <h2>Using the app</h2>
      <ul>
        <li>The app is free. There are no ads and nothing to buy.</li>
        <li>
          Use it for your own reading and reflection. Please don’t try to break
          it, overload it, or get at other people’s data.
        </li>
        <li>
          If you have an account, keep your password to yourself. You can delete
          the account at any time from Account.
        </li>
        <li>
          A <Link to="/developers">developer key</Link> is for showing the daily
          verse on your own site, within its daily limit.
        </li>
        <li>
          You may freely share the pictures, videos, messages and poster on the{" "}
          <Link to="/share">share page</Link>.
        </li>
      </ul>

      <h2>What you write</h2>
      <p>
        Your journal and reflections are yours. We keep them only to show them
        back to you and, if you sync, to back them up. The{" "}
        <Link to="/privacy">privacy policy</Link> says exactly what is kept and
        where.
      </p>

      <h2>The Qur’an and other content</h2>
      <p>
        The Qur’an text, translation, commentary, word meanings, recitations and
        other readers’ reflections come from others and keep their own licences.
        They are credited where they appear and in the project’s
        acknowledgments. Please don’t copy them out of the app for other uses
        without checking their licence.
      </p>
      <p>
        The recitations, their timings and the reflections from QuranReflect
        come from Quran Foundation’s API, and their{" "}
        <a
          href="https://api-docs.quran.foundation/legal/developer-terms/"
          target="_blank"
          rel="noopener noreferrer"
        >
          developer terms
        </a>{" "}
        apply to them. The audio streams from their server and is not stored by
        the app. A copy of the reflections you open may be kept for up to a day,
        so they load faster.
      </p>

      <h2>No guarantees</h2>
      <p>
        We work carefully, but the app is offered as it is, without any
        guarantee that it is always available or free of mistakes. It is not a
        substitute for learning from a qualified teacher. As far as the law
        allows, we are not liable for any loss from using it.
      </p>

      <h2>Changes</h2>
      <p>
        We may change these terms as the app changes. The date above shows the
        last change. If a change matters for your account, we will say so in the
        app.
      </p>

      <h2>Questions</h2>
      <p>
        Write to us any time and we will reply.{" "}
        <FeedbackLink subject="About the MindfulVerse terms" label="Email us" />
      </p>
    </article>
  );
}
