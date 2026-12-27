import type { LivePlayer, TournamentFormat } from '@lagranja/types'
import { BOUNTY_POINTS, countBounties, getWinner } from './bounties'
import { getFormat } from './formats'
import { getPointsForResults } from './points'
import { calculatePrizePool } from './prizes'

export interface NightResult {
  player: LivePlayer
  position: number
  /** Points of the position plus the ones from bounties */
  points: number
  bounties: number
  prize: number
  /** Name of who took this player's bounty. The winner keeps their own */
  bountyTakenBy: string | null
}

/** Final table of a night: what the control shows and what gets saved. */
export function getNightResults(
  players: LivePlayer[],
  buyInAmount: number,
  format: TournamentFormat
): NightResult[] {
  const { countsBounties, recordsResults } = getFormat(format)
  const winner = getWinner(players)
  const names = new Map(players.map((p) => [p.playerId, p.name]))

  const ranked = players
    .map((player) => ({ player, position: player === winner ? 1 : player.position }))
    .filter((r): r is { player: LivePlayer; position: number } => r.position !== null)
    .sort((a, b) => a.position - b.position)

  const rebuys = players.filter((p) => p.hasRebuy).length
  const { prizes } = calculatePrizePool(players.length, rebuys, buyInAmount)
  const pointsByPosition = getPointsForResults(ranked.map((r) => r.position))
  const bountiesByPlayer = countsBounties ? countBounties(players) : new Map<string, number>()

  return ranked.map(({ player, position }) => {
    const bounties = bountiesByPlayer.get(player.playerId) ?? 0
    const points = recordsResults
      ? (pointsByPosition.get(position) ?? 0) + bounties * BOUNTY_POINTS
      : 0
    const takenBy = player === winner ? player.playerId : player.eliminatedBy
    return {
      player,
      position,
      points: Math.round(points * 100) / 100,
      bounties,
      prize: recordsResults ? (prizes.find((p) => p.position === position)?.amount ?? 0) : 0,
      bountyTakenBy: countsBounties && takenBy ? (names.get(takenBy) ?? null) : null,
    }
  })
}
