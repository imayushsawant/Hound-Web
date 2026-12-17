import "server-only";
import type { PoolClient } from "pg";
import { emptyStore, validStore, type Store } from "@/lib/domain";
import { defaultBoardReminderHour } from "@/lib/email-reminders";
import {
  changeBoardFrequency,
  initializeBoardTracking,
} from "@/lib/job-board-schedule";
import { COUNTRIES } from "@/lib/options";
import { database, transaction } from "./db";

export const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export class WorkspaceConflict extends Error {}
export class InvalidWorkspace extends Error {}
export class BoardDescriptionsUnavailable extends Error {}
const recycleBinExpired = `deleted_at IS NOT NULL
  AND (deleted_at AT TIME ZONE 'UTC') + interval '1 month' <= now() AT TIME ZONE 'UTC'`;

export function validAccountStore(input: unknown): input is Store {
  if (
    !validStore(input) ||
    input.demo ||
    !COUNTRIES.includes(input.settings.country)
  )
    return false;
  const roundIds = input.applications.flatMap((a) => a.rounds.map((r) => r.id));
  const files = input.applications.flatMap((a) =>
    a.resumeId ? [a.resumeId] : [],
  );
  return (
    input.applications.every(
      (a) => uuid.test(a.id) && a.rounds.every((r) => r.date),
    ) &&
    input.boards.every((b) => uuid.test(b.id)) &&
    [...roundIds, ...files].every((id) => uuid.test(id)) &&
    new Set(roundIds.map((id) => id.toLowerCase())).size === roundIds.length &&
    new Set(files.map((id) => id.toLowerCase())).size === files.length
  );
}

export async function loadWorkspace(
  owner: string,
  country: string,
  db: Pick<PoolClient, "query"> = database(),
) {
  const {
    rows: [snapshot],
  } = await db.query<{
    revision: number | null;
    settings: Store["settings"] | null;
    applications: Store["applications"];
    companies: Store["companies"];
    boards: Store["boards"];
  }>(
    `
    SELECT
      (SELECT revision FROM hound.workspace_settings WHERE owner_user_id = $1) AS revision,
      (SELECT jsonb_build_object('name', display_name, 'country', country, 'followUpDays', follow_up_days)
         FROM hound.workspace_settings WHERE owner_user_id = $1) AS settings,
      COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id', a.id, 'company', c.name, 'role', a.role, 'stage', a.stage,
        'location', a.location, 'source', a.source, 'url', a.job_url,
        'applied', COALESCE(a.applied_on::text, ''), 'updated', to_char(a.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'),
        'deletedAt', to_char(a.deleted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'workMode', a.work_mode, 'compensation', a.compensation, 'outcome', a.outcome,
        'withdrawalReason', a.withdrawal_reason,
        'employment', a.employment_type, 'nextAction', a.next_action_override,
        'followUpDone', a.follow_up_done, 'resumeId', a.resume_id,
        'resumeName', COALESCE(f.original_filename, ''), 'notes', a.notes_markdown,
        'offer', a.offer_details, 'rejection', a.rejection_notes,
        'rounds', COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'id', r.id, 'title', r.title, 'date', r.scheduled_on::text, 'status', r.status,
          'time', COALESCE(to_char(r.scheduled_on + r.scheduled_at, 'HH24:MI'), ''),
          'nextAction', r.next_action, 'technicalTopics', r.technical_topics, 'outcome', r.outcome,
          'prep', r.prep_notes_markdown, 'notes', r.interview_notes_markdown
        ) ORDER BY r.position, r.id) FROM hound.interview_rounds r
          WHERE r.owner_user_id = a.owner_user_id AND r.application_id = a.id), '[]')
      ) ORDER BY a.created_at DESC, a.id)
        FROM hound.applications a
        JOIN hound.companies c ON (c.owner_user_id, c.id) = (a.owner_user_id, a.company_id)
        LEFT JOIN hound.resumes f ON (f.owner_user_id, f.id) = (a.owner_user_id, a.resume_id)
        WHERE a.owner_user_id = $1 AND NOT (${recycleBinExpired})), '[]') AS applications,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'domain', domain,
        'overview', overview, 'notes', notes) ORDER BY created_at, id)
        FROM hound.companies WHERE owner_user_id = $1), '[]') AS companies,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'url', url,
        'frequency', check_every_days, 'checked', COALESCE(last_checked_on::text, ''),
        'checkDates', check_dates, 'schedule', check_schedule,
        'reminderHour', reminder_hour, 'description', COALESCE(to_jsonb(board)->>'description', '')) ORDER BY created_at, id)
        FROM hound.job_boards board WHERE owner_user_id = $1), '[]') AS boards
  `,
    [owner],
  );
  const initial = emptyStore();
  const today = new Date().toISOString().slice(0, 10);
  return {
    revision: snapshot.revision ?? 0,
    store: {
      ...initial,
      applications: snapshot.applications,
      companies: snapshot.companies,
      boards: snapshot.boards.map((board) =>
        initializeBoardTracking(board, today),
      ),
      settings: snapshot.settings ?? { ...initial.settings, country },
    },
  };
}

const fields = {
  applications: [
    "company_id",
    "role",
    "stage",
    "location",
    "source",
    "job_url",
    "employment_type",
    "work_mode",
    "compensation",
    "outcome",
    "withdrawal_reason",
    "next_action_override",
    "notes_markdown",
    "offer_details",
    "rejection_notes",
    "applied_on",
    "follow_up_done",
    "resume_id",
    "deleted_at",
  ],
  interview_rounds: [
    "application_id",
    "title",
    "scheduled_on",
    "scheduled_at",
    "next_action",
    "technical_topics",
    "outcome",
    "status",
    "position",
    "prep_notes_markdown",
    "interview_notes_markdown",
  ],
  job_boards: [
    "name",
    "url",
    "check_every_days",
    "last_checked_on",
    "check_dates",
    "check_schedule",
    "reminder_hour",
  ],
} as const;

async function syncRows(
  db: PoolClient,
  owner: string,
  table: keyof typeof fields,
  rows: ({ id: string } & Record<string, unknown>)[],
  boardDescriptions = false,
) {
  // Only the static table and column names above become SQL identifiers.
  const columns =
    table === "job_boards" && boardDescriptions
      ? [...fields.job_boards, "description"]
      : fields[table];
  const list = columns.join(", ");
  const changedId = table === "interview_rounds" ? "application_id" : "id";
  // Deletions and upserts act on disjoint ID sets from the same input.
  const changed = await db.query<{ changed_id: string }>(
    `
    WITH incoming AS (
      SELECT id, ${list} FROM jsonb_populate_recordset(NULL::hound.${table}, $2::jsonb)
    ), deleted AS (
      DELETE FROM hound.${table} AS existing WHERE owner_user_id = $1
        AND NOT EXISTS (SELECT 1 FROM incoming WHERE incoming.id = existing.id)
      RETURNING ${changedId} AS changed_id
    ), written AS (
      INSERT INTO hound.${table} AS existing (owner_user_id, id, ${list})
      SELECT $1, id, ${list} FROM incoming
      ON CONFLICT (owner_user_id, id) DO UPDATE SET
        ${columns.map((column) => `${column} = EXCLUDED.${column}`).join(", ")},
        updated_at = now()
      WHERE ROW(${columns.map((c) => `existing.${c}`).join(", ")})
        IS DISTINCT FROM ROW(${columns.map((c) => `EXCLUDED.${c}`).join(", ")})
      RETURNING ${changedId} AS changed_id
    )
    SELECT changed_id FROM deleted
    UNION ALL
    SELECT changed_id FROM written
  `,
    [owner, JSON.stringify(rows)],
  );
  return changed.rows.map((row) => row.changed_id);
}

export async function saveWorkspace(
  owner: string,
  revision: number,
  input: Store,
) {
  return transaction((db) =>
    saveWorkspaceInTransaction(db, owner, revision, input),
  );
}

export async function saveWorkspaceInTransaction(
  db: PoolClient,
  owner: string,
  revision: number,
  input: Store,
) {
  const { settings } = input;
  await db.query(
    `
      INSERT INTO hound.workspace_settings (owner_user_id, country)
      VALUES ($1, $2) ON CONFLICT (owner_user_id) DO NOTHING
    `,
    [owner, settings.country],
  );
  const version = await db.query<{ revision: number }>(
    "SELECT revision FROM hound.workspace_settings WHERE owner_user_id = $1 FOR UPDATE",
    [owner],
  );
  if (version.rows[0].revision !== revision) throw new WorkspaceConflict();

  const prior = await db.query<{
    id: string;
    resume_id: string | null;
    deleted_at: Date | null;
    withdrawal_reason: string;
    expired: boolean;
  }>(
    `SELECT id, resume_id, deleted_at, withdrawal_reason, (${recycleBinExpired}) AS expired
     FROM hound.applications WHERE owner_user_id = $1`,
    [owner],
  );
  const existingApplications = new Map(prior.rows.map((row) => [row.id, row]));
  const applications = input.applications.filter((a) => {
    const expired = existingApplications.get(a.id)?.expired;
    if (expired && !a.deletedAt) throw new WorkspaceConflict();
    return !expired;
  });
  const deletedAt = new Date().toISOString();
  const proposedFiles = applications.flatMap((a) =>
    a.resumeId ? [a.resumeId] : [],
  );
  const ready = proposedFiles.length
    ? await db.query<{ id: string; object_key: string }>(
        `
      SELECT id, object_key FROM hound.resumes WHERE owner_user_id = $1
        AND id = ANY($2::uuid[]) AND upload_status = 'ready'
    `,
        [owner, proposedFiles],
      )
    : { rows: [] };
  const fileKeys = new Map(ready.rows.map((row) => [row.id, row.object_key]));
  for (const a of applications) {
    if (
      a.resumeId &&
      existingApplications.get(a.id)?.resume_id !== a.resumeId &&
      fileKeys.get(a.resumeId)?.split("/")[1] !== a.id
    )
      throw new InvalidWorkspace();
  }

  await db.query(
    `
      INSERT INTO hound.companies AS existing (owner_user_id, name, domain, overview, notes)
      SELECT $1, name, domain, overview, notes FROM jsonb_populate_recordset(NULL::hound.companies, $2::jsonb)
      ON CONFLICT (owner_user_id, normalized_name) DO UPDATE SET
        name = EXCLUDED.name, domain = EXCLUDED.domain, overview = EXCLUDED.overview,
        notes = EXCLUDED.notes, updated_at = now()
      WHERE (existing.name, existing.domain, existing.overview, existing.notes)
        IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.domain, EXCLUDED.overview, EXCLUDED.notes)
    `,
    [
      owner,
      JSON.stringify(
        input.companies.map(({ name, domain, overview, notes }) => ({
          name,
          domain,
          overview,
          notes,
        })),
      ),
    ],
  );
  const companies = await db.query<{ id: string; name: string }>(
    "SELECT id, name FROM hound.companies WHERE owner_user_id = $1",
    [owner],
  );
  const companyIds = new Map(companies.rows.map((row) => [row.name, row.id]));
  await syncRows(
    db,
    owner,
    "applications",
    applications.map((a) => ({
      id: a.id,
      company_id: companyIds.get(a.company),
      role: a.role,
      stage: a.stage,
      location: a.location,
      source: a.source,
      job_url: a.url,
      applied_on: a.applied || null,
      employment_type: a.employment,
      work_mode: a.workMode ?? "",
      compensation: a.compensation ?? "",
      outcome: a.outcome ?? "",
      withdrawal_reason:
        a.withdrawalReason ??
        existingApplications.get(a.id)?.withdrawal_reason ??
        "",
      next_action_override: a.nextAction,
      follow_up_done: a.followUpDone,
      resume_id: a.resumeId,
      notes_markdown: a.notes,
      offer_details: a.offer,
      rejection_notes: a.rejection,
      deleted_at: a.deletedAt
        ? (existingApplications.get(a.id)?.deleted_at ?? deletedAt)
        : null,
    })),
  );
  const roundChanges = await syncRows(
    db,
    owner,
    "interview_rounds",
    applications.flatMap((a) =>
      a.rounds.map((r, position) => ({
        id: r.id,
        application_id: a.id,
        title: r.title,
        scheduled_on: r.date,
        scheduled_at: r.time || null,
        next_action: r.nextAction ?? "",
        technical_topics: r.technicalTopics ?? "",
        outcome: r.outcome ?? "",
        status: r.status,
        position,
        prep_notes_markdown: r.prep,
        interview_notes_markdown: r.notes,
      })),
    ),
  );
  if (applications.length)
    await db.query(
      `
      UPDATE hound.applications AS application SET updated_at = now()
      FROM jsonb_to_recordset($3::jsonb) AS activity(id uuid, updated text)
      WHERE application.owner_user_id = $1 AND application.id = activity.id
        AND (
          application.id = ANY($2::uuid[])
          OR (
            activity.updated > to_char(application.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD')
            AND activity.updated <= to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
          )
        )
    `,
      [
        owner,
        roundChanges,
        JSON.stringify(
          applications.map(({ id, updated }) => ({ id, updated })),
        ),
      ],
    );
  // Workspace saves continue to work while the optional board-description migration rolls out.
  const boardDescriptions =
    input.boards.length > 0 &&
    (
      await db.query<{ available: boolean }>(
        `SELECT EXISTS (SELECT 1 FROM pg_attribute
     WHERE attrelid = 'hound.job_boards'::regclass AND attname = 'description' AND NOT attisdropped) AS available`,
      )
    ).rows[0].available;
  if (!boardDescriptions && input.boards.some((board) => board.description)) {
    throw new BoardDescriptionsUnavailable();
  }
  // Older snapshots omit tracking fields. Keep the history already saved for those boards.
  const legacyBoardIds = input.boards
    .filter((board) => !board.schedule || !board.checkDates)
    .map((board) => board.id);
  type Tracking = Pick<
    Store["boards"][number],
    "id" | "checked" | "checkDates" | "schedule" | "frequency"
  >;
  const storedTracking = legacyBoardIds.length
    ? (
        await db.query<Tracking>(
          `SELECT id, COALESCE(last_checked_on::text, '') AS checked,
            to_jsonb(check_dates) AS "checkDates", check_schedule AS schedule, check_every_days AS frequency
           FROM hound.job_boards WHERE owner_user_id = $1 AND id = ANY($2::uuid[])`,
          [owner, legacyBoardIds],
        )
      ).rows
    : [];
  const trackingById = new Map(storedTracking.map((board) => [board.id, board]));
  const today = new Date().toISOString().slice(0, 10);
  await syncRows(
    db,
    owner,
    "job_boards",
    input.boards.map((b) => {
      const previous = trackingById.get(b.id);
      const schedule =
        b.schedule ??
        (previous &&
          changeBoardFrequency({ ...b, ...previous }, b.frequency, today).schedule);
      const checkDates =
        b.checkDates ??
        (previous && [...(previous.checkDates ?? []), previous.checked]);
      const tracked = initializeBoardTracking({ ...b, schedule, checkDates }, today);
      return {
        id: b.id,
        name: b.name,
        url: b.url,
        description: b.description ?? "",
        check_every_days: b.frequency,
        last_checked_on: tracked.checked || null,
        check_dates: tracked.checkDates,
        check_schedule: tracked.schedule,
        reminder_hour: b.reminderHour ?? defaultBoardReminderHour,
      };
    }),
    boardDescriptions,
  );
  await db.query(
    "DELETE FROM hound.companies WHERE owner_user_id = $1 AND NOT (name = ANY($2::text[]))",
    [owner, input.companies.map((c) => c.name)],
  );
  const removed = prior.rows.flatMap(({ resume_id }) =>
    resume_id && !proposedFiles.includes(resume_id) ? [resume_id] : [],
  );
  if (removed.length)
    await db.query(
      `
      UPDATE hound.resumes SET upload_status = 'delete_pending', updated_at = now()
      WHERE owner_user_id = $1 AND id = ANY($2::uuid[])
    `,
      [owner, removed],
    );
  await db.query(
    `
      UPDATE hound.workspace_settings SET display_name = $2, country = $3,
        follow_up_days = $4, revision = revision + 1, updated_at = now()
      WHERE owner_user_id = $1
    `,
    [owner, settings.name, settings.country, settings.followUpDays],
  );
  return revision + 1;
}

export async function purgeExpiredApplications(owner?: string) {
  return transaction(async (db) => {
    const { rows } = await db.query<{ owner_user_id: string }>(
      `
      SELECT s.owner_user_id FROM hound.workspace_settings s
      WHERE ($1::text IS NULL OR s.owner_user_id = $1)
        AND EXISTS (
          SELECT 1 FROM hound.applications
          WHERE owner_user_id = s.owner_user_id AND ${recycleBinExpired}
        )
      ORDER BY s.owner_user_id LIMIT 50 FOR UPDATE SKIP LOCKED
    `,
      [owner ?? null],
    );
    if (!rows.length) return 0;

    const owners = rows.map((row) => row.owner_user_id);
    const { rows: expired } = await db.query<{
      owner_user_id: string;
      resume_id: string | null;
    }>(
      `
      DELETE FROM hound.applications
      WHERE owner_user_id = ANY($1::text[]) AND ${recycleBinExpired}
      RETURNING owner_user_id, resume_id
    `,
      [owners],
    );
    const files = expired.flatMap((a) => (a.resume_id ? [a.resume_id] : []));
    if (files.length)
      await db.query(
        `UPDATE hound.resumes SET upload_status = 'delete_pending', updated_at = now()
         WHERE owner_user_id = ANY($1::text[]) AND id = ANY($2::uuid[])`,
        [owners, files],
      );
    if (expired.length)
      await db.query(
        `UPDATE hound.workspace_settings SET revision = revision + 1, updated_at = now()
         WHERE owner_user_id = ANY($1::text[])`,
        [[...new Set(expired.map((a) => a.owner_user_id))]],
      );
    return expired.length;
  });
}
