ALTER TABLE hound.companies
  ADD COLUMN IF NOT EXISTS favicon_url text NOT NULL DEFAULT '';
