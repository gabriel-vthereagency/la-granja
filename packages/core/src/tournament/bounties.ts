import type { LivePlayer } from '@lagranja/types'

/** Extra points each bounty adds in the Summer Cup */
export const BOUNTY_POINTS = 0.2

/** The last player standing, once everybody else is out. */
export function getWinner(players: LivePlayer[]): LivePlayer | null {
  const active = players.filter((p) => p.status === 'active')
  return players.length > 1 && active.length === 1 ? active[0]! : null
}

/**
 * Bounties of the night by playerId. The winner keeps their own bounty, as in
 * every Summer Cup on record: a night has as many bounties as players.
 */
export function countBounties(players: LivePlayer[]): Map<string, number> {
  const bounties = new Map<string, number>()
  const add = (playerId: string) => bounties.set(playerId, (bounties.get(playerId) ?? 0) + 1)

  for (const p of players) {
    if (p.status === 'eliminated' && p.eliminatedBy) add(p.eliminatedBy)
  }

  const winner = getWinner(players)
  if (winner) add(winner.playerId)

  return bounties
}
