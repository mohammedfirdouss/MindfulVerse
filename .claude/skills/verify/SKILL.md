---
name: verify-mindfulverse
description: How to check and drive MindfulVerse (web + Android monorepo) to verify a change end to end. Use before committing or opening a pull request.
---

# Verify MindfulVerse

Read `REVIEW.md` first and use the rows that match the change.

## Quick checks

```bash
npm run check
npm run typecheck
npm run typecheck -w @mindfulverse/mobile
npm run typecheck:functions
npm run typecheck:promo
npm test
npm run build -w @mindfulverse/web && node scripts/check-web-build.mjs
```

`.github/workflows/ci.yml` is the full list. If it has more, run those too.

## Run the web app

```bash
npm run build && npm run preview   # http://localhost:4173
```

The service worker keeps old builds, so use a fresh browser profile each time.

Go through the parts the change touches, at phone width, in light and night:

1. **Read:** `/read/1` shows each verse in Arabic, right to left, then the translation. "Deeper look" opens.
2. **Check-in:** `/checkin`, choose a feeling, write, keep it.
3. **Journal:** the entry is in `/journal` and still there after a reload.
4. **Offline:** open `/read/2`, go offline, reload. The surah and the journal still open.
5. **Other pages:** `/tadabbur/1`, `/sessions`, `/circles`, `/khatm`, `/search` and `/topics` open with no console errors.

A local static server may log `Unexpected token '<'` for Vercel's analytics script. That one is harmless.

Sync needs a real test account: `E2E_EMAIL=... E2E_PASSWORD=... npm run test:e2e`. Use it only if the change touches accounts or sync, and only with the owner's account.

## Android

Type checks and tests cover the logic. For how it looks, run `npx expo start --web` in `apps/mobile`, or open it on a phone. If the bundle could change, run this in `apps/mobile`:

```bash
npm run export:android && npm run check:bundle
```

## Ask the owner first

- Applying a migration, deploying a function or starting an EAS build.
- Anything that reads or changes the live backend.

Never print or commit `.env` files.
