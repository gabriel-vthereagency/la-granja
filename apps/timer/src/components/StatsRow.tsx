import type { FormatRules, TournamentStats } from '@lagranja/core'
import logoImg from '/logo.png'

interface StatsRowProps {
  stats: TournamentStats
  rules: FormatRules
}

export function StatsRow({ stats, rules }: StatsRowProps) {
  const levelMinutes = (rules.blinds[0]?.durationSec ?? 0) / 60

  return (
    <div className="bottom-row">
      <div className="stat-card">
        <div className="stat-label">Activos / Totales</div>
        <div className="stat-value">
          {stats.playersActive} / {stats.playersRegistered}
        </div>
      </div>

      <div className="stat-card">
        <div className="stat-label">{rules.allowsRebuy ? 'Recompras' : 'Niveles de'}</div>
        <div className="stat-value">
          {rules.allowsRebuy ? stats.totalRebuys : `${levelMinutes} min`}
        </div>
      </div>

      <div className="logo-container">
        <img src={logoImg} alt="La Granja Poker Club" className="club-logo" />
      </div>

      <div className="stat-card">
        <div className="stat-label">Fichas totales</div>
        <div className="stat-value">{stats.totalChips.toLocaleString('es-AR')}</div>
      </div>

      <div className="stat-card">
        <div className="stat-label">Avg Stack</div>
        <div className="stat-value">{stats.averageStack.toLocaleString('es-AR')}</div>
      </div>
    </div>
  )
}
