# @mindfulverse/mobile

The MindfulVerse Android app (iOS later). Expo SDK 58, React Native 0.88, React 19.3, Expo Router, TypeScript. It shares `packages/core` with the web app.

## Setup

From the repo root:

```bash
npm install                                  # installs every workspace
cp apps/mobile/.env.example apps/mobile/.env # then fill in the four values
```

### Environment

| Var | What |
| --- | --- |
| `EXPO_PUBLIC_NEON_AUTH_BASE_URL` | Neon sign-in address |
| `EXPO_PUBLIC_NEON_DATA_API_URL` | Neon database address for apps |
| `EXPO_PUBLIC_NEON_BRANCH_ID` | Neon branch, part of each server function's address |
| `EXPO_PUBLIC_NEON_FUNCTION_HOST_SUFFIX` | The rest of that address |

Each has the same value as the variable without `EXPO_PUBLIC_` in the root `.env`. The app sends `https://mindfulverse.app` as its origin, so that address must be a trusted domain on the Neon branch.

`apps/mobile/.env` is gitignored. Expo inlines `EXPO_PUBLIC_*` values into the JS bundle at build time, so they are public by design. Never put a secret there. To fill `.env` from the root file without printing the values:

```bash
sed -n -E 's/^(NEON_(AUTH_BASE_URL|DATA_API_URL|BRANCH_ID|FUNCTION_HOST_SUFFIX)=)/EXPO_PUBLIC_\1/p' .env > apps/mobile/.env
```

For EAS cloud builds, set the same four vars as EAS environment variables (`eas env:create`), because `.env` is not uploaded.

## Bundled data (`sync-data`)

The app ships all of `apps/web/public/data` (579 JSON files, about 19MB) inside the APK and reads it lazily per file. It is not duplicated in git:

```bash
npm run sync-data -w @mindfulverse/mobile
```

This copies the data to `apps/mobile/assets/data/` (gitignored) as `*.mvdata` files and writes `assets/data/manifest.js`. **You rarely need to run it by hand.** `metro.config.js` runs it whenever the copy is missing or older than the source. Every bundling path loads that config: `expo start`, `expo export`, and the Gradle release task's `expo export:embed`. EAS also runs it through the `eas-build-post-install` hook.

After regenerating the web data (`npm run build:data` at the root), the next Metro start picks the change up on its own.

## Run (development)

MMKV (`react-native-mmkv` v4 + `react-native-nitro-modules`) is a native module, so **Expo Go is not enough**. In Expo Go, storage falls back to memory (a console warning says so) and nothing survives a restart. Use a **development build**:

```bash
# Local, needs Android Studio (SDK + platform tools) and a device or emulator:
npm run android -w @mindfulverse/mobile         # expo run:android: prebuild + gradle + install

# Or in the cloud (needs `eas login` and `eas init`, see Push below):
npx eas build --profile development --platform android   # from apps/mobile
```

Then `npm run start -w @mindfulverse/mobile` serves JS to the installed dev client. Native changes (new native module, app.json plugin changes) need a new dev build. JS changes don't.

## Build for Android

| Goal | Command (from `apps/mobile`) |
| --- | --- |
| Release APK, locally | `npx expo run:android --variant release` |
| Native project only | `npm run prebuild:android` (writes the gitignored `android/`) |
| Testers (internal APK) | `npx eas build --profile preview --platform android` |
| Play internal track (AAB) | `npx eas build --profile production --platform android`, then `npx eas submit -p android` |

App id `dev.mindfulverse.app`, deep-link scheme `mindfulverse://`.

## Checks

```bash
npm run typecheck -w @mindfulverse/mobile      # tsc --noEmit (strict)
npm run typecheck:routes -w @mindfulverse/mobile # writes the route types first, so a wrong href fails
npm run export:android -w @mindfulverse/mobile # expo export with asset map + source maps
npm run check:bundle -w @mindfulverse/mobile   # one React copy, data as assets, bundle size
npm run doctor -w @mindfulverse/mobile         # expo-doctor
```

`expo-doctor` reports one known, accepted failure: "duplicate dependencies: react 19.3.0 / 18.3.1". The web app is on React 18, which npm hoists to the root. Metro pins React to this app's copy (see `metro.config.js`), and `check:bundle` proves only one React is bundled. React is not a native module, so the native build is unaffected.

## Push (daily reminders): Android

`src/push.ts` registers the phone for reminders. `pushSupport()` is `"ok"` on Android once the app config has `android.googleServicesFile`, which `app.config.js` sets from the `GOOGLE_SERVICES_JSON` EAS file env var (cloud builds) or `./google-services.json` (local, gitignored). iOS still returns `"not-configured"`.

When `pushSupport()` is anything but `"ok"`, the reminder is scheduled on the phone instead (`src/localReminder.ts`): a daily local notification at the chosen time that opens `/checkin`. It works offline but cannot carry the day's verse text.

The on-device reminder is also a backstop when push is configured but may not be delivering. If turning the reminder on fails to register for push, or registers but the test push does not go out, the on-device reminder is scheduled as well (`src/reminder.ts`, decisions in `src/reminderModel.ts`). Changing the time updates both and turning off cancels both. The first daily verse push that reaches the phone cancels the backstop, so only one reminder shows from then on.

Status:

1. **Firebase project** `mindfulverse-824bd` with Android app `dev.mindfulverse.app`: done. `google-services.json` is in `apps/mobile/` (gitignored) and uploaded to EAS as the secret file `GOOGLE_SERVICES_JSON` (development, preview, production).
2. **App config:** done (`app.config.js`). Needs a new native build.
3. **FCM V1 key:** in Firebase, create a service-account key (Project settings → Service accounts), then upload it with `npx eas credentials` (Android → production → Google Service Account → FCM V1). Expo's push service uses it to deliver to FCM.
4. **Backend:** the push_subscriptions migration and the `send-reminders` function must be on the Neon branch the app uses.
5. Test end to end on a device: turn the reminder on (the welcome push should arrive), tap it (opens `/checkin`), change the time, turn it off.

For iOS later: APNs credentials via `eas credentials`, then change `fcmConfigured()` in `src/push.ts` to accept iOS.

## Not in scope yet

- Sign in with Apple, which iOS will need. Email with a password and Google both work on Android.

## Design language

The app has the same look as the web, with the same colours (`src/theme.ts` mirrors `apps/web/src/index.css`). The pieces are in `src/ui`:

- **Stars** (`stars.tsx`) show progress, never decoration. Blue is finished, gold is the current one, a gold outline is begun or still waiting, a pale outline is not started. A plain blue outline holds a number that isn't progress, such as a verse. Say the state in words for screen readers too.
- **Main button** (`CartoucheButton.tsx`): pointed ends, as wide as its words, one per section. The action right beside it uses `second`, the same shape as an outline. Links on their own stay as words. Buttons look 38 high but keep a 44 tap area.
- **Open sections** with thin lines between them, not boxes or cards. Patterns stay pale and never sit behind words.
- Icons are in `src/ui/icons.tsx`. Haptics are in `src/platform/haptics.ts` (selection on choices, success on save).

The web versions are `Star.tsx` and `Cartouche.tsx` in `apps/web/src/components`. Change both apps together.

Design review in a browser: `npx expo start --web` (web-only shims: `src/platform/data.web.ts`, and storage/notifications skip themselves on web).
