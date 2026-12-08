-- Customer responses to alternative proposals, and reliable / retryable notification delivery.
--
-- Idempotent on purpose: some databases already received an equivalent change earlier (recorded as
-- 006_alternative_responses / 007_notification_retries / 008_notification_attempts_repair), so every
-- statement here is safe to run on top of that and on a database that never had it. No earlier migration is touched.

-- ---------- Alternative proposals: the customer's answer ----------
-- PENDING    waiting for the customer (at most one per booking)
-- ACCEPTED / DECLINED   the customer's answer; responded_at is set with it
-- SUPERSEDED the proposal was replaced, withdrawn or overtaken (booking cancelled / quoted) without an answer
ALTER TABLE booking_alternatives
  ADD COLUMN IF NOT EXISTS response_status text NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS responded_at    timestamptz;

-- Existing proposals: only the latest proposal of a booking that is still waiting can stay PENDING
UPDATE booking_alternatives a SET response_status = 'SUPERSEDED'
WHERE a.response_status = 'PENDING'
  AND (
    NOT EXISTS (SELECT 1 FROM bookings b WHERE b.id = a.booking_id AND b.status = 'ALTERNATIVE_PROPOSED')
    OR a.id <> (SELECT x.id FROM booking_alternatives x WHERE x.booking_id = a.booking_id ORDER BY x.created_at DESC, x.id DESC LIMIT 1)
  );

ALTER TABLE booking_alternatives DROP CONSTRAINT IF EXISTS booking_alternatives_response_status_check;
ALTER TABLE booking_alternatives ADD CONSTRAINT booking_alternatives_response_status_check
  CHECK (response_status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'SUPERSEDED'));

ALTER TABLE booking_alternatives DROP CONSTRAINT IF EXISTS booking_alternatives_response_time_check;
ALTER TABLE booking_alternatives ADD CONSTRAINT booking_alternatives_response_time_check
  CHECK ((response_status IN ('ACCEPTED', 'DECLINED')) = (responded_at IS NOT NULL));

-- A booking can only wait for one answer at a time, so a duplicate or outdated response cannot slip through
CREATE UNIQUE INDEX IF NOT EXISTS booking_alternatives_one_pending_key
  ON booking_alternatives (booking_id) WHERE response_status = 'PENDING';

-- ---------- Notification log: deduplication and retries ----------
-- delivery_key      one logical message (template + the thing it is about); a second attempt to log it is ignored
-- delivery_payload  exactly what was handed to the provider, so a failed message can be re-sent unchanged
-- attempts          how many times the provider was called for this message
ALTER TABLE notification_log
  ADD COLUMN IF NOT EXISTS delivery_key     text,
  ADD COLUMN IF NOT EXISTS delivery_payload jsonb,
  ADD COLUMN IF NOT EXISTS attempts         integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at  timestamptz;

-- Rows logged before this change were each sent (or skipped / failed) once
UPDATE notification_log SET attempts = 1, last_attempt_at = COALESCE(last_attempt_at, created_at)
WHERE attempts = 0 AND status <> 'PENDING';

-- PENDING = claimed and being sent; it becomes SENT / FAILED / SKIPPED when the provider answers
ALTER TABLE notification_log DROP CONSTRAINT IF EXISTS notification_log_status_check;
ALTER TABLE notification_log ADD CONSTRAINT notification_log_status_check
  CHECK (status IN ('PENDING', 'SENT', 'FAILED', 'SKIPPED'));

CREATE UNIQUE INDEX IF NOT EXISTS notification_log_delivery_key_key ON notification_log (delivery_key);
