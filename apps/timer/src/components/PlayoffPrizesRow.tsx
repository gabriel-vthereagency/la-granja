import type { FormatRules } from '@lagranja/core'
import logoImg from '/logo.png'

/** What is at stake in a playoff: shares of the accumulated pool, or a seat. */
export function PlayoffPrizesRow({ rules }: { rules: FormatRules }) {
  const { poolShares, winnerGoesTo } = rules

  if (!poolShares) {
    return (
      <div className="bottom-row bottom-row-seat">
        <div className="logo-container">
          <img src={logoImg} alt="La Granja Poker Club" className="club-logo" />
        </div>
        <div className="stat-card">
          <div className="stat-label">El ganador pasa al</div>
          <div className="stat-value">{winnerGoesTo}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="bottom-row bottom-row-shares">
      <div className="logo-container">
        <img src={logoImg} alt="La Granja Poker Club" className="club-logo" />
      </div>
      {poolShares.map((share, i) => (
        <div key={share} className="stat-card">
          <div className={`stat-label prize-position pos-${i + 1}`}>{i + 1}° del pozo</div>
          <div className="stat-value">{share}%</div>
        </div>
      ))}
    </div>
  )
}
