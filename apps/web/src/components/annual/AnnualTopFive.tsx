import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAnnual } from '../../hooks/useAnnual'
import { ANNUAL_PATH, ANNUAL_TITLE } from '../../data/annual'
import { formatPoints } from '../../utils/formatPoints'
import { staggerContainer, staggerItem } from '../../lib/motion'
import { GlassCard } from '../ui'

const POSITION_COLORS = ['text-gold', 'text-silver', 'text-bronze']

/** Home summary of the annual table. Renders nothing until it has results. */
export function AnnualTopFive() {
  const { current, standings } = useAnnual()

  if (!current || standings.length === 0) return null

  return (
    <GlassCard className="p-5 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-4">
        <h2 className="text-xl font-bold tracking-tight">Tabla Anual {current.year}</h2>
        <span className="text-sm text-text-secondary">
          {current.closed ? `El primero es el ${ANNUAL_TITLE}` : `La carrera por el ${ANNUAL_TITLE}`}
        </span>
      </div>

      <motion.ol
        className="space-y-1.5"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {standings.slice(0, 5).map((s) => (
          <motion.li key={s.playerId} variants={staggerItem}>
            <Link
              to={`/jugadores/${s.playerId}`}
              className="flex items-center gap-3 rounded-lg bg-surface-2/40 hover:bg-glass-hover px-3 md:px-4 py-2 transition"
            >
              <span className={`w-7 shrink-0 font-bold ${POSITION_COLORS[s.position - 1] ?? 'text-text-secondary'}`}>
                {s.position}°
              </span>
              <span className="w-8 h-8 shrink-0 rounded-full bg-surface-3 overflow-hidden flex items-center justify-center">
                <img
                  src={`/Players/${s.playerId}.png`}
                  alt=""
                  className="w-full h-full object-cover object-top"
                  style={{ transform: 'scale(2.2)', transformOrigin: 'top center' }}
                  onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement!.textContent = '🐵' }}
                />
              </span>
              <span className="min-w-0 truncate font-medium">{s.player.name}</span>
              <span className="ml-auto shrink-0 font-bold text-success">
                {formatPoints(s.totalPoints)}
                <span className="ml-1 text-xs font-normal text-text-tertiary">pts</span>
              </span>
            </Link>
          </motion.li>
        ))}
      </motion.ol>

      <Link
        to={ANNUAL_PATH}
        className="mt-4 flex items-center justify-center rounded-lg border border-accent/30 bg-accent-muted px-4 py-2.5 text-sm font-semibold text-accent-light transition hover:border-accent/60"
      >
        Ver tabla completa
      </Link>
    </GlassCard>
  )
}
