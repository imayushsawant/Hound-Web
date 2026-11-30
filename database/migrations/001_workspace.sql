CREATE SCHEMA hound;
REVOKE ALL ON SCHEMA hound FROM PUBLIC, anon, authenticated;

CREATE TABLE hound.workspace_settings (
  owner_user_id text PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  country text NOT NULL,
  follow_up_days integer NOT NULL DEFAULT 7 CHECK (follow_up_days > 0),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE hound.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL REFERENCES hound.workspace_settings ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> ''),
  normalized_name text GENERATED ALWAYS AS (lower(btrim(name))) STORED,
  domain text NOT NULL DEFAULT '',
  overview text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, id),
  UNIQUE (owner_user_id, normalized_name)
);

CREATE TABLE hound.resumes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id text NOT NULL REFERENCES hound.workspace_settings ON DELETE RESTRICT,
  object_key text NOT NULL UNIQUE,
  original_filename text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN (
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  upload_status text NOT NULL DEFAULT 'pending'
    CHECK (upload_status IN ('pending', 'ready', 'delete_pending')),
  upload_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, id)
);

CREATE TABLE hound.applications (
  id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES hound.workspace_settings ON DELETE CASCADE,
  company_id uuid NOT NULL,
  role text NOT NULL CHECK (btrim(role) <> ''),
  stage text NOT NULL CHECK (stage IN (
    'Saved', 'Applied', 'Screening', 'OA', 'Interview',
    'Offer', 'Rejected', 'Ghosted', 'Withdrawn'
  )),
  location text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT '',
  job_url text NOT NULL DEFAULT '',
  employment_type text NOT NULL DEFAULT '',
  next_action_override text NOT NULL DEFAULT '',
  notes_markdown text NOT NULL DEFAULT '',
  offer_details text NOT NULL DEFAULT '',
  rejection_notes text NOT NULL DEFAULT '',
  applied_on date,
  follow_up_done boolean NOT NULL DEFAULT false,
  resume_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, id),
  UNIQUE (owner_user_id, resume_id),
  FOREIGN KEY (owner_user_id, company_id) REFERENCES hound.companies (owner_user_id, id),
  FOREIGN KEY (owner_user_id, resume_id) REFERENCES hound.resumes (owner_user_id, id)
);

CREATE TABLE hound.interview_rounds (
  id uuid PRIMARY KEY,
  owner_user_id text NOT NULL,
  application_id uuid NOT NULL,
  title text NOT NULL CHECK (btrim(title) <> ''),
  scheduled_on date NOT NULL,
  status text NOT NULL CHECK (status IN ('Upcoming', 'Completed', 'Skipped')),
  position integer NOT NULL CHECK (position >= 0),
  prep_notes_markdown text NOT NULL DEFAULT '',
  interview_notes_markdown text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, id),
  FOREIGN KEY (owner_user_id, application_id)
    REFERENCES hound.applications (owner_user_id, id) ON DELETE CASCADE
);

CREATE TABLE hound.job_boards (
  id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES hound.workspace_settings ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> ''),
  url text NOT NULL,
  check_every_days integer NOT NULL CHECK (check_every_days > 0),
  last_checked_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, id)
);

CREATE INDEX applications_company_idx ON hound.applications (owner_user_id, company_id);
CREATE INDEX applications_updated_idx ON hound.applications (owner_user_id, updated_at DESC);
CREATE INDEX interview_rounds_application_idx ON hound.interview_rounds (owner_user_id, application_id, position);
CREATE INDEX job_boards_owner_idx ON hound.job_boards (owner_user_id);
CREATE INDEX resume_cleanup_idx ON hound.resumes (owner_user_id, upload_status, upload_expires_at);

ALTER TABLE hound.workspace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.interview_rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.job_boards ENABLE ROW LEVEL SECURITY;
ALTER TABLE hound.resumes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA hound FROM PUBLIC, anon, authenticated;
