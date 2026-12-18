-- OPTIONAL hardening — run once on your Neon database (SQL Editor).
-- Makes the audit trail tamper-resistant: activity_logs rows can be added
-- but never edited. (Deleting is still possible so that deleting a user,
-- which cascades to their log rows, keeps working.)
--
-- To undo:  DROP TRIGGER activity_logs_no_update ON activity_logs;

CREATE OR REPLACE FUNCTION prevent_activity_log_update() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'activity_logs is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS activity_logs_no_update ON activity_logs;
CREATE TRIGGER activity_logs_no_update
  BEFORE UPDATE ON activity_logs
  FOR EACH ROW EXECUTE FUNCTION prevent_activity_log_update();
