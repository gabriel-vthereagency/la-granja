import logoImg from '/logo.png'
import { Hongo } from './Hongo'

interface BountiesRowProps {
  /** Bounties of the night by playerId */
  bounties: Map<string, number>
  names: Map<string, string>
}

const MAX_HUNTERS = 4

export function BountiesRow({ bounties, names }: BountiesRowProps) {
  const hunters = [...bounties]
    .map(([playerId, count]) => ({ playerId, name: names.get(playerId) ?? '?', count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'))
    .slice(0, MAX_HUNTERS)

  // Always four cards, so the logo stays in the middle
  const cards = Array.from({ length: MAX_HUNTERS }, (_, i) => {
    const hunter = hunters[i]
    return (
      <div key={hunter?.playerId ?? i} className="stat-card">
        <div className="stat-label bounty-hunter">{hunter?.name ?? 'Bounties'}</div>
        <div className="stat-value bounty-count">
          <Hongo className="bounty-hongo" />
          {hunter?.count ?? '-'}
        </div>
      </div>
    )
  })

  return (
    <div className="bottom-row">
      {cards.slice(0, 2)}
      <div className="logo-container">
        <img src={logoImg} alt="La Granja Poker Club" className="club-logo" />
      </div>
      {cards.slice(2)}
    </div>
  )
}
