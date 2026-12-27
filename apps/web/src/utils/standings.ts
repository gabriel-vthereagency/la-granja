import type { Player } from '@lagranja/types'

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

/**
 * Tiebreaker sort for Final/Fraca classification and the annual table:
 * 1. Most total points
 * 2. Most golds (1st places)
 * 3. Most silvers (2nd places)
 * 4. Most bronzes (3rd places)
 * 5. Most 4th places
 * 6. Most 5th places
 * 7. Fewest last places
 * 8. Best position in last event played
 */
export function sortWithTiebreakers(
  standings: PlayerStanding[],
  lastEventPositions: Map<string, number>,
): void {
  standings.sort((a, b) => {
    // 1. Total points DESC
    if (a.totalPoints !== b.totalPoints) return b.totalPoints - a.totalPoints
    // 2. Golds DESC
    if (a.golds !== b.golds) return b.golds - a.golds
    // 3. Silvers DESC
    if (a.silvers !== b.silvers) return b.silvers - a.silvers
    // 4. Bronzes DESC
    if (a.bronzes !== b.bronzes) return b.bronzes - a.bronzes
    // 5. Fourths DESC
    if (a.fourths !== b.fourths) return b.fourths - a.fourths
    // 6. Fifths DESC
    if (a.fifths !== b.fifths) return b.fifths - a.fifths
    // 7. Last places ASC (fewer is better)
    if (a.lastPlaces !== b.lastPlaces) return a.lastPlaces - b.lastPlaces
    // 8. Best position in last event ASC (lower is better)
    const lastA = lastEventPositions.get(a.playerId) ?? 999
    const lastB = lastEventPositions.get(b.playerId) ?? 999
    return lastA - lastB
  })
  standings.forEach((s, i) => { s.position = i + 1 })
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
