CREATE TABLE IF NOT EXISTS hound.account_deletions (
  clerk_instance text NOT NULL,
  owner_user_id text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  purge_after timestamptz,
  PRIMARY KEY (clerk_instance, owner_user_id)
);

ALTER TABLE hound.account_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hound.account_deletions FROM PUBLIC, anon, authenticated;

ALTER TABLE hound.email_deliveries ADD COLUMN IF NOT EXISTS owner_user_id text;
CREATE INDEX IF NOT EXISTS email_deliveries_owner_idx
  ON hound.email_deliveries (owner_user_id) WHERE owner_user_id IS NOT NULL;
