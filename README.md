# MindfulVerse

A quiet app for pondering the Qur'an. Sit with one surah verse by verse, look deeper at any verse with its word meanings and a short explanation, keep a private journal, and get asked a week later whether you did what you wrote. Read a surah with friends in a circle, a few verses each week, each in your own words.

It works in the browser, on phones and on desktop, and as an Android app. It needs no sign up and works offline. It is free, with no ads.

Live at [mindfulverse.app](https://mindfulverse.app)

## Features

- **Surah journal.** Begin with a surah: its background, then verse by verse with Ibn Kathir, and a page that keeps everything you wrote on it. Save that page as a PDF or plain text.
- **Deeper look.** Under any verse: each Arabic word with its English meaning, "In short" (a short explanation from Al-Mukhtasar), other verses on the same subject or with similar wording, and Ibn Kathir's full commentary with the verses he explains together. Ask to see what others reflected, from QuranReflect.
- **A week later.** Write what you will do; seven days on, Home asks how it went.
- **Circles.** Read a surah with friends, a few verses each week. Share a link, a WhatsApp message or a QR code; anyone can join without an account. The circle sees how many are reading and reflected this week, never who, plus questions for when you meet and the surahs read together. Be in up to three circles.
- **Tadabbur sessions.** Short guided reflections: a few verses on one theme.
- **Listen.** Four reciters, with each verse and word lit as it is recited. On Android it keeps playing with the screen locked. Needs a connection.
- **Khatm plan.** Finish the Qur'an in 30 days, a juz a day, or in 7, a manzil a day. The start day also shows its Islamic date.
- **Check-in.** Say how you feel and get verses for it.
- **Daily verse.** A verse for today and a place to write about it, with an optional daily reminder.
- **Read and search.** All 114 surahs with Arabic, English translation and commentary; search the translation or browse by theme.
- **Your rhythm.** Days of returning, and how many days this week you kept a reflection. Private, and it follows you across devices when you sign in.
- **Accounts and sync.** Optional sign in, with email or Google, backs up your journal and progress across devices.
- **Share kit.** Images, videos, messages, a poster and logos to tell others about the app, at `/share`.
- **For developers.** A free daily verse API for your own site, at `/developers`.

Eight-pointed stars show where you are, and mean the same on every screen. A blue star is finished, a gold one is where you are now, a gold outline is begun or still waiting, and a pale outline is not started yet.

All Qur'an text, translation, and commentary are shown exactly as they are. The app never rewrites or generates religious content.

## Screenshots

![Home on a desktop: your surah beside today's verse](docs/screenshots/desktop.png)

| Home | Khatm plan | A surah, verse by verse | Deeper look |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/home.png) | ![Khatm plan](docs/screenshots/khatm.png) | ![A surah, verse by verse](docs/screenshots/surah.png) | ![Deeper look](docs/screenshots/deeper.png) |

| Tadabbur | Circles | Your reflections | Reader |
| --- | --- | --- | --- |
| ![Tadabbur](docs/screenshots/tadabbur.png) | ![Circles](docs/screenshots/circles.png) | ![Your reflections](docs/screenshots/journal.png) | ![Reader](docs/screenshots/reader.png) |

The screenshots use invented test data. To take them again, follow the steps at the top of `scripts/capture-readme.mjs`.

## Run it

The repo holds the web app, the Android app and the code they share. Run everything from the root folder:

```bash
npm install
npm run dev          # starts the web app on your computer
```

The Qur'an data the app needs is already in `apps/web/public/data`.

| Command | What it does |
| --- | --- |
| `npm test` | Runs all the tests |
| `npm run build` | Checks the shared code for type errors, then builds the web app into `apps/web/dist` |
| `npm run preview` | Serves the built web app |
| `npm run typecheck` | Checks the shared code for type errors |
| `npm run test:e2e` | Runs the browser tests in `apps/web/e2e`. The account sync test is skipped unless `E2E_EMAIL` and `E2E_PASSWORD` are set |

Keep `.env` and `.env.local` in the root folder. The web app reads them from there.

For the Android app, see [`apps/mobile/README.md`](apps/mobile/README.md).

## How it is built

The web app uses React, TypeScript and Vite. A service worker lets it work offline. All the Qur'an data ships with the app, and your journal is saved in your browser first. The only server is an optional [Neon](https://neon.com) backend, used for accounts, sync, circles, reminders, recitation timings, reflections from others and the daily verse API.

```text
packages/core/        code shared by web and Android: data, journal,
                      progress, circles, sync and accounts
apps/web/             the web app: pages, components and the service worker
apps/mobile/          the Android app, built with Expo
apps/promo/           the promo videos, made with Remotion from captures
                      of the running app
apps/web/public/data/ the Qur'an, translation, commentary, short
                      explanations, word meanings, themes and sessions
backup/               the hourly backup, in its own Neon project
functions/            server functions (account deletion, reminders, recitation,
                      reflections, daily verse API)
migrations/           database changes
neon.ts               the Neon services the app uses
scripts/              build scripts for the app data and logo files, database
                      changes, the README screenshots, and retention.sql
                      for the launch numbers
```

The shared code never calls browser or phone features directly. Each app sets it up once when it starts, by calling `configureBackend`, `configureData` and `configureSyncTriggers`.

The source datasets for `npm run build:data` are not in the repo. If some Qur'an data looks wrong, please open an issue.

## Acknowledgments

The Qur'anic datasets come from the [Quranic Universal Library](https://qul.tarteel.ai) by [Tarteel](https://tarteel.ai). This app would not exist without their work.

The English translation is [ClearQuran](https://www.clearquran.com) by Talal Itani, used under the CC BY-NC-ND 4.0 licence. The Arabic typeface is the KFGQPC Uthmanic Hafs script from the King Fahd Glorious Qur'an Printing Complex in Madinah.

The commentary is Tafsir Ibn Kathir (Abridged), the English edition published by Darussalam and abridged under the supervision of Shaykh Safiur-Rahman al-Mubarakpuri, as published in the Quranic Universal Library. Verses it quotes use that edition's own English rather than ClearQuran.

The introduction to each surah ("About this surah") is from Tafhim al-Qur'an (The Meaning of the Qur'an) by Sayyid Abul A'la Maududi. Its paragraphs are shown unchanged; the app only gives the background and period sections plainer headings ("Why it was revealed", "When it was revealed") and shows the background first.

The short explanation of each verse is from the English edition of Al-Mukhtasar fi Tafsir al-Qur'an al-Karim by the Tafsir Center for Quranic Studies, shown unchanged.

The English word meanings are from [The Glorious Qur'an Word-for-Word Translation](https://amzn.to/3NVyXoB) by Dr. Shehnaz Shaikh and Ms. Kausar Khatri. They are shown exactly as the authors wrote them, with their kind permission for this free app. That permission is for MindfulVerse only, so please ask the authors before reusing them.

The recitations are by Mahmoud Khalil al-Husary (murattal), Muhammad Siddiq al-Minshawi (murattal), Abdur-Rahman as-Sudais and Sa’ud ash-Shuraym, from [Quran Foundation](https://quran.foundation). The audio streams from their server when you press Listen. The timings that light each verse and word come from their Content API through the `recitation` server function, which keeps them for at most 7 days, as their developer terms allow. Neither is stored in this repo or the app.

## Accounts and sync

You don't need to sign in to read, reflect or join a circle, and reading and writing work offline. An account backs up your journal and progress, so they follow you to another device. Starting a circle and the daily reminder need one. [Neon](https://neon.com) provides sign in and the database. Without the Neon settings below, the app runs signed out.

| Setting | Used for |
| --- | --- |
| `NEON_AUTH_BASE_URL` | The address for signing in |
| `NEON_DATA_API_URL` | The address of the database API |
| `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX` | Together, the address of the server functions |
| `VITE_VAPID_PUBLIC_KEY` | The public key for the daily verse reminder in the browser |
| `VAPID_PRIVATE_KEY` | Its private half. Only `neon deploy` needs it; never put it on the website's host |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | Quran Foundation API keys for the recitation timings and QuranReflect reflections. Only `neon deploy` needs them; never put them on the website's host |
| `QF_ENV` | `production` for Quran Foundation's live API; anything else uses their prelive API, which has only surahs 1 and 2 |

For local work, run `neon link`, then `neon env pull` to write the Neon settings to `.env`. That file also gets the database password, so never commit it or add a `VITE_` name for it. On Vercel, add only the settings above under Project, Settings, Environment Variables, for Production only, then redeploy. Previews run signed out, so they never touch real accounts. Vite builds them into the app, so a change needs a new deploy.

Database changes are in `migrations/` and server functions are in `functions/`. Run `node scripts/migrate.mjs <branch>` to apply the first and `neon deploy --env .env --project-id <id> --branch production --no-env-pull` for the functions and the reminder schedule in `neon.ts`. Both change a live Neon branch, so check which one first. Nothing in this repo runs them for you.

Before `neon deploy`, put both reminder keys in `.env`: `VITE_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. They must be the same pair the live site uses, so copy them from wherever you keep the production pair. `neon deploy` stops if the private key is missing. A public key from another pair would make reminders fail. Only make a new pair with `npx web-push generate-vapid-keys` if the old one leaked, because everyone with browser reminders would have to turn them on again. To update one function without touching its keys, use `neon functions deploy <slug> --src functions/<file>.ts --project-id <id> --branch production`.

How sync works:

- Everything is saved on the device first, so the app never waits for the network.
- When you sign in, come back online or return to the app, it fetches your saved journal and progress from your account.
- It joins them with what is on this device. Entries are matched by their id, and a deleted entry stays deleted. For progress, it keeps the furthest point you reached.
- It then sends back only what changed.
- Running sync twice, or on two devices at once, gives the same result. Nothing is duplicated or lost.

## Good to know

- The translation writes the divine name as "God". It is shown word for word, as its licence requires.
- Ibn Kathir wrote his commentary on passages, so some verses share a note with the verse next to them.
- Long verses show their first 12 words in Deeper look, with a button to show the rest.
- More languages are planned for later. MindfulVerse is free, with no paid plan. See `ROADMAP.md`.

## Licence

The code is under the [MIT License](LICENSE). The Qur'anic text, translation, commentary and fonts keep their own licences. See [LICENSE](LICENSE) and the Acknowledgments above. Want to help? See [CONTRIBUTING.md](CONTRIBUTING.md).
