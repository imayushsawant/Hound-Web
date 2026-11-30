ALTER TABLE hound.applications
  ADD COLUMN IF NOT EXISTS work_mode text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS compensation text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS outcome text NOT NULL DEFAULT '';

ALTER TABLE hound.interview_rounds
  ADD COLUMN IF NOT EXISTS scheduled_at time without time zone,
  ADD COLUMN IF NOT EXISTS next_action text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS technical_topics text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS outcome text NOT NULL DEFAULT '';
