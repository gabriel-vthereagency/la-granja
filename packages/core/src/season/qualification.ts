import type { TournamentFormat } from '@lagranja/types'
import { getFormat } from '../tournament/formats'

/** A row of the final regular table, already sorted with the tiebreakers. */
export interface QualifiedPlayer {
  playerId: string
  name: string
  totalPoints: number
  eventsPlayed: number
}

/** Who gets into each playoff straight from the table. */
export function getQualifiers<T extends QualifiedPlayer>(
  format: TournamentFormat,
  standings: T[]
): T[] {
  switch (format) {
    case 'final':
      return standings.slice(0, 8)
    case 'fraca':
      return standings.slice(8, 16)
    case 'subzero':
      return standings.slice(16).filter((s) => s.eventsPlayed >= 4)
    case 'summer_final':
      return standings.filter((s) => s.eventsPlayed >= 2)
    default:
      return []
  }
}

/** Smallest chip step used when handing out weighted stacks */
const STACK_STEP = 5

/**
 * Starting stacks, weighted by regular season points. The guest (SubZero or
 * Fraca winner) gets half the stack of the last qualified player. Rounding
 * leftovers go to the leader, so the total always matches the rules.
 */
export function getStartingStacks(
  format: TournamentFormat,
  qualified: QualifiedPlayer[],
  guestId: string | null = null
): Map<string, number> {
  const stacks = new Map<string, number>()
  const { fixedChips, startingStack } = getFormat(format)

  if (fixedChips === null) {
    for (const p of qualified) stacks.set(p.playerId, startingStack)
    return stacks
  }

  const leader = qualified[0]
  const last = qualified[qualified.length - 1]
  if (!leader || !last) return stacks

  const weight = (p: QualifiedPlayer) => Math.max(p.totalPoints, 0)
  const shares = qualified.map((p) => ({ id: p.playerId, share: weight(p) }))
  if (guestId) shares.push({ id: guestId, share: weight(last) / 2 })

  const total = shares.reduce((sum, s) => sum + s.share, 0)
  if (total === 0) return stacks

  let handedOut = 0
  for (const { id, share } of shares) {
    const stack = Math.round((fixedChips * share) / total / STACK_STEP) * STACK_STEP
    stacks.set(id, stack)
    handedOut += stack
  }
  stacks.set(leader.playerId, (stacks.get(leader.playerId) ?? 0) + fixedChips - handedOut)
  return stacks
}
