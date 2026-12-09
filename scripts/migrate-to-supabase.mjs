// Moves the booking database to Supabase, in three steps:
//   1. schema    runs db/migrations on Supabase (the same runner as `npm run db:migrate`)
//   2. data      copies every row from the current database in ONE transaction, and checks the copy (row counts and a
//                checksum of every table) before committing; any problem rolls the whole copy back
//   3. lockdown  turns on row-level security, so Supabase's public REST API cannot read or write these tables
// The current database is only ever read. Run it with --help for usage.
import { spawnSync } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { describeUrl, parseTarget, sslOption } from "./lib/pg-connection.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const HELP = `Move the database to Supabase.

Usage: npm run db:supabase -- [options]

Environment (from .env.local / .env or the shell):
  SUPABASE_DATABASE_URL       Supabase connection string (required). Use the DIRECT connection (db.<ref>.supabase.co:5432)
                              or the SESSION pooler (port 5432). Not the transaction pooler (6543): the migration needs
                              a session.
  SUPABASE_DATABASE_SSL       true | no-verify | false (default: no-verify)
  SUPABASE_DATABASE_SSL_CA    Supabase's CA certificate (PEM text, or the path to prod-ca-2021.crt), with SSL=true to verify
  SOURCE_DATABASE_URL         The database to copy from (default: DATABASE_URL)
  SOURCE_DATABASE_SSL / _SSL_CA   Same options for it (default: DATABASE_SSL / DATABASE_SSL_CA)

Options:
  --dry-run          Check everything and print the plan, but write nothing
  --schema-only      Only build the schema on Supabase
  --data-only        Only copy the data (the schema must already be there)
  --lockdown-only    Only turn on row-level security (run again after adding tables)
  --no-lockdown      Do not turn on row-level security
  --replace          Overwrite rows already in the target (without it the copy stops if there are any)
  --allow-any-host   Allow a target that is not a supabase.co / supabase.com host (for testing)
  -h, --help         This text

Typical run:
  npm run db:supabase -- --dry-run     # look first
  npm run db:supabase                  # then do it
`;

const fail = (message) => {
  console.error(`\n${message}\n`);
  process.exit(1);
};

// ----- arguments -----
const KNOWN = new Set(["--dry-run", "--schema-only", "--data-only", "--lockdown-only", "--no-lockdown", "--replace", "--allow-any-host", "--help", "-h"]);
const argv = process.argv.slice(2);
for (const arg of argv) if (!KNOWN.has(arg)) fail(`Unknown option ${arg}. Run with --help for the options.`);
const flags = new Set(argv);
if (flags.has("--help") || flags.has("-h")) {
  console.log(HELP);
  process.exit(0);
}

const only = { schema: flags.has("--schema-only"), data: flags.has("--data-only"), lockdown: flags.has("--lockdown-only") };
if (Object.values(only).filter(Boolean).length > 1) fail("Use only one of --schema-only, --data-only and --lockdown-only.");
const dryRun = flags.has("--dry-run");
const replace = flags.has("--replace");
const nothingExclusive = !only.schema && !only.data && !only.lockdown;
const runSchema = only.schema || nothingExclusive;
const runData = only.data || nothingExclusive;
const runLockdown = only.lockdown || (nothingExclusive && !flags.has("--no-lockdown"));

// ----- environment -----
const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL;
const targetUrl = process.env.SUPABASE_DATABASE_URL;
if (!targetUrl) fail("SUPABASE_DATABASE_URL is not set. Run with --help to see what to set.");
if (runData && !sourceUrl) fail("There is no database to copy from: set SOURCE_DATABASE_URL (or DATABASE_URL).");

let target;
try {
  target = parseTarget(targetUrl);
} catch {
  fail("SUPABASE_DATABASE_URL is not a valid connection string (is a special character in the password URL-encoded?).");
}
if (!flags.has("--allow-any-host") && !/(^|\.)supabase\.(co|com)$/.test(target.host)) {
  fail(`The target host "${target.host}" is not a Supabase host. If this is really where the data should go, add --allow-any-host.`);
}
if (target.port === "6543") {
  fail("SUPABASE_DATABASE_URL uses port 6543 (the transaction pooler), which cannot run the migration. Use the direct connection or the session pooler (port 5432).");
}
if (runData) {
  try {
    const source = parseTarget(sourceUrl);
    if (source.host === target.host && source.port === target.port && source.database === target.database) {
      fail("The source and the target are the same database. SOURCE_DATABASE_URL (or DATABASE_URL) must point at the database you are leaving.");
    }
  } catch {
    fail("The source connection string is not valid.");
  }
}

const targetSslMode = process.env.SUPABASE_DATABASE_SSL ?? "no-verify";
const targetSslCa = process.env.SUPABASE_DATABASE_SSL_CA ?? "";
const targetSsl = sslOption(targetSslMode, targetSslCa);
const sourceSsl = sslOption(process.env.SOURCE_DATABASE_SSL ?? process.env.DATABASE_SSL, process.env.SOURCE_DATABASE_SSL_CA ?? process.env.DATABASE_SSL_CA);

// ----- helpers -----
const quote = (name) => `"${name.replace(/"/g, '""')}"`;

async function connect(label, url, ssl) {
  const client = new pg.Client({ connectionString: url, ssl, application_name: "lurvelle-supabase-migration" });
  try {
    await client.connect();
  } catch (error) {
    fail(`Could not connect to the ${label} (${describeUrl(url)}): ${error.message}`);
  }
  // Timestamps are compared as text, so both sides must print them in the same zone
  await client.query("SET TIME ZONE 'UTC'");
  return client;
}

// Tables the migrations themselves fill with starter rows; the copy replaces them with the real ones
const SEED_TABLES = new Set(["destinations", "experiences", "pricing_tiers"]);

async function listTables(client) {
  const { rows } = await client.query(
    `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND c.relname <> 'schema_migrations' ORDER BY c.relname`,
  );
  return rows.map((row) => row.relname);
}

async function listColumns(client, table) {
  const { rows } = await client.query(
    `SELECT a.attname AS name, format_type(a.atttypid, a.atttypmod) AS type, a.attgenerated <> '' AS generated, a.attidentity = 'a' AS always_identity
       FROM pg_attribute a WHERE a.attrelid = ('public.' || quote_ident($1))::regclass AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attnum`,
    [table],
  );
  return rows;
}

async function appliedMigrations(client) {
  try {
    return new Set((await client.query("SELECT name FROM schema_migrations")).rows.map((row) => row.name));
  } catch {
    return new Set();
  }
}

// Parents before children, so every foreign key is satisfied as rows go in
async function copyOrder(source, tables) {
  const { rows } = await source.query(
    `SELECT child.relname AS child, parent.relname AS parent
       FROM pg_constraint k JOIN pg_class child ON child.oid = k.conrelid JOIN pg_class parent ON parent.oid = k.confrelid
      WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace`,
  );
  const waitingFor = new Map(tables.map((table) => [table, new Set()]));
  for (const { child, parent } of rows) {
    if (child !== parent && waitingFor.has(child) && waitingFor.has(parent)) waitingFor.get(child).add(parent);
  }
  const ordered = [];
  while (ordered.length < tables.length) {
    const ready = tables.filter((table) => !ordered.includes(table) && [...waitingFor.get(table)].every((parent) => ordered.includes(parent)));
    if (ready.length === 0) fail(`The tables reference each other in a circle (${tables.filter((table) => !ordered.includes(table)).join(", ")}); this script cannot order them.`);
    ordered.push(...ready);
  }
  return ordered;
}

async function countRows(client, table) {
  return (await client.query(`SELECT count(*)::int AS n FROM ${quote(table)}`)).rows[0].n;
}

// Row count and a checksum of every row, as text, in an order that does not depend on the database's collation
async function checksum(client, table) {
  const { rows } = await client.query(
    `SELECT count(*)::int AS n, coalesce(md5(string_agg(r, ',' ORDER BY r COLLATE "C")), '') AS sum FROM (SELECT to_jsonb(t)::text AS r FROM ${quote(table)} t) s`,
  );
  return rows[0];
}

// ----- steps -----
function runSchemaStep() {
  console.log("\nSchema: running db/migrations on the target…");
  const result = spawnSync(process.execPath, [path.join(root, "scripts", "migrate.mjs")], {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: targetUrl, DATABASE_SSL: targetSslMode, DATABASE_SSL_CA: targetSslCa },
  });
  if (result.status !== 0) fail("The schema step failed. Nothing was copied.");
}

async function planSchemaStep(targetClient) {
  const files = (await readdir(path.join(root, "db", "migrations"))).filter((file) => file.endsWith(".sql")).sort();
  const applied = await appliedMigrations(targetClient);
  const pending = files.filter((file) => !applied.has(file));
  console.log(pending.length ? `\nSchema: would apply ${pending.length} migration(s): ${pending.join(", ")}` : "\nSchema: the target is already up to date.");
}

async function copyData(source, targetClient) {
  console.log("\nData: checking the source and the target…");
  const tables = await listTables(source);
  if (tables.length === 0) fail("The source database has no tables.");
  const targetTables = await listTables(targetClient);
  const missing = tables.filter((table) => !targetTables.includes(table));
  // Both databases must be at the same schema version, or rows would not fit
  const sourceApplied = await appliedMigrations(source);
  const targetApplied = await appliedMigrations(targetClient);
  const behind = [...sourceApplied].filter((name) => !targetApplied.has(name));
  if (missing.length || behind.length) {
    // A dry run only plans the schema step, so on a fresh target there is nothing to compare yet
    if (dryRun && runSchema) {
      console.log(`  The schema is not on the target yet, so the rows cannot be compared. The source has ${tables.length} table(s): ${tables.join(", ")}.`);
      console.log("\nDry run: nothing was written.");
      return;
    }
    fail(
      missing.length
        ? `The target is missing tables: ${missing.join(", ")}. Run the schema step first (npm run db:supabase -- --schema-only).`
        : `The target has not applied these migrations yet: ${behind.join(", ")}. Run the schema step first.`,
    );
  }

  const columnsByTable = {};
  for (const table of tables) {
    columnsByTable[table] = await listColumns(source, table);
    const onTarget = await listColumns(targetClient, table);
    const describe = (columns) => columns.map((column) => `${column.name}:${column.type}:${column.generated}`).join(",");
    if (describe(columnsByTable[table]) !== describe(onTarget)) {
      fail(`The columns of "${table}" differ between the source and the target. Bring the source up to date first (npm run db:migrate against it), then run this again.`);
    }
  }

  const order = await copyOrder(source, tables);
  const sequences = (await source.query(`SELECT count(*)::int AS n FROM pg_class WHERE relkind = 'S' AND relnamespace = 'public'::regnamespace`)).rows[0].n;
  if (sequences > 0) console.warn(`  Note: the source has ${sequences} sequence(s). This script does not copy sequence positions; they are not used by the current schema.`);

  // Nothing real may be on the target already, apart from the starter rows the migrations create
  const before = {};
  const after = {};
  for (const table of order) {
    before[table] = await countRows(targetClient, table);
    after[table] = await countRows(source, table);
  }
  const occupied = order.filter((table) => !SEED_TABLES.has(table) && before[table] > 0);
  console.log("  table".padEnd(32) + "source rows".padStart(12) + "target now".padStart(12));
  for (const table of order) console.log(`  ${table}`.padEnd(32) + String(after[table]).padStart(12) + String(before[table]).padStart(12));
  if (occupied.length && !replace) {
    fail(`The target already holds data (${occupied.map((table) => `${table}: ${before[table]}`).join(", ")}). Add --replace to overwrite it.`);
  }
  if (dryRun) {
    console.log("\nDry run: nothing was written.");
    return;
  }

  console.log("\nData: copying (one transaction)…");
  await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  await targetClient.query("BEGIN");
  try {
    // Clears the migrations' starter rows (and, with --replace, whatever else was there)
    await targetClient.query(`TRUNCATE ${order.map(quote).join(", ")} RESTART IDENTITY CASCADE`);
    // Old rows may predate rules enforced by triggers (for example bookings.vehicle_category); the data is copied as it is
    for (const table of order) await targetClient.query(`ALTER TABLE ${quote(table)} DISABLE TRIGGER USER`);

    for (const table of order) {
      // Generated columns are computed by the target and cannot be inserted
      const columns = columnsByTable[table].filter((column) => !column.generated && !column.always_identity).map((column) => quote(column.name));
      const list = columns.join(", ");
      // Rows that carry image bytes go in small batches
      const batch = columnsByTable[table].some((column) => column.type === "bytea") ? 10 : 500;
      for (let offset = 0; offset < after[table]; offset += batch) {
        // The rows travel as JSON text and are turned back into typed columns by Postgres itself, so no type is converted in JavaScript
        const { rows } = await source.query(`SELECT to_jsonb(t)::text AS r FROM (SELECT ${list} FROM ${quote(table)} ORDER BY ctid LIMIT $1 OFFSET $2) t`, [batch, offset]);
        await targetClient.query(`INSERT INTO ${quote(table)} (${list}) SELECT ${list} FROM jsonb_populate_recordset(NULL::${quote(table)}, $1::jsonb)`, [`[${rows.map((row) => row.r).join(",")}]`]);
      }
      console.log(`  ✓ ${table}: ${after[table]} row(s)`);
    }

    for (const table of order) await targetClient.query(`ALTER TABLE ${quote(table)} ENABLE TRIGGER USER`);

    // Check every table before anything is committed
    console.log("\nData: checking the copy…");
    for (const table of order) {
      const [fromSource, fromTarget] = [await checksum(source, table), await checksum(targetClient, table)];
      if (fromSource.n !== fromTarget.n || fromSource.sum !== fromTarget.sum) {
        throw new Error(`"${table}" does not match after the copy (source ${fromSource.n} row(s), target ${fromTarget.n}).`);
      }
    }
    await targetClient.query("COMMIT");
    console.log("  ✓ every table matches (row counts and checksums). Committed.");
  } catch (error) {
    await targetClient.query("ROLLBACK").catch(() => undefined);
    fail(`The copy failed and was rolled back, so the target is unchanged. ${error.message}`);
  } finally {
    await source.query("ROLLBACK").catch(() => undefined);
  }
}

// Supabase serves the public schema over a REST API that anyone holding the (public) anon key can call. With row-level
// security on and no policies, that API sees nothing, while this app, which connects as the database owner, is unaffected.
async function lockDown(targetClient) {
  console.log("\nLockdown: turning on row-level security…");
  await targetClient.query("BEGIN");
  try {
    await targetClient.query(`
      DO $$
      DECLARE t record; r text;
      BEGIN
        FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') LOOP
          EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.relname);
          FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
            IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
              EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', t.relname, r);
            END IF;
          END LOOP;
        END LOOP;
      END $$`);
    await targetClient.query("COMMIT");
  } catch (error) {
    await targetClient.query("ROLLBACK").catch(() => undefined);
    fail(`Row-level security could not be turned on: ${error.message}`);
  }
  const { rows } = await targetClient.query(
    `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity`,
  );
  if (rows.length) fail(`These tables still have row-level security off: ${rows.map((row) => row.relname).join(", ")}.`);
  console.log("  ✓ every table in the public schema is locked to the REST API.");
}

// ----- run -----
console.log(`Target: ${describeUrl(targetUrl)}${dryRun ? "   (dry run)" : ""}`);
if (runData) console.log(`Source: ${describeUrl(sourceUrl)}`);
if (targetSslMode === "no-verify") console.log("Note: the connection is encrypted but the server's certificate is not verified. Set SUPABASE_DATABASE_SSL=true and SUPABASE_DATABASE_SSL_CA to verify it.");

const targetClient = await connect("target", targetUrl, targetSsl);
const source = runData ? await connect("source", sourceUrl, sourceSsl) : undefined;
try {
  if (runSchema) {
    if (dryRun) await planSchemaStep(targetClient);
    else runSchemaStep();
  }
  if (runData) await copyData(source, targetClient);
  if (runLockdown) {
    if (dryRun) console.log("\nLockdown: would turn on row-level security on every table.");
    else await lockDown(targetClient);
  }
  if (!dryRun) {
    console.log(`
Done. Next:
  1. Point the app at Supabase: set DATABASE_URL to the connection string (on Vercel, the transaction pooler on port 6543 suits
     serverless), and DATABASE_SSL=no-verify (or true with DATABASE_SSL_CA to verify the certificate).
  2. Restart or redeploy, then check the site and /admin.
  3. Keep the old database until you are sure. This script only read from it.
  4. After adding tables later, run: npm run db:supabase -- --lockdown-only`);
  }
} finally {
  await targetClient.end().catch(() => undefined);
  await source?.end().catch(() => undefined);
}
