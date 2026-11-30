import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pool, type PoolClient } from "pg";

let pool: Pool | undefined;

export function database() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) throw new Error("Database is not configured");
  const uri = new URL(process.env.DATABASE_URL);
  for (const option of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    uri.searchParams.delete(option);
  }
  pool = new Pool({
    connectionString: uri.toString(),
    ssl: {
      ca: readFileSync(join(process.cwd(), "database/supabase-ca.crt")),
      rejectUnauthorized: true,
    },
    max: 3,
    connectionTimeoutMillis: 8000,
    statement_timeout: 10000,
    idleTimeoutMillis: 10000,
  });
  pool.on("error", () =>
    console.error("Idle workspace database connection failed"),
  );
  return pool;
}

export async function transaction<T>(
  work: (db: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await database().connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {
      discard = true;
    });
    throw error;
  } finally {
    client.release(discard);
  }
}
