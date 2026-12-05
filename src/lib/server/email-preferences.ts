import "server-only";
import {
  defaultEmailPreferences,
  isTimeZone,
  type EmailPreferences,
  type EmailPreferencesInput,
  type ReminderCategory,
} from "../email-reminders";
import { database, transaction } from "./db";

type ClerkEmail = {
  primaryEmailAddress: {
    emailAddress: string;
    verification: { status: string } | null;
  } | null;
};

export function verifiedPrimaryEmail(user: ClerkEmail | null): string | null {
  const primary = user?.primaryEmailAddress;
  return primary?.verification?.status === "verified"
    ? primary.emailAddress
    : null;
}

export function isEmailAdmin(userId: string | null | undefined) {
  return Boolean(
    userId &&
    process.env.EMAIL_ADMIN_USER_IDS?.split(",").some(
      (id) => id.trim() === userId,
    ),
  );
}

const preferenceColumns = `access, interviews, boards, revision, time_zone AS "timeZone",
  to_char(requested_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "requestedAt"`;

export async function loadEmailPreferences(owner: string) {
  const { rows } = await database().query<EmailPreferences>(
    `SELECT ${preferenceColumns} FROM hound.email_preferences WHERE owner_user_id = $1`,
    [owner],
  );
  return rows[0] ?? defaultEmailPreferences;
}

export class UnsupportedReminderTimeZone extends Error {}
export class UnverifiedReminderEmail extends Error {}
export class EmailPreferenceConflict extends Error {}

export async function saveEmailPreferences(
  owner: string,
  input: EmailPreferencesInput,
  hasVerifiedEmail: boolean,
) {
  return transaction(async (db) => {
    if (input.timeZone) {
      const { rowCount } = await db.query(
        "SELECT 1 FROM pg_timezone_names WHERE name = $1",
        [input.timeZone],
      );
      if (!rowCount) throw new UnsupportedReminderTimeZone();
    }
    await db.query(
      "INSERT INTO hound.email_preferences (owner_user_id) VALUES ($1) ON CONFLICT DO NOTHING",
      [owner],
    );
    const {
      rows: [before],
    } = await db.query<EmailPreferences>(
      `SELECT ${preferenceColumns} FROM hound.email_preferences WHERE owner_user_id = $1 FOR UPDATE`,
      [owner],
    );
    if (input.revision !== before.revision) throw new EmailPreferenceConflict();
    const wantsEmails = input.interviews || input.boards;
    if (
      !hasVerifiedEmail &&
      ((input.interviews && !before.interviews) ||
        (input.boards && !before.boards) ||
        (input.requestAgain && wantsEmails))
    ) {
      throw new UnverifiedReminderEmail();
    }
    const access =
      before.access === "revoked" && input.requestAgain && wantsEmails
        ? "unapproved"
        : before.access;
    const requestCreated =
      wantsEmails && access === "unapproved" && !before.requestedAt;
    const {
      rows: [preferences],
    } = await db.query<EmailPreferences>(
      `UPDATE hound.email_preferences
       SET interviews = $2, boards = $3, time_zone = $4, access = $5, revision = revision + 1,
           requested_at = CASE WHEN $5 = 'unapproved' AND ($2 OR $3) THEN
             COALESCE(requested_at, clock_timestamp()) END
       WHERE owner_user_id = $1 RETURNING ${preferenceColumns}`,
      [owner, input.interviews, input.boards, input.timeZone, access],
    );
    return { preferences, requestCreated };
  });
}

export function parseEmailPreferences(
  input: unknown,
): EmailPreferencesInput | null {
  if (!input || typeof input !== "object") return null;
  const { interviews, boards, timeZone, revision, requestAgain } =
    input as Partial<EmailPreferencesInput>;
  if (
    typeof interviews !== "boolean" ||
    typeof boards !== "boolean" ||
    typeof revision !== "number" ||
    !Number.isSafeInteger(revision) ||
    revision < 0 ||
    (timeZone !== null && !isTimeZone(timeZone)) ||
    ((interviews || boards) && !timeZone) ||
    (requestAgain !== undefined && typeof requestAgain !== "boolean")
  ) {
    return null;
  }
  return { interviews, boards, timeZone, revision, requestAgain };
}

export async function setEmailAccess(owner: string, approved: boolean) {
  await database().query(
    `INSERT INTO hound.email_preferences (owner_user_id, access) VALUES ($1, $2)
     ON CONFLICT (owner_user_id) DO UPDATE SET access = EXCLUDED.access, requested_at = NULL`,
    [owner, approved ? "approved" : "revoked"],
  );
}

export async function unsubscribeFromReminders(
  owner: string,
  category: ReminderCategory,
) {
  const otherCategory = category === "boards" ? "interviews" : "boards";
  await database().query(
    `UPDATE hound.email_preferences
     SET ${category} = false, revision = revision + 1,
         requested_at = CASE WHEN ${otherCategory} THEN requested_at END
     WHERE owner_user_id = $1 AND ${category}`,
    [owner],
  );
}

type AccountPreferences = EmailPreferences & { owner: string };

export async function accountEmailPreferences(owners: string[]) {
  const { rows } = await database().query<AccountPreferences>(
    `SELECT owner_user_id AS owner, ${preferenceColumns}
     FROM hound.email_preferences WHERE owner_user_id = ANY($1::text[])`,
    [owners],
  );
  return new Map(rows.map(({ owner, ...preferences }) => [owner, preferences]));
}

export async function pendingEmailRequests(limit: number, offset: number) {
  return transaction(async (db) => {
    const {
      rows: [{ total }],
    } = await db.query<{ total: number }>(
      "SELECT count(*)::int AS total FROM hound.email_preferences WHERE requested_at IS NOT NULL",
    );
    const { rows } = await db.query<AccountPreferences>(
      `SELECT owner_user_id AS owner, ${preferenceColumns}
       FROM hound.email_preferences WHERE requested_at IS NOT NULL
       ORDER BY requested_at, owner_user_id LIMIT $1 OFFSET $2`,
      [limit, offset],
    );
    return { rows, total };
  });
}
