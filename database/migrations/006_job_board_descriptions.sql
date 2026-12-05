ALTER TABLE hound.job_boards
  ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT ''
  CHECK (char_length(description) <= 500);
