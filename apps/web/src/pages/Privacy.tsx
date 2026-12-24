import { useEffect } from "react";
import { Link } from "react-router-dom";

import FeedbackLink from "../components/FeedbackLink";

import "./privacy.css";

/** The privacy policy, in plain words. Linked from Home, Account and the
 *  Play Store listing; keep it true to what the code does. */
export default function Privacy() {
  useEffect(() => {
    document.title = "Privacy | MindfulVerse";
  }, []);

  return (
    <article className="stack privacy">
      <header>
        <h1>Privacy</h1>
        <p className="soft">Last updated 20 December 2026</p>
      </header>

      <p>
        MindfulVerse is a free app for pondering the Qur’an. What you write in
        it is personal, so it is kept to a minimum and never sold, shared for
        advertising, or used to train AI. There are no ads.
      </p>

      <h2>Without an account</h2>
      <p>
        You can read, reflect and join circles without signing in. Starting a
        circle and getting the daily reminder need an account. Without one, your
        journal, progress, settings and the list of circles you joined are saved
        only on your device. If you describe a feeling in your own words in
        Check-in, those words stay on your device and are not saved.
      </p>
      <p>A few small things are sent, and none of them says who you are:</p>
      <ul>
        <li>
          <strong>A daily “opened today” signal.</strong> A random number made
          on your device, the date, whether it is the web, Android or iPhone
          app, and whether you were signed in. If you joined a circle, it also
          has the code of the circle at the top of your list. It is how we count
          how many people come back. It holds no name, email or writing, and it
          is not linked to your account.
        </li>
        <li>
          <strong>Circle counts.</strong> If you join a circle, the same random
          number is used to count how many people are in it, how many reflected
          this week and how many ticked that they have read this week’s verses.
          Nobody, including the circle’s owner, can see who those people are or
          what they wrote. In a khatm circle it also counts which juz you tick,
          and only how many have read each juz is shown, never below 2.
        </li>
        <li>
          <strong>The feelings cloud, only if you tick the box.</strong> If you
          tick the box, the feeling words you tap (never what you write) are
          counted anonymously per surah. They are sent with a separate random
          number kept only for the cloud, so each reader counts once and the
          cloud can’t be linked to your other counts or your account. Totals
          show only once 10 readers have shared. If you untick the box later,
          nothing new is sent, but words already counted stay in the totals for
          up to 12 months.
        </li>
      </ul>
      <p>
        The website also counts page views with Vercel Web Analytics. It uses no
        cookies and does not identify you. It is told which page was opened, but
        not a circle’s code or the words you search for.
      </p>

      <h2>With an account</h2>
      <p>
        An account is optional. It backs up your journal and progress so they
        follow you to another device. When you sign in, we store:
      </p>
      <ul>
        <li>your email address and sign-in details</li>
        <li>
          if you use Google to sign in, the name and profile picture on your
          Google account
        </li>
        <li>the IP address and the browser or device of each sign-in</li>
        <li>your journal entries</li>
        <li>
          your progress: the days you opened the app, the furthest verse you
          reached in each surah, where you are in each session, the last verse
          you read, and your khatm plan
        </li>
        <li>
          if you turn on the daily reminder, the time and time zone for it and
          the address your browser or phone gives us to send it
        </li>
        <li>
          the circles you start: their name, surah or start day, this week’s
          verses and the surahs read before
        </li>
      </ul>
      <p>
        Some things stay on your device and are not backed up: the mark that you
        finished a surah, the circles you joined, and writing you have not kept
        yet.
      </p>
      <p>
        Only you can read your journal and progress. The database lets each
        account read and change only its own rows. Your journal is not encrypted
        end to end, though: like most apps, the people who run the server could
        technically read it. We do not look at it, and we never will except to
        fix a problem you ask us to fix.
      </p>

      <p>
        If you ask for a <Link to="/developers">developer key</Link>, we store
        your site’s name and address, and a contact email if you give one. We
        also store your IP address, to limit how many keys one person can ask
        for, and delete it after about a week.
      </p>

      <h2>Who helps run the app</h2>
      <ul>
        <li>
          <strong>Neon</strong>, owned by Databricks, stores accounts and synced
          data, and sends reminders.
        </li>
        <li>
          <strong>Resend</strong> sends the emails with your sign-up and
          password codes, so it handles your email address.
        </li>
        <li>
          <strong>Vercel</strong> hosts the website and counts page views.
        </li>
        <li>
          <strong>Expo</strong> delivers reminders to the Android app. On the
          website, your browser’s own notification service does.
        </li>
        <li>
          <strong>Google</strong> handles sign-in, only if you choose “Continue
          with Google”.
        </li>
        <li>
          <strong>Quran Foundation</strong> provides the recitations and the
          reflections from QuranReflect through its API. When you play a
          recitation, our server asks their API when each verse and word is
          recited, sending only the reciter and surah. When you ask to see what
          others reflected, our server sends only the verse. The audio streams
          from their server, which sees your IP address like any website.
        </li>
      </ul>
      <p>
        The Qur’an text, translation, commentary and fonts are part of the app
        itself, so reading never calls anyone else. Only listening and seeing
        others’ reflections do.
      </p>

      <h2>Deleting your data</h2>
      <ul>
        <li>
          <strong>Your account:</strong> sign in, open{" "}
          <Link to="/account">Account</Link> and choose Delete account. This
          deletes your email and sign-in, your synced journal and progress, your
          reminders and the circles you started from the app straight away. It
          can’t be undone. Copies in our private backups are deleted within 35
          days. If we ever have to restore a backup, we delete your account
          again. What is saved on your device stays there until you clear it.
        </li>
        <li>
          <strong>This device:</strong> clear the site’s data in your browser,
          or uninstall the app.
        </li>
        <li>
          <strong>Your journal, to keep:</strong> first, open the Journal page.
          On the website, download it as a PDF or as plain text. In the Android
          app, share it as plain text.
        </li>
      </ul>
      <p>
        The anonymous “opened today”, circle and feelings cloud counts can’t be
        linked back to you, so they are not deleted with an account. Each one is
        deleted 12 months after it was last updated. Copies of these counts, and
        of IP addresses from developer key requests, can stay in our private
        backups for up to 35 days more.
      </p>

      <h2>Children</h2>
      <p>
        Children can use MindfulVerse without an account. Nothing that says who
        they are leaves the device: only the anonymous counts above are sent,
        and their feeling words only if the cloud box is ticked. Accounts are
        for people 13 and over, or with a parent’s permission. If you think a
        child under 13 has made an account without one, write to us and we will
        delete it.
      </p>

      <p>
        Using the app also means agreeing to our{" "}
        <Link to="/terms">terms of use</Link>.
      </p>

      <h2>Questions</h2>
      <p>
        Write to us any time and we will reply.{" "}
        <FeedbackLink
          subject="About my privacy on MindfulVerse"
          label="Email us"
        />
      </p>
    </article>
  );
}
