ALTER TABLE hound.applications
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

CREATE INDEX IF NOT EXISTS applications_recycle_bin_expiry_idx
  ON hound.applications (((deleted_at AT TIME ZONE 'UTC') + interval '1 month'), owner_user_id)
  WHERE deleted_at IS NOT NULL;
