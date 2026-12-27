import { useAnnual } from '../../hooks/useAnnual'
import { ANNUAL_PATH, ANNUAL_TITLE } from '../../data/annual'
import { formatPoints } from '../../utils/formatPoints'
import { RankingCard } from '../RankingCard'

/** Home summary of the annual table. Renders nothing until it has results. */
export function AnnualTopFive() {
  const { current, standings } = useAnnual()

  if (!current || standings.length === 0) return null

  return (
    <RankingCard
      title={`Tabla Anual ${current.year}`}
      subtitle={current.closed ? `El primero es el ${ANNUAL_TITLE}` : `La carrera por el ${ANNUAL_TITLE}`}
      rows={standings.slice(0, 5).map((s) => ({
        position: s.position,
        playerId: s.playerId,
        name: s.player.name,
        value: formatPoints(s.totalPoints),
        unit: 'pts',
      }))}
      link={{ to: ANNUAL_PATH, label: 'Ver tabla completa' }}
    />
  )
}
