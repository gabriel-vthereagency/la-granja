import useSWR from 'swr'
import type { Season } from '@lagranja/types'
import { supabase } from '../lib/supabase'
import type { PlayerStanding } from '../utils/standings'

export interface BountyRow {
  /** Shared by players with the same number of bounties */
  position: number
  playerId: string
  name: string
  bounties: number
}

async function fetchBounties(seasonId: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from('event_results')
    .select('player_id, bounty_count, event_nights!inner(season_id)')
    .eq('event_nights.season_id', seasonId)
    .gt('bounty_count', 0)

  if (error) throw error

  const bounties = new Map<string, number>()
  for (const r of data ?? []) {
    bounties.set(r.player_id, (bounties.get(r.player_id) ?? 0) + Number(r.bounty_count))
  }
  return bounties
}

/** Bounties of a whole Summer Cup by playerId. Empty for the other tournaments. */
export function useBounties(season: Pick<Season, 'id' | 'type'> | null): Map<string, number> {
  const { data } = useSWR(
    season?.type === 'summer' ? `bounties-${season.id}` : null,
    () => fetchBounties(season!.id),
    { revalidateOnFocus: false }
  )
  return data ?? NO_BOUNTIES
}

const NO_BOUNTIES = new Map<string, number>()

/** Rey del Bounty table. Ties share the position and are listed in Summer table order. */
export function rankBounties(
  standings: PlayerStanding[],
  bounties: Map<string, number>
): BountyRow[] {
  const hunters = standings
    .filter((s) => bounties.has(s.playerId))
    .map((s) => ({ playerId: s.playerId, name: s.player.name, bounties: bounties.get(s.playerId)! }))
    .sort((a, b) => b.bounties - a.bounties)

  return hunters.map((h) => ({
    ...h,
    position: hunters.findIndex((other) => other.bounties === h.bounties) + 1,
  }))
}
