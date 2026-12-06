# Roadmap

A menu, not a to-do list. Having the data is not a reason to build.

## What MindfulVerse is

Quran.com is where you read. **MindfulVerse is where you sit with one surah, write what it means to you, and get asked a week later whether you did what you wrote.** Everything comes from real sources, never AI. Free for everyone, with no ads and no paywall.

## The launch test

|  |  |
| --- | --- |
| **Who** | 50+ installs from 3+ Qur'an study circles (Nigeria and diaspora) |
| **Where** | Android app (Play testing) and the web app for iPhone |
| **Pass** | 30% or more come back on day 7, over 4 weeks |
| **Also watch** | 20% or more answer their week-later follow-up |
| **Below 15%** | Stop building. Talk to 5 people who left and fix the first session |
| **Measured by** | The anonymous `active_days` signal (`scripts/retention.sql`) |

## Now

1. **Get the testers.** 31 so far (28 November); the aim is 50 from real study circles. This is the actual bottleneck.
2. **Read the first clean numbers.** Only real visits count since 22 November (#74), so day-7 return for real testers can be read from early December.
3. **Ship the Android build to Play closed testing.** A preview build with everything up to 1 December is ready to install (APK, built 1 December). Next: the Play closed test (12 or more testers for 14 days). Update the Play Console Data safety form for the feelings cloud first.

## Next, in order

| # | What | Why | Uses | Effort |
| --- | --- | --- | --- | --- |
| 1 | **Promote the Khatm plan for Ramadan** | The 30-day plan shipped (#101). Ramadan starts around 8 February, so promote it in January | Khatm plan (shipped) | Not code |
| 2 | **7-day khatm** | A manzil a day, as a second plan length | Manzil (in QUL) | Low |
| 3 | **Related wording** | Verses with near-identical wording, labelled "similar wording", not "similar meaning" | Similar ayahs (1,162 entries) | Low |
| 4 | **Contents on Android** | The web reader's Contents (surahs beside each surah's introduction and passages), on the app | Ayah themes (shipped) | Low |

## Later

| What | For | Note |
| --- | --- | --- |
| New theme sessions | Readers not ready for a whole surah | Paused (29 November). The Tadabbur page now shows 4 themes and folds the rest. Decide after the day-7 numbers whether themes earn more writing or go |
| A dua for this feeling | Check-in | Under a feeling's verses, the matching dua from Hisn al-Muslim with its recitation, via OpenDua (opendua.org; text and audio CC BY 4.0, bundle a few, no live API). Check the chosen duas and their sources with a scholar first. After the Ramadan launch |
| Hausa and Yoruba | The Nigerian base | Next after the launch test. Needs a licensed translation first |
| Scholar-reviewed feelings | Everyone | A named scholar reviews new feelings and verse pairings |
| Arabic tafsirs (Sa'di, Ibn Uthaymeen) | Arabic readers | Data in hand |
| Mutashabihat practice | People memorising | 2,232 entries in hand. Narrow but loyal audience |
| Mushaf page view | Traditional readers | Layouts and fonts in hand. Heavy |
| Recitation with word highlighting | Everyone | **Licence first.** The audio is on Tarteel's servers, not ours |

## QUL data: what we use

| Dataset | Status |
| --- | --- |
| Quran text and metadata | Used: reader, search, juz, hizb, quarters |
| Ibn Kathir | Used: reader and Deeper look |
| Al-Mukhtasar | Used: short explanations, and the surah in brief |
| Surah info (English) | Used: surah introductions |
| Word by word | Used: Deeper look, with Dr Shehnaz's permission |
| Ayah themes | Used: Verses by topic page, Circles portions, the reader's Contents, and the surah in brief and whole-surah reflection in Tadabbur (1,049 passages; the file lists each twice). 36 verses have no passage in the source (2:134, 40:61, 54:45 to 55, 55:56 to 78); they show as "No title in the source" |
| Topics | Used: 720 named topics of up to 50 verses, shown fifteen at a time (#102). The file has 2,512 rows; about 840 are named topics with 2 or more verses, and the rest have over 50 verses or none |
| Juz | Used: reader and the 30-day Khatm plan |
| Manzil | Not used. **Next: 7-day khatm** |
| Similar ayahs | Not used. **Next: related wording** |
| Ruku | Not used. Ayah themes split surahs more finely and have titles, so they come first |
| Mutashabihat | Not used. Later |
| Sa'di and Ibn Uthaymeen tafsirs (Arabic) | Not used. Later |
| Mushaf layouts and fonts | Not used. Later |
| Recitation and timing | Not used. Licence first |
| Surah info (Urdu), Albanian tafsir | Not planned |

## Shipped

- **v0 (2026-09):** reader with Arabic, ClearQuran and Ibn Kathir; daily check-in; 20 tadabbur sessions; dhikr; journal; search; offline web app.
- **v1 (2026-09-15):** accounts, journal sync, daily reminders, Android app (built, not yet on the Play Store).
- **Oct to Nov 2026:** surah journal on Home, week-later follow-up, Circles with QR invites, rhythm and a gentle streak, word by word, daily verse API, privacy policy and full account deletion.
- **22 November 2026 (web):**
  - **Passage map in the reader:** "In this surah: N passages" opens a list of titled passages; a tap goes to the first verse. Titles exactly as written, credited to QUL inside the map.
  - **Gentler streak:** after a break Home says "Welcome back to the Qur'an", with no count; Stats hides "Days in a row" under 2.
  - **Returning devices get new data:** Qur'an and feelings files refresh in the background instead of staying a year old.
  - **Only real visits count** toward the launch test: the live site, no automated browsers, release Android builds.
  - **Reading view on phones:** natural word spacing and tighter lines.
  - **Smaller polish:** an empty Journal with two ways to begin, tidier Circles dropdowns, a more readable faint text colour, robots.txt and a sitemap, no failed sign-in check for people who never signed in.
  - **Video:** "Passage by passage", 45 s, Yusuf, Al-A'raf and Al-Ma'idah.
- **23 to 28 November 2026:**
  - **Reflection redesign:** four questions, "Why it was revealed" in the surah introduction, and a shared feelings cloud once 10 readers have sat with a surah (#86).
  - **Type your own feeling in Check-in:** matched on the device to the nearest approved feeling (#89).
  - **Fixes:** typos in the surah introductions (#87), surah 21 spelled Al-Anbiya (#88).
  - **Moved to mindfulverse.app.**
  - **Dhikr page removed** (#90); old links go to Home.
- **29 November 2026 (web and Android unless noted):**
  - **Understand the whole surah first** (#92), from a tester's voice notes: the introduction folds into its own sections (Why it was revealed first); "The surah in brief" gives Al-Mukhtasar's short explanations passage by passage, all folded; "Nothing in particular" as a feeling; "Just write" in place of the questions; and a reflection on the whole surah (which passage spoke most, and why).
  - **Contents in the reader** (#94, web): surahs beside each surah's introduction and passages, to jump anywhere.
  - **A shorter theme list** (#93, #96): four themes show and the rest fold away; "Last step" instead of "Step 3 of 3"; no step count on themes not yet started.
  - **Removed:** the Stats page (#95). Verses by topic moved to /topics; old links redirect.
- **29 November to 1 December 2026 (web and Android):**
  - **Khatm plan** (#101): the Qur'an in 30 days, a juz a day, following the calendar. You tap Done yourself; missed juz wait under "Also waiting", with no red and no "behind". Start on any day, such as the first of Ramadan. Synced with an account.
  - **More topics** (#102): 720 topics instead of 499, now including topics of up to 50 verses, shown fifteen at a time.
  - **Search by Arabic names** (#99): Musa also finds Moses, and about 50 other names.
  - **Circles fixes** (#100): old links keep working, owners can leave, and only same-surah reflections count.
  - **Feedback** now goes to mindfulverse.app@gmail.com (#103).
  - **Housekeeping:** unused helpers removed and safe npm audit fixes (#98); Expo packages updated to SDK 58's versions (#104).
- **Dropped:** subscriptions. MindfulVerse stays free.
