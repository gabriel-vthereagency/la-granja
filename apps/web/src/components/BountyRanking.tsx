import type { Season } from '@lagranja/types'
import { rankBounties } from '../hooks/useBounties'
import { formatPoints } from '../utils/formatPoints'
import type { PlayerStanding } from '../utils/standings'
import { RankingCard } from './RankingCard'

interface BountyRankingProps {
  season: Season
  standings: PlayerStanding[]
  /** Bounties of the season by playerId */
  bounties: Map<string, number>
  /** Show only the first ones, with a link to the season */
  limit?: number
}

/** Rey del Bounty of a Summer Cup. Renders nothing until someone takes a bounty. */
export function BountyRanking({ season, standings, bounties, limit }: BountyRankingProps) {
  const rows = rankBounties(standings, bounties)
  if (rows.length === 0) return null

  return (
    <RankingCard
      title="Rey del Bounty"
      subtitle={
        season.status === 'finished'
          ? `El que más eliminó en la ${season.name}`
          : `El que más elimina en la ${season.name}`
      }
      backdrop="/bounties.png"
      rows={rows.slice(0, limit).map((r) => ({
        position: r.position,
        playerId: r.playerId,
        name: r.name,
        value: formatPoints(r.bounties),
        unit: r.bounties === 1 ? 'bounty' : 'bounties',
      }))}
      link={limit ? { to: `/historial/${season.id}`, label: 'Ver tabla completa' } : undefined}
    />
  )
}
