ALTER TABLE hound.applications
  ADD COLUMN IF NOT EXISTS withdrawal_reason text NOT NULL DEFAULT '';
