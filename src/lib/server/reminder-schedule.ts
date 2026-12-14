import "server-only";
import type { PoolClient } from "pg";
import type { ReminderCategory } from "@/lib/email-reminders";
import { database } from "./db";

type Delivery = { key: string; owner: string };
export type DueReminder = Delivery &
  (
    | {
        category: "interviews";
        content: {
          title: string;
          role: string;
          company: string;
          scheduledOn: string;
        };
      }
    | { category: "boards"; content: { name: string; url: string }[] }
  );

const localSlot = `WITH tick AS (
  SELECT COALESCE($1::timestamptz, clock_timestamp()) AS instant
), eligible AS (
  SELECT p.owner_user_id, p.time_zone, p.interviews, p.boards, tick.instant,
    (tick.instant AT TIME ZONE p.time_zone)::date AS local_date
  FROM hound.email_preferences p CROSS JOIN tick
  WHERE p.access = 'approved' AND (p.interviews OR p.boards)
    AND ($2::text IS NULL OR p.owner_user_id = $2)
), interview_slots AS (
  SELECT e.owner_user_id AS owner, 'interviews' AS category,
    'interview:' || r.id || ':' || r.scheduled_on AS slot_key,
    (e.local_date + time '09:00') AT TIME ZONE e.time_zone AS due_at, e.instant,
    jsonb_build_object('title', r.title, 'role', a.role, 'company', c.name,
      'scheduledOn', r.scheduled_on::text) AS content
  FROM eligible e
  JOIN hound.interview_rounds r ON r.owner_user_id = e.owner_user_id
    AND r.status = 'Upcoming' AND r.scheduled_on = e.local_date + 1
  JOIN hound.applications a ON (a.owner_user_id, a.id) = (r.owner_user_id, r.application_id)
  JOIN hound.companies c ON (c.owner_user_id, c.id) = (a.owner_user_id, a.company_id)
  WHERE e.interviews AND a.deleted_at IS NULL
    AND a.stage NOT IN ('Rejected', 'Withdrawn', 'Ghosted')
), due_boards AS (
  SELECT e.owner_user_id AS owner, b.id, b.name, b.url, e.instant, e.time_zone,
    (e.local_date + make_time(b.reminder_hour, 0, 0)) AT TIME ZONE e.time_zone AS due_at
  FROM eligible e JOIN hound.job_boards b USING (owner_user_id)
  LEFT JOIN LATERAL (
    SELECT (period->>'firstDue')::date AS first_due, (period->>'frequency')::int AS frequency
    FROM jsonb_array_elements(b.check_schedule) AS period
    WHERE (period->>'start')::date <= e.local_date
    ORDER BY (period->>'start')::date DESC LIMIT 1
  ) schedule ON true
  CROSS JOIN LATERAL (
    SELECT e.local_date - COALESCE(schedule.first_due, b.last_checked_on,
      (b.created_at AT TIME ZONE e.time_zone)::date) AS days_elapsed
  ) cadence
  WHERE e.boards
    AND (b.check_schedule IS NULL OR schedule.first_due IS NOT NULL)
    AND cadence.days_elapsed >= CASE
      WHEN b.check_schedule IS NULL AND b.last_checked_on IS NOT NULL THEN b.check_every_days
      ELSE 0
    END
    AND cadence.days_elapsed % COALESCE(schedule.frequency, b.check_every_days) = 0
    AND b.last_checked_on IS DISTINCT FROM e.local_date
    AND NOT (e.local_date = ANY(b.check_dates))
), board_slots AS (
  SELECT owner, 'boards' AS category,
    'boards:' || owner || ':' || to_char(due_at AT TIME ZONE time_zone, 'YYYY-MM-DD"T"HH24') AS slot_key,
    due_at, instant, jsonb_agg(jsonb_build_object('name', name, 'url', url) ORDER BY name, id) AS content
  FROM due_boards
  GROUP BY owner, instant, time_zone, due_at
), due AS (
  SELECT * FROM interview_slots UNION ALL SELECT * FROM board_slots
), keyed AS (
  SELECT encode(sha256(convert_to(slot_key, 'UTF8')), 'hex') AS key, owner, category, due_at, instant, content
  FROM due
  WHERE instant >= due_at AND instant < due_at + interval '1 hour'
)`;

export async function dueReminders(
  db: Pick<PoolClient, "query"> = database(),
  options: { owner?: string; key?: string; at?: Date } = {},
) {
  const { rows } = await db.query<DueReminder>(
    `${localSlot}
     SELECT candidate.key, owner, candidate.category, content
     FROM keyed candidate
     LEFT JOIN hound.email_deliveries delivery ON delivery.delivery_key = candidate.key
     WHERE CASE WHEN $3::text IS NULL THEN
       delivery.delivery_key IS NULL OR (
         delivery.budget_day = (candidate.instant AT TIME ZONE 'UTC')::date
         AND (delivery.state = 'retry' OR (
           delivery.state = 'sending' AND delivery.started_at <= candidate.instant - interval '2 minutes'
         ))
       )
     ELSE candidate.key = $3 END
     ORDER BY (candidate.category = 'interviews') DESC, due_at, candidate.key
     LIMIT 120`,
    [options.at ?? null, options.owner ?? null, options.key ?? null],
  );
  return rows;
}

export type ReminderLimits = {
  daily: number;
  monthly: number;
  boardDaily: number;
  boardMonthly: number;
};

type Reservation = "new" | "retry" | "quota" | "claimed";

export async function reserveReminder(
  db: PoolClient,
  owner: string,
  key: string,
  category: ReminderCategory,
  hash: string,
  limits: ReminderLimits,
): Promise<Reservation> {
  // Keep the quota check and the reservation atomic across overlapping cron calls.
  await db.query("SELECT pg_advisory_xact_lock(81739320)");
  const {
    rows: [prior],
  } = await db.query<{ hash: string; canRetry: boolean }>(
    `SELECT payload_hash AS hash,
        budget_day = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date
        AND (state = 'retry' OR (state = 'sending' AND started_at <= clock_timestamp() - interval '2 minutes')) AS "canRetry"
     FROM hound.email_deliveries WHERE delivery_key = $1`,
    [key],
  );
  if (prior) {
    if (!prior.canRetry || prior.hash !== hash) return "claimed";
    await db.query(
      "UPDATE hound.email_deliveries SET state = 'sending', started_at = clock_timestamp() WHERE delivery_key = $1",
      [key],
    );
    return "retry";
  }
  const {
    rows: [usage],
  } = await db.query<ReminderLimits>(
    `WITH budget AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS today)
     SELECT count(*)::int AS monthly,
       count(*) FILTER (WHERE budget_day = today)::int AS daily,
       count(*) FILTER (WHERE category = 'boards')::int AS "boardMonthly",
       count(*) FILTER (WHERE category = 'boards' AND budget_day = today)::int AS "boardDaily"
     FROM hound.email_deliveries CROSS JOIN budget
     WHERE budget_day >= date_trunc('month', today::timestamp)::date AND budget_day <= today`,
  );
  if (
    usage.daily >= limits.daily ||
    usage.monthly >= limits.monthly ||
    (category === "boards" &&
      (usage.boardDaily >= limits.boardDaily ||
        usage.boardMonthly >= limits.boardMonthly))
  ) {
    return "quota";
  }
  await db.query(
    `INSERT INTO hound.email_deliveries (delivery_key, category, budget_day, payload_hash, state, owner_user_id)
     VALUES ($1, $2, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, $3, 'sending', $4)`,
    [key, category, hash, owner],
  );
  return "new";
}
