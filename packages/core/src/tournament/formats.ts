import type { BlindLevel, TournamentFormat } from '@lagranja/types'
import { BLIND_STRUCTURE, TOURNAMENT_CONFIG } from '@lagranja/types'

export interface FormatRules {
  /** Name of a playoff. Season dates have none: they are called by number */
  name: string | null
  blinds: BlindLevel[]
  allowsRebuy: boolean
  countsBounties: boolean
  /** Whether the night adds points to the season table */
  recordsResults: boolean
  startingStack: number
  /** Total chips when stacks are weighted by points, null otherwise */
  fixedChips: number | null
  /** % of the accumulated pool per position, in the finals */
  poolShares: number[] | null
  /** Where the winner goes, in the repechages */
  winnerGoesTo: string | null
}

/** Same blinds as the season, with 15 minute levels and no dinner break */
const FINAL_BLINDS: BlindLevel[] = BLIND_STRUCTURE.filter((l) => l.type === 'level').map(
  (level, index) => ({ ...level, index, durationSec: 15 * 60 })
)

const SUBZERO_BLINDS: BlindLevel[] = (
  [
    [5, 10], [10, 20], [15, 30], [20, 40], [25, 50], [40, 80],
    [50, 100], [75, 150], [100, 200], [150, 300], [200, 400], [250, 500],
  ] as const
).map(([sb, bb], index) => ({ index, type: 'level', sb, bb, ante: 0, durationSec: 7 * 60 }))

const SEASON_DATE: FormatRules = {
  name: null,
  blinds: BLIND_STRUCTURE,
  allowsRebuy: true,
  countsBounties: false,
  recordsResults: true,
  startingStack: TOURNAMENT_CONFIG.startingStack,
  fixedChips: null,
  poolShares: null,
  winnerGoesTo: null,
}

const PLAYOFF: FormatRules = {
  ...SEASON_DATE,
  blinds: FINAL_BLINDS,
  allowsRebuy: false,
  recordsResults: false,
}

const FORMATS: Record<TournamentFormat, FormatRules> = {
  regular: SEASON_DATE,
  summer: { ...SEASON_DATE, countsBounties: true },
  summer_final: {
    ...PLAYOFF,
    name: 'Mesa Final Inclusiva',
    fixedChips: 40000,
    poolShares: [55, 30, 15],
  },
  subzero: {
    ...PLAYOFF,
    name: 'SubZero',
    blinds: SUBZERO_BLINDS,
    startingStack: 500,
    winnerGoesTo: 'Fraca Seven',
  },
  fraca: { ...PLAYOFF, name: 'Fraca Seven', fixedChips: 18000, winnerGoesTo: 'Final Seven' },
  final: { ...PLAYOFF, name: 'Final Seven', fixedChips: 18000, poolShares: [55, 30, 15] },
}

export function getFormat(format: TournamentFormat): FormatRules {
  return FORMATS[format]
}
