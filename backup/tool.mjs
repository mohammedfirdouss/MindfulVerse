// Looks after the copies from a computer. See README.md.
//   node backup/tool.mjs status
//   node backup/tool.mjs list
//   node backup/tool.mjs restore <copy> <project id>
//   node backup/tool.mjs reader <project id> <branch id> <new env file>
// Addresses come from the neon command, so you must be signed in to it. They
// are never printed. Output holds names, dates and counts only.
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";

import { Client } from "pg";

import {
  countRows,
  CopyError,
  errorCode,
  JOURNAL,
  PEOPLE,
  readerSql,
  unpack,
} from "./copy.ts";
import { restore } from "./restore.ts";

const BACKUP_PROJECT = "mindfulverse-backup";
const MAIN_PROJECT = "mindfulverse-prod";
const LATE_HOURS = 3;
// What Neon Free gives each project a month.
const FREE_HOURS = 100;

function neon(...args) {
  try {
    return execFileSync("neon", args, {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    throw new CopyError(`"neon ${args[0]}" failed. Is neon signed in?`);
  }
}

function addressOf(project, branch) {
  const options = ["--database-name", "neondb", "--role-name", "neondb_owner"];
  return new URL(
    neon("connection-string", branch, "--project-id", project, ...options)
  );
}

const neonList = (...args) => {
  const listed = JSON.parse(neon(...args, "--output", "json"));
  return listed.projects ?? listed;
};

function mainAddressOf(project) {
  const branches = neonList("branches", "list", "--project-id", project);
  return addressOf(project, branches.find((b) => b.default).id);
}

async function connected(address, work) {
  const url = new URL(address);
  url.searchParams.set("sslmode", "verify-full");
  const db = new Client({ connectionString: url.href });
  await db.connect();
  try {
    return await work(db);
  } finally {
    await db.end();
  }
}

function projectCalled(name) {
  const projects = neonList("orgs", "list")
    .flatMap((org) => neonList("projects", "list", "--org-id", org.id))
    .filter((p) => p.name === name);
  if (projects.length !== 1) {
    throw new CopyError(`found ${projects.length} projects called ${name}`);
  }
  return projects[0].id;
}

const backupAddress = () => mainAddressOf(projectCalled(BACKUP_PROJECT));

function showHours() {
  for (const name of [MAIN_PROJECT, BACKUP_PROJECT]) {
    const project = neonList("projects", "get", projectCalled(name));
    const used = (project.compute_time_seconds / 3600).toFixed(1);
    console.log(`${name}: ${used} of ${FREE_HOURS} free hours used this month`);
  }
}

// Such as 2026-12-08T13, in UTC.
const COPY_NAME = 'YYYY-MM-DD"T"HH24';

const readCopies = () =>
  connected(backupAddress(), async (db) => {
    const { rows: tables } = await db.query(
      "SELECT to_regclass('public.copies') IS NOT NULL AS made"
    );
    if (!tables[0].made) {
      return [];
    }
    const { rows } = await db.query(`
      SELECT to_char(hour AT TIME ZONE 'UTC', '${COPY_NAME}') AS name, counts, not_copied, length(data) AS bytes,
        to_char(made_at AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') AS made,
        extract(epoch FROM now() - made_at)::float / 3600 AS hours
      FROM copies ORDER BY hour DESC`);
    return rows;
  });

const size = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;

async function status() {
  showHours();
  const copies = await readCopies();
  const [last] = copies;
  if (!last) {
    throw new CopyError("there are no copies");
  }
  console.log(
    `Last good copy: ${last.made} UTC, ${Math.round(last.hours)} hours ago, ${size(last.bytes)}, ${last.counts[PEOPLE]} people, ${last.counts[JOURNAL]} journal entries`
  );
  console.log(`Copies kept: ${copies.length}, oldest ${copies.at(-1).name}`);
  if (last.not_copied.length > 0) {
    console.log(
      `New in Neon Auth and NOT copied: ${last.not_copied.join(", ")}`
    );
  }
  if (last.hours > LATE_HOURS) {
    throw new CopyError("BACKUPS HAVE STOPPED. See README.md in backup/");
  }
  console.log("Backups are running.");
}

async function list() {
  const copies = await readCopies();
  console.table(
    copies.map(({ bytes, counts, made, name }) => ({
      copy: name,
      made: `${made} UTC`,
      size: size(bytes),
      people: counts[PEOPLE],
      "journal entries": counts[JOURNAL],
      "all rows": Object.values(counts).reduce((sum, n) => sum + n, 0),
    }))
  );
}

async function restoreInto(name, project) {
  const saved = await connected(backupAddress(), async (db) => {
    const { rows } = await db.query(
      `SELECT counts, data FROM copies
       WHERE to_char(hour AT TIME ZONE 'UTC', '${COPY_NAME}') = $1`,
      [name]
    );
    return rows[0];
  });
  if (!saved) {
    throw new CopyError(`there is no copy called ${name}`);
  }
  const copy = unpack(saved.data);
  // Checked again inside restore(); here it is before any connection.
  if (project === copy.source) {
    throw new CopyError("this is the project the copy came from");
  }
  for (const [table, rows] of Object.entries(countRows(copy))) {
    if (saved.counts[table] !== rows) {
      throw new CopyError(`the copy is damaged: ${table}`);
    }
  }
  console.table(
    await connected(mainAddressOf(project), (db) => restore(db, copy))
  );
  console.log("Restored. Every count and value matches the copy.");
}

async function makeReader(project, branch, file) {
  const address = addressOf(project, branch);
  const password = randomBytes(32).toString("base64url");
  await connected(address, async (db) => {
    const { rows } = await db.query(
      "SELECT current_setting('neon.branch_id', true) AS branch"
    );
    if (rows[0].branch !== branch) {
      throw new CopyError("give the branch id, not its name");
    }
    address.username = "backup_reader";
    address.password = password;
    // Fails when the file exists, before anything is made.
    writeFileSync(file, `SOURCE_DATABASE_URL="${address.href}"\n`, {
      flag: "wx",
      mode: 0o600,
    });
    // Sent as one message, so Postgres does all of it or none.
    try {
      await db.query(readerSql(password));
    } catch (error) {
      rmSync(file);
      throw error;
    }
  });
  console.log(`Made backup_reader on ${branch}. Its address is in ${file}`);
}

const COMMANDS = { list, reader: makeReader, restore: restoreInto, status };

const [command, ...args] = process.argv.slice(2);
const run = Object.hasOwn(COMMANDS, command ?? "") && COMMANDS[command];
if (!run || args.length !== run.length) {
  console.error("See the top of backup/tool.mjs for what to type.");
  process.exit(1);
}
try {
  await run(...args);
} catch (error) {
  console.error(`Stopped: ${errorCode(error)}`);
  process.exitCode = 1;
}
