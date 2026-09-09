-- Migration 020: impedir jugadores duplicados en un torneo en vivo
--
-- Problema: en Clausura 2026 fecha 6 se registró dos veces a Yamo (misma
-- player_id) en el mismo torneo. Ambas filas se eliminaron y las posiciones
-- quedaron corridas (22 puestos para 21 jugadores).
--
-- Solución en dos capas:
--   1. Índices únicos por torneo sobre player_id y sobre lower(name).
--   2. add_player valida antes de insertar y devuelve un error legible.

-- 1. Índices únicos (por torneo)
CREATE UNIQUE INDEX IF NOT EXISTS idx_live_players_unique_player_per_tournament
  ON live_tournament_players (tournament_state_id, player_id)
  WHERE player_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_live_players_unique_name_per_tournament
  ON live_tournament_players (tournament_state_id, lower(name));

-- 2. add_player con validación de duplicados
CREATE OR REPLACE FUNCTION add_player(
  p_tournament_state_id uuid,
  p_player_id text,
  p_name text
)
RETURNS uuid
LANGUAGE plpgsql
AS $$
DECLARE
  v_new_id uuid;
  v_existing_name text;
BEGIN
  PERFORM id
  FROM live_tournament_players
  WHERE tournament_state_id = p_tournament_state_id
  FOR UPDATE;

  SELECT name INTO v_existing_name
  FROM live_tournament_players
  WHERE tournament_state_id = p_tournament_state_id
    AND (
      (p_player_id IS NOT NULL AND player_id = p_player_id)
      OR lower(name) = lower(p_name)
    )
  LIMIT 1;

  IF v_existing_name IS NOT NULL THEN
    RAISE EXCEPTION '% ya está registrado en este torneo', v_existing_name
      USING ERRCODE = 'unique_violation';
  END IF;

  INSERT INTO live_tournament_players (
    tournament_state_id, player_id, name, status, has_rebuy
  ) VALUES (
    p_tournament_state_id, p_player_id, p_name, 'active', false
  )
  RETURNING id INTO v_new_id;

  PERFORM recalc_positions(p_tournament_state_id);

  RETURN v_new_id;
END;
$$;
