# Review rules

What to check before merging, based on bugs this project has had. Only use a row when the change matches it. Add a row when the same kind of bug happens twice and can be seen in a diff. Remove rows that never help.

## What matters most

1. People's writing is never lost, overwritten or shown to someone else.
2. The Qur'an, its translation and its commentary never change by accident.
3. The app works signed out and offline, for new visitors as well as old ones.
4. Web and Android behave the same.

## Checklist

| When the change touches | Check | Why |
| --- | --- | --- |
| Anything saved on the device | Data saved by older versions still loads. Damaged data never crashes a screen and is never overwritten without keeping a copy. | #117 |
| A new place that saves private writing | "Start fresh" clears it when the account changes. Drafts saved per item need their prefix in `packages/core/drafts.ts`. | #121 |
| Sync or merging | Two devices get the same result in either order, including when times are equal. A deleted entry never comes back. Add a property test. | #117 |
| `apps/web/public/data` | The checksums in `scripts/data.test.mjs` changed only because a source did, and a person compared the text. | #117 |
| A dependency's first version number | Read its release notes. Check that the packages built on it support the new version. Build the web app, then install it and open it offline as a new visitor. | #120, #122 |
| `overrides` in `package.json` | The parent package still works, and its types haven't turned into `any`. | #123 |
| Service worker, manifest or Vite config | `node scripts/check-web-build.mjs` passes. Someone on the previous version updates and keeps their journal. | #122 |
| A screen or text in one app | The other app has the same change, or the pull request says why not. | Principle |
| `migrations/` or `functions/` | Row-level security covers the table. Nobody can read another person's rows. The owner applies it, never a pull request. | Principle |
| Logs, errors or anything sent off the device | No writing, emails, tokens or identifiers. | Principle |
