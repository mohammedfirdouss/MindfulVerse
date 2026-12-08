# Hourly backup

A second free Neon project, `mindfulverse-backup`, saves a copy of the main database every hour. It runs on Neon, so no computer has to be on.

- **When:** on the hour, together with a reminder run, so it hardly uses the main database's free hours.
- **What:** accounts with password hashes, all our own tables and the list of migrations, as they were at one moment. It leaves out sessions, codes, signing keys, Google's tokens and project settings.
- **How long:** every copy for 3 days, then the first of each day for 34 days. Old copies are deleted even when a new one can't be made, so none reaches the 35 days that we promise. **Only the schedule deletes them:** while it is off, old copies stay.
- **New tables** in `public` and `system` are copied by themselves. Anything the backup can't read or doesn't support stops it, and usually fails `backup.test.ts` first.
- **Who can start it:** only Neon's schedule. The role it reads with can't write.

The copies hold private journals. Don't turn on Auth or the Data API in that project, and don't share access to it.

## Is it working?

```bash
npm run backup:status
```

It shows when the last good copy was made and how big it is. It ends with "Backups are running", or with an error when the last copy is more than 3 hours old. It also shows how many of the 100 free hours each project has used this month. **Nothing sends you a message, so run it every week.** You need to be signed in with `neon login`.

If backups have stopped, look for `FAILED` in the log:

```bash
neon logs query --project-id <backup project> --branch main --source function --since 3d
```

## Connect it

Run these from the repo folder. Always give the project and branch, or `neon` may pick the main project.

```bash
node backup/tool.mjs reader <main project> <production branch id> backup/source.local
cd backup
neon deploy --config neon.ts --project-id <backup project> --branch main --env source.local --no-env-pull
rm source.local
neon triggers list --project-id <backup project> --branch main
neon triggers enable <trigger id> --project-id <backup project> --branch main
```

The first command makes the role `backup_reader` on production and puts its address in a private file that git ignores. The deploy stores that address as a secret in the backup project.

## Stop it for good

1. Turn the schedule off:

   ```bash
   neon triggers disable <trigger id> --project-id <backup project> --branch main
   ```

2. Remove the role, so a late retry can't make a new copy. Run this on **production**:

   ```sql
   BEGIN;
   GRANT backup_reader TO CURRENT_USER;
   DROP OWNED BY backup_reader;
   DROP ROLE backup_reader;
   COMMIT;
   ```

3. Delete every copy, or private journals stay there past the 35 days. This can't be undone after 6 hours. Run it on the **backup project**:

   ```sql
   DROP TABLE copies;
   ```

   `node backup/tool.mjs status` must now say "there are no copies".

## Restore

Restore into a new project, never the live one. Old copies keep being deleted while you decide, so don't wait weeks.

1. `node backup/tool.mjs list` shows every copy with its name (the date and hour in UTC) and counts.
2. Make a project in the same region with Postgres 18. Turn on Neon Auth, then the Data API (`neon data-api create ... --auth-provider neon_auth`, without `--add-default-grants`).
3. Apply the migrations with `scripts/migrate.mjs`. They must be the same ones as in the copy, so use the code from that time.
4. `node backup/tool.mjs restore <copy> <new project>`

Everything is restored, or nothing is. It stops if the project is the live one, or if any table already has rows. It ends with "Every count and value matches the copy."

Everyone has to sign in again. Sign-in settings, trusted domains, Google, email and functions must be set up again too. **People who deleted their account after that copy are back in the copy.** Delete them again before you open sign-in.
