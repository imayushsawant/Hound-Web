import "server-only";
import { clerkClient } from "@clerk/nextjs/server";
import { clerkConfigured } from "@/lib/auth-config";
import { database, transaction } from "./db";
import { deleteResumeObjects } from "./resumes";

const resumeBatchSize = 1000;

function clerkInstance() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!key || !clerkConfigured()) throw new Error("Clerk is not configured");
  return key;
}

function missingClerkUser(error: unknown) {
  return Boolean(
    error &&
    typeof error === "object" &&
    "status" in error &&
    error.status === 404,
  );
}

export async function requestAccountDeletion(owner: string) {
  if (process.env.NODE_ENV === "production" && !process.env.CRON_SECRET) {
    throw new Error("Account deletion cleanup is not configured");
  }
  const instance = clerkInstance();
  await database().query(
    `INSERT INTO hound.account_deletions (clerk_instance, owner_user_id)
     VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [instance, owner],
  );
  try {
    await processDeletion(instance, owner, false);
  } catch {
    console.error("Account suspension will retry during scheduled cleanup");
  }
}

async function processDeletion(
  instance: string,
  owner: string,
  allowPurge: boolean,
) {
  return transaction(async (db) => {
    const {
      rows: [request],
    } = await db.query<{ purge_after: Date | null }>(
      `SELECT purge_after FROM hound.account_deletions
       WHERE clerk_instance = $1 AND owner_user_id = $2
         AND (purge_after IS NULL OR ($3 AND purge_after <= now()))
       FOR UPDATE SKIP LOCKED`,
      [instance, owner, allowPurge],
    );
    if (!request) return false;
    const { users } = await clerkClient();
    if (!request.purge_after) {
      const user = await users.getUser(owner);
      if (!user.banned) await users.banUser(owner);
      // Let existing requests and short-lived resume upload URLs expire before purging.
      await db.query(
        `UPDATE hound.account_deletions SET purge_after = clock_timestamp() + interval '15 minutes'
         WHERE clerk_instance = $1 AND owner_user_id = $2`,
        [instance, owner],
      );
      return false;
    }

    await db.query(
      "DELETE FROM hound.email_preferences WHERE owner_user_id = $1",
      [owner],
    );
    await db.query(
      "SELECT 1 FROM hound.workspace_settings WHERE owner_user_id = $1 FOR UPDATE",
      [owner],
    );
    await db.query("DELETE FROM hound.applications WHERE owner_user_id = $1", [
      owner,
    ]);
    const { rows: resumes } = await db.query<{
      id: string;
      object_key: string;
    }>(
      `SELECT id, object_key FROM hound.resumes WHERE owner_user_id = $1
       ORDER BY id LIMIT $2 FOR UPDATE`,
      [owner, resumeBatchSize + 1],
    );
    const batch = resumes.slice(0, resumeBatchSize);
    if (batch.length) {
      await deleteResumeObjects(batch.map(({ object_key }) => object_key));
      await db.query(
        "DELETE FROM hound.resumes WHERE owner_user_id = $1 AND id = ANY($2::uuid[])",
        [owner, batch.map(({ id }) => id)],
      );
    }
    if (resumes.length > resumeBatchSize) return false;

    await db.query(
      "DELETE FROM hound.workspace_settings WHERE owner_user_id = $1",
      [owner],
    );
    // Keep only anonymous counts for the reminder budget.
    await db.query(
      `UPDATE hound.email_deliveries SET owner_user_id = NULL, provider_id = NULL,
        delivery_key = gen_random_uuid()::text, payload_hash = ''
       WHERE owner_user_id = $1`,
      [owner],
    );
    try {
      await users.deleteUser(owner);
    } catch (error) {
      if (!missingClerkUser(error)) throw error;
    }
    await db.query(
      "DELETE FROM hound.account_deletions WHERE clerk_instance = $1 AND owner_user_id = $2",
      [instance, owner],
    );
    return true;
  });
}

export async function processAccountDeletions() {
  if (!clerkConfigured()) return { completed: 0, failed: 0 };
  const instance = clerkInstance();
  const stopAt = Date.now() + 25_000;
  const { rows } = await database().query<{ owner_user_id: string }>(
    `SELECT owner_user_id FROM hound.account_deletions
     WHERE clerk_instance = $1 AND (purge_after IS NULL OR purge_after <= now())
     ORDER BY requested_at LIMIT 10`,
    [instance],
  );
  let completed = 0;
  let failed = 0;
  for (const { owner_user_id: owner } of rows) {
    if (Date.now() >= stopAt) break;
    try {
      if (await processDeletion(instance, owner, true)) completed += 1;
    } catch {
      failed += 1;
      console.error(
        "An account deletion could not be completed and will retry",
      );
    }
  }
  return { completed, failed };
}
