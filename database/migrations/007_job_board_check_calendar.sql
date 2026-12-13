ALTER TABLE hound.job_boards
  ADD COLUMN IF NOT EXISTS check_dates date[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS check_schedule jsonb;

WITH starts AS (
  SELECT b.id, COALESCE(b.last_checked_on,
    (now() AT TIME ZONE COALESCE(p.time_zone, 'UTC'))::date) AS start_date
  FROM hound.job_boards b
  LEFT JOIN hound.email_preferences p USING (owner_user_id)
  WHERE b.check_schedule IS NULL
)
UPDATE hound.job_boards b
SET check_dates = CASE WHEN b.last_checked_on IS NULL THEN '{}' ELSE ARRAY[b.last_checked_on] END,
  check_schedule = jsonb_build_array(jsonb_build_object(
    'start', starts.start_date, 'firstDue', starts.start_date, 'frequency', b.check_every_days
  ))
FROM starts
WHERE b.id = starts.id;
