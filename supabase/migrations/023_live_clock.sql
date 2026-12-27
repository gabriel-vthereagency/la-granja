-- Migration 023: the clock belongs to the control's orders, not to the timer page
--
-- Until now the timer page counted the seconds and saved them every 10 s. If it
-- lost the connection or was reloaded, the night's clock went back.
--
-- Now an order from the control (start, pause, change level) stores the level,
-- the seconds left and WHEN it was given, stamped by the database. Every screen
-- works out the current time from that, so nobody has to keep a page open and
-- nobody has to write while the clock runs.
--
-- Only adds things: nothing already stored changes, and pages still open with
-- the previous version keep working (their writes get stamped too).

ALTER TABLE live_tournament_state
  ADD COLUMN IF NOT EXISTS clock_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS started_at timestamptz;

COMMENT ON COLUMN live_tournament_state.clock_at IS
  'When current_level, time_remaining and is_paused were true. Write NULL to stamp an order that leaves the three as they were.';
COMMENT ON COLUMN live_tournament_state.started_at IS
  'First start of the night. NULL while nothing has started.';

-- 1. Stamp every clock order with the time of the database: the clocks of the
--    phones and of the TV do not have to agree.
CREATE OR REPLACE FUNCTION stamp_live_clock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $$
BEGIN
  IF NEW.clock_at IS NULL
    OR (NEW.current_level, NEW.time_remaining, NEW.is_paused)
      IS DISTINCT FROM (OLD.current_level, OLD.time_remaining, OLD.is_paused)
  THEN
    NEW.clock_at := clock_timestamp();
  END IF;

  IF NOT NEW.is_paused AND NEW.started_at IS NULL THEN
    NEW.started_at := clock_timestamp();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS live_tournament_state_clock ON live_tournament_state;
CREATE TRIGGER live_tournament_state_clock
  BEFORE UPDATE ON live_tournament_state
  FOR EACH ROW EXECUTE FUNCTION stamp_live_clock();

-- 2. The whole night in one read: state and players from the same instant, and
--    the database's time to measure how far off this device's clock is.
CREATE OR REPLACE FUNCTION live_tournament()
RETURNS jsonb
LANGUAGE sql
VOLATILE
SET search_path TO 'public', 'pg_catalog'
AS $$
  SELECT jsonb_build_object(
    'now', clock_timestamp(),
    'state', to_jsonb(s),
    'players', COALESCE(
      (
        SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id)
        FROM live_tournament_players p
        WHERE p.tournament_state_id = s.id
      ),
      '[]'::jsonb
    )
  )
  FROM live_tournament_state s
  LIMIT 1;
$$;
