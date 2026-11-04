-- Fix: jugadores duplicados en Clausura 2026 (fechas 13 y 14). NO ES UNA MIGRACIÓN.
--
-- Al cargar la lista de WhatsApp se crearon jugadores nuevos en vez de
-- asignarlos a los existentes:
--   rastita ("Rastita (🇧🇷 L)") -> rasta   (fechas 13 y 14)
--   sal     ("Sal ve bien")      -> franm   (fechas 13 y 14; franm se muestra como "Sal")
--   cachi-1 ("Sensei")           -> cachi   (fecha 13; el nombre oficial cargado fue "Cachi")
--
-- Verificación previa hecha: en cada una de esas fechas el jugador original no
-- tiene resultado, así que no hay conflicto con unique (event_id, player_id).
-- Las posiciones y puntos de cada fecha no cambian; solo cambia a quién se le
-- atribuyen. Las vistas (season_standings, player_*_stats) se actualizan solas.

BEGIN;

-- Estado previo (para control)
SELECT player_id, player_name, events_played, total_points, position
FROM season_standings
WHERE season_id = (SELECT id FROM seasons WHERE type = 'clausura' AND year = 2026)
  AND player_id IN ('rasta','rastita','franm','sal','cachi','cachi-1')
ORDER BY position;

-- 1. Resultados de fechas
UPDATE event_results SET player_id = 'rasta' WHERE player_id = 'rastita';
UPDATE event_results SET player_id = 'franm' WHERE player_id = 'sal';
UPDATE event_results SET player_id = 'cachi' WHERE player_id = 'cachi-1';

-- 2. Jugadores del torneo en vivo
UPDATE live_tournament_players SET player_id = 'rasta' WHERE player_id = 'rastita';
UPDATE live_tournament_players SET player_id = 'franm' WHERE player_id = 'sal';
UPDATE live_tournament_players SET player_id = 'cachi' WHERE player_id = 'cachi-1';

-- 3. Aliases de WhatsApp (quedan apuntando al jugador original para la próxima carga)
UPDATE player_aliases SET player_id = 'rasta' WHERE player_id = 'rastita';
UPDATE player_aliases SET player_id = 'franm' WHERE player_id = 'sal';
UPDATE player_aliases SET player_id = 'cachi' WHERE player_id = 'cachi-1';

-- 4. Defensivo: campeón del estado en vivo
UPDATE live_tournament_state SET champion_id = 'rasta' WHERE champion_id = 'rastita';
UPDATE live_tournament_state SET champion_id = 'franm' WHERE champion_id = 'sal';
UPDATE live_tournament_state SET champion_id = 'cachi' WHERE champion_id = 'cachi-1';

-- 5. Abortar si quedó alguna referencia (el DELETE de players cascadea a event_results)
DO $$
DECLARE v_refs integer;
BEGIN
  SELECT
    (SELECT count(*) FROM event_results WHERE player_id IN ('rastita','sal','cachi-1')) +
    (SELECT count(*) FROM live_tournament_players WHERE player_id IN ('rastita','sal','cachi-1')) +
    (SELECT count(*) FROM player_aliases WHERE player_id IN ('rastita','sal','cachi-1')) +
    (SELECT count(*) FROM offline_event_results WHERE player_id IN ('rastita','sal','cachi-1')) +
    (SELECT count(*) FROM hall_of_fame WHERE player_id IN ('rastita','sal','cachi-1')) +
    (SELECT count(*) FROM live_tournament_state WHERE champion_id IN ('rastita','sal','cachi-1'))
  INTO v_refs;
  IF v_refs <> 0 THEN
    RAISE EXCEPTION 'Quedan % referencias a los jugadores duplicados', v_refs;
  END IF;
END $$;

-- 6. Borrar los jugadores duplicados
DELETE FROM players WHERE id IN ('rastita','sal','cachi-1');

-- Estado final (para control)
SELECT player_id, player_name, events_played, total_points, position
FROM season_standings
WHERE season_id = (SELECT id FROM seasons WHERE type = 'clausura' AND year = 2026)
  AND player_id IN ('rasta','franm','cachi')
ORDER BY position;

COMMIT;

-- Si hiciera falta revertir solo a Cachi (si "Sensei" fuera otra persona):
--   INSERT INTO players (id, name) VALUES ('cachi-1', 'Sensei');
--   UPDATE event_results SET player_id = 'cachi-1'
--     WHERE player_id = 'cachi' AND event_id = (SELECT id FROM event_nights
--       WHERE season_id = (SELECT id FROM seasons WHERE type='clausura' AND year=2026) AND number = 13);
--   UPDATE player_aliases SET player_id = 'cachi-1' WHERE alias = 'Sensei';
