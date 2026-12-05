
ALTER TABLE hound.job_boards
  ADD COLUMN IF NOT EXISTS reminder_hour smallint NOT NULL DEFAULT 9 CHECK (reminder_hour BETWEEN 0 AND 23);

CREATE TABLE IF NOT EXISTS hound.email_preferences (
  owner_user_id text PRIMARY KEY,
  access text NOT NULL DEFAULT 'unapproved' CHECK (access IN ('unapproved', 'approved', 'revoked')),
  interviews boolean NOT NULL DEFAULT false,
  boards boolean NOT NULL DEFAULT false,
  time_zone text,
  requested_at timestamptz,
  CHECK (NOT (interviews OR boards) OR time_zone IS NOT NULL),
  CHECK (requested_at IS NULL OR (access = 'unapproved' AND (interviews OR boards)))
);

ALTER TABLE hound.email_preferences
  ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0);

CREATE INDEX IF NOT EXISTS email_preferences_pending_idx
  ON hound.email_preferences (requested_at, owner_user_id)
  WHERE requested_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS hound.email_deliveries (
  delivery_key text PRIMARY KEY,
  category text NOT NULL CHECK (category IN ('interviews', 'boards')),
  budget_day date NOT NULL,
  payload_hash text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  state text NOT NULL CHECK (state IN ('sending', 'retry', 'sent', 'failed')),
  provider_id text
);

CREATE INDEX IF NOT EXISTS email_deliveries_budget_idx ON hound.email_deliveries (budget_day, category);

ALTER TABLE hound.email_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.email_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hound.email_preferences, hound.email_deliveries FROM PUBLIC, anon, authenticated;
