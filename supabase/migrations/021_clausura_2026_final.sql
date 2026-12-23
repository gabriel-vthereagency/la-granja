-- Clausura 2026 — Final Seven results (played 2026-12-22)
-- Champion: Guardiola (pep). Full final table (9 seats) recorded in offline_events/offline_event_results.
--
-- Season id: a79b9ab7-4a3c-4337-afdc-21ff9210652b (Clausura 2026)
-- Name resolution: Pep = pep (Guardiola), 🕷️ = arana.
-- The 9 seats = top-8 of the regular season + Santi (9th via Fraca).

-- 1. Hall of Fame — Final Seven champion
INSERT INTO hall_of_fame (player_id, tournament_type, season_id, year)
VALUES ('pep', 'final_seven', 'a79b9ab7-4a3c-4337-afdc-21ff9210652b', 2026)
ON CONFLICT (tournament_type, season_id)
DO UPDATE SET player_id = EXCLUDED.player_id, year = EXCLUDED.year;

-- 2. Offline "final" event + full result table (one row per finalist)
DO $$
DECLARE
  v_season_id uuid := 'a79b9ab7-4a3c-4337-afdc-21ff9210652b';
  v_final_id uuid;
BEGIN
  INSERT INTO offline_events (season_id, type, date)
  VALUES (v_season_id, 'final', '2026-12-22')
  ON CONFLICT (season_id, type) DO UPDATE SET date = EXCLUDED.date
  RETURNING id INTO v_final_id;

  IF v_final_id IS NULL THEN
    SELECT id INTO v_final_id FROM offline_events
    WHERE season_id = v_season_id AND type = 'final';
  END IF;

  DELETE FROM offline_event_results WHERE offline_event_id = v_final_id;

  INSERT INTO offline_event_results (offline_event_id, player_id, position) VALUES
    (v_final_id, 'pep', 1),
    (v_final_id, 'guille', 2),
    (v_final_id, 'galle', 3),
    (v_final_id, 'cachi', 4),
    (v_final_id, 'yeti', 5),
    (v_final_id, 'arana', 6),
    (v_final_id, 'halcon', 7),
    (v_final_id, 'ari', 8),
    (v_final_id, 'santi', 9);
END $$;
