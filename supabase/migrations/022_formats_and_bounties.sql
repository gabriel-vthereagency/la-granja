-- Migration 022: tournament formats and Summer Cup bounties on the live tables
--
-- 1. live_tournament_state.format: what is being played tonight. NULL means
--    nothing is loaded and the apps go by the date (packages/core fixture).
-- 2. live_tournament_players.eliminated_by: who knocked this player out.
-- 3. eliminate_player_by: eliminates and records the bounty in one step, on top
--    of the existing eliminate_player, which stays as it is.
--
-- Only adds things: nothing already stored changes.

ALTER TABLE live_tournament_state
  ADD COLUMN IF NOT EXISTS format text
  CHECK (format IN ('regular', 'summer', 'summer_final', 'subzero', 'fraca', 'final'));

ALTER TABLE live_tournament_players
  ADD COLUMN IF NOT EXISTS eliminated_by text REFERENCES players(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION eliminate_player_by(p_player_id uuid, p_eliminated_by text)
RETURNS integer
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_catalog'
AS $$
DECLARE
  v_position integer;
  v_tournament_state_id uuid;
BEGIN
  -- Locks every player of the tournament, so the check below cannot race
  -- with an elimination made from another device.
  v_position := eliminate_player(p_player_id);

  SELECT tournament_state_id INTO v_tournament_state_id
  FROM live_tournament_players
  WHERE id = p_player_id;

  -- The eliminated player is no longer active, so this also rejects a player
  -- taking their own bounty.
  IF p_eliminated_by IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM live_tournament_players
    WHERE tournament_state_id = v_tournament_state_id
      AND player_id = p_eliminated_by
      AND status = 'active'
  ) THEN
    RAISE EXCEPTION 'El jugador que se lleva el bounty ya no está activo';
  END IF;

  UPDATE live_tournament_players
  SET eliminated_by = p_eliminated_by
  WHERE id = p_player_id;

  RETURN v_position;
END;
$$;
