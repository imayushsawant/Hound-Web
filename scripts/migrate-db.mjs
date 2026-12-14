import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import nextEnv from "@next/env";
import { Client } from "pg";

const { values } = parseArgs({ options: { check: { type: "boolean" } } });
nextEnv.loadEnvConfig(process.cwd(), true);
const connectionString =
  process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not configured");
const url = new URL(connectionString);
for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"])
  url.searchParams.delete(option);
const db = new Client({
  connectionString: url.toString(),
  ssl: {
    ca: readFileSync(new URL("../database/supabase-ca.crt", import.meta.url)),
    rejectUnauthorized: true,
  },
  connectionTimeoutMillis: 8000,
});
try {
  await db.connect();
  await db.query("BEGIN");
  await db.query("SELECT pg_advisory_xact_lock(76401115)");
  const {
    rows: [state],
  } = await db.query(
    "SELECT to_regclass('hound.workspace_settings') IS NOT NULL AS exists",
  );
  if (!state.exists) {
    await db.query(
      readFileSync(
        new URL("../database/migrations/001_workspace.sql", import.meta.url),
        "utf8",
      ),
    );
  }
  await db.query(
    readFileSync(
      new URL(
        "../database/migrations/002_application_details.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.query(
    readFileSync(
      new URL(
        "../database/migrations/003_company_favicon.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.query(
    readFileSync(
      new URL(
        "../database/migrations/004_application_recycle_bin.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  await db.query(
    readFileSync(new URL("../database/migrations/005_email_reminders.sql", import.meta.url), "utf8"),
  );
  await db.query(
    readFileSync(new URL("../database/migrations/006_job_board_descriptions.sql", import.meta.url), "utf8"),
  );
  await db.query(
    readFileSync(new URL("../database/migrations/007_job_board_check_calendar.sql", import.meta.url), "utf8"),
  );
  await db.query(
    readFileSync(new URL("../database/migrations/008_application_withdrawal_reason.sql", import.meta.url), "utf8"),
  );
  await db.query(
    readFileSync(new URL("../database/migrations/009_account_deletions.sql", import.meta.url), "utf8"),
  );
  const {
    rows: [{ count }],
  } = await db.query(
    "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'hound' AND table_type = 'BASE TABLE'",
  );
  if (count !== 9) throw new Error("Unexpected application table count");
  await db.query(values.check ? "ROLLBACK" : "COMMIT");
  console.log(
    values.check
      ? "Schema verified in a rolled-back transaction."
      : "Hound schema is up to date.",
  );
} catch (error) {
  await db.query("ROLLBACK").catch(() => {});
  const code = /^[a-z0-9_]+$/i.test(error.code || "") ? error.code : "unknown";
  console.error("Database migration failed (" + code + ").");
  process.exitCode = 1;
} finally {
  await db.end();
}
