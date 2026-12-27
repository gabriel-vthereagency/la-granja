/** What the tiebreaker rules need to know about a player's season. */
export interface TiebreakStats {
  position: number
  playerId: string
  totalPoints: number
  golds: number
  silvers: number
  bronzes: number
  fourths: number
  fifths: number
  lastPlaces: number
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
  standings: TiebreakStats[],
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
