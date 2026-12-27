import type { Player } from '@lagranja/types'
import { sortWithTiebreakers } from '@lagranja/core'

export interface PlayerStanding {
  position: number
  playerId: string
  player: Player
  totalPoints: number
  eventsPlayed: number
  golds: number
  silvers: number
  bronzes: number
  fourths: number
  fifths: number
  podiums: number
  lastPlaces: number
  finalTables: number
  bubbles: number
}

/** A row of the annual table, with the points each tournament added. */
export interface AnnualStanding extends PlayerStanding {
  aperturaPoints: number
  clausuraPoints: number
}

/** Adds up the Apertura and Clausura standings of one year into a single table. */
export function mergeAnnualStandings(
  apertura: PlayerStanding[],
  clausura: PlayerStanding[],
  lastEventPositions: Map<string, number>,
): AnnualStanding[] {
  const byPlayer = new Map<string, AnnualStanding>()

  const add = (rows: PlayerStanding[], half: 'aperturaPoints' | 'clausuraPoints') => {
    for (const row of rows) {
      const current = byPlayer.get(row.playerId)
      if (!current) {
        byPlayer.set(row.playerId, {
          ...row,
          aperturaPoints: 0,
          clausuraPoints: 0,
          [half]: row.totalPoints,
        })
        continue
      }
      current[half] += row.totalPoints
      current.totalPoints += row.totalPoints
      current.eventsPlayed += row.eventsPlayed
      current.golds += row.golds
      current.silvers += row.silvers
      current.bronzes += row.bronzes
      current.fourths += row.fourths
      current.fifths += row.fifths
      current.podiums += row.podiums
      current.lastPlaces += row.lastPlaces
      current.finalTables += row.finalTables
      current.bubbles += row.bubbles
    }
  }

  add(apertura, 'aperturaPoints')
  add(clausura, 'clausuraPoints')

  const merged = Array.from(byPlayer.values())
  sortWithTiebreakers(merged, lastEventPositions)
  return merged
}
