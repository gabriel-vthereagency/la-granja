import { useEffect, useState } from 'react'
import { sortWithTiebreakers, type TournamentNight } from '@lagranja/core'
import { supabase } from '../lib/supabase'

export interface SeasonRow {
  position: number
  playerId: string
  name: string
  totalPoints: number
  eventsPlayed: number
  golds: number
  silvers: number
  bronzes: number
  fourths: number
  fifths: number
  lastPlaces: number
}

async function fetchTable({ seasonType, year }: TournamentNight): Promise<SeasonRow[]> {
  const { data: season, error: seasonError } = await supabase
    .from('seasons')
    .select('id')
    .eq('type', seasonType)
    .eq('year', year)
    .maybeSingle()
  if (seasonError) throw seasonError
  if (!season) return []

  const { data: rows, error: rowsError } = await supabase
    .from('season_standings')
    .select('*')
    .eq('season_id', season.id)
  if (rowsError) throw rowsError

  const { data: lastEvent } = await supabase
    .from('event_nights')
    .select('id')
    .eq('season_id', season.id)
    .eq('status', 'finished')
    .order('date', { ascending: false })
    .order('number', { ascending: false })
    .limit(1)
    .maybeSingle()
  const { data: lastResults } = lastEvent
    ? await supabase.from('event_results').select('player_id, position').eq('event_id', lastEvent.id)
    : { data: [] }

  const table: SeasonRow[] = (rows ?? []).map((r) => ({
    position: 0,
    playerId: r.player_id,
    name: r.player_name,
    totalPoints: Number(r.total_points),
    eventsPlayed: Number(r.events_played),
    golds: Number(r.golds),
    silvers: Number(r.silvers),
    bronzes: Number(r.bronzes),
    fourths: Number(r.fourths),
    fifths: Number(r.fifths),
    lastPlaces: Number(r.last_places),
  }))
  sortWithTiebreakers(
    table,
    new Map((lastResults ?? []).filter((r) => r.position > 0).map((r) => [r.player_id, r.position]))
  )
  return table
}

/** Season table the playoffs are drawn from, with the official tiebreakers. */
export function useSeasonTable(night: TournamentNight) {
  const [table, setTable] = useState<SeasonRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchTable(night)
      .then((rows) => !cancelled && setTable(rows))
      .catch(() => !cancelled && setError('No se pudo leer la tabla. Probá de nuevo.'))
    return () => {
      cancelled = true
    }
  }, [night])

  return { table, error }
}
