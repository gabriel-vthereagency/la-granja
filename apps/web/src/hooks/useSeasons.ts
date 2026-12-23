import useSWR from 'swr'
import { supabase } from '../lib/supabase'
import type { Season } from '@lagranja/types'

export interface ActiveSeasonWithEvents extends Season {
  totalEvents: number
}

// Total de fechas por tipo de torneo (hardcodeado)
const TOTAL_EVENTS_BY_TYPE: Record<string, number> = {
  apertura: 20,
  clausura: 20,
  summer: 10,
}

// Order of the tournaments within a calendar year
const SEASON_ORDER_IN_YEAR: Record<string, number> = {
  summer: 0,
  apertura: 1,
  clausura: 2,
}

function latestSeason(seasons: Season[]): Season | null {
  let latest: Season | null = null
  for (const s of seasons) {
    if (
      !latest ||
      s.year > latest.year ||
      (s.year === latest.year &&
        (SEASON_ORDER_IN_YEAR[s.type] ?? -1) > (SEASON_ORDER_IN_YEAR[latest.type] ?? -1))
    ) {
      latest = s
    }
  }
  return latest
}

async function fetchSeasons(): Promise<{ seasons: Season[]; activeSeason: ActiveSeasonWithEvents | null }> {
  const { data, error } = await supabase
    .from('seasons')
    .select('*')
    .order('year', { ascending: false })
    .order('type')

  if (error) throw error

  const seasons: Season[] = (data ?? []).map((row) => ({
    id: row.id,
    type: row.type,
    year: row.year,
    status: row.status,
    name: row.name,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  }))

  // With no active season (e.g. the week after a final), fall back to the most
  // recent one in calendar order — summer, then apertura, then clausura — so a
  // just-finished Clausura is shown instead of the same year's Apertura.
  const active = seasons.find((s) => s.status === 'active') ?? latestSeason(seasons)
  let activeSeason: ActiveSeasonWithEvents | null = null

  if (active) {
    const totalEvents = TOTAL_EVENTS_BY_TYPE[active.type] ?? 9
    activeSeason = { ...active, totalEvents }
  }

  return { seasons, activeSeason }
}

export function useSeasons() {
  const { data, error, isLoading } = useSWR('seasons', fetchSeasons, {
    revalidateOnFocus: false,
  })

  return {
    seasons: data?.seasons ?? [],
    activeSeason: data?.activeSeason ?? null,
    loading: isLoading,
    error: error?.message ?? null,
  }
}
