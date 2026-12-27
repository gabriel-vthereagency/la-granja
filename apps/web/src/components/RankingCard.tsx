import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { staggerContainer, staggerItem } from '../lib/motion'
import { GlassCard } from './ui'

const POSITION_COLORS = ['text-gold', 'text-silver', 'text-bronze']

interface RankingRow {
  position: number
  playerId: string
  name: string
  /** Already formatted */
  value: string
  unit: string
}

interface RankingCardProps {
  title: string
  subtitle: string
  rows: RankingRow[]
  /** Image shown behind the list */
  backdrop?: string
  link?: { to: string; label: string }
}

/** A short ranking with photos: the annual top 5 and the Rey del Bounty. */
export function RankingCard({ title, subtitle, rows, backdrop, link }: RankingCardProps) {
  return (
    <GlassCard className="relative overflow-hidden p-5 md:p-6">
      {backdrop && (
        <img
          src={backdrop}
          alt=""
          className="absolute -right-10 -top-10 h-64 w-64 rotate-12 object-contain opacity-[0.12] pointer-events-none select-none"
        />
      )}

      <div className="relative flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-4">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        <span className="text-sm text-text-secondary">{subtitle}</span>
      </div>

      <motion.ol
        className="relative space-y-1.5"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {rows.map((r) => (
          <motion.li key={r.playerId} variants={staggerItem}>
            <Link
              to={`/jugadores/${r.playerId}`}
              className="flex items-center gap-3 rounded-lg bg-surface-2/40 hover:bg-glass-hover px-3 md:px-4 py-2 transition"
            >
              <span className={`w-7 shrink-0 font-bold ${POSITION_COLORS[r.position - 1] ?? 'text-text-secondary'}`}>
                {r.position}°
              </span>
              <span className="w-8 h-8 shrink-0 rounded-full bg-surface-3 overflow-hidden flex items-center justify-center">
                <img
                  src={`/Players/${r.playerId}.png`}
                  alt=""
                  className="w-full h-full object-cover object-top"
                  style={{ transform: 'scale(2.2)', transformOrigin: 'top center' }}
                  onError={(e) => { e.currentTarget.style.display = 'none'; e.currentTarget.parentElement!.textContent = '🐵' }}
                />
              </span>
              <span className="min-w-0 truncate font-medium">{r.name}</span>
              <span className="ml-auto shrink-0 font-bold text-success">
                {r.value}
                <span className="ml-1 text-xs font-normal text-text-tertiary">{r.unit}</span>
              </span>
            </Link>
          </motion.li>
        ))}
      </motion.ol>

      {link && (
        <Link
          to={link.to}
          className="relative mt-4 flex items-center justify-center rounded-lg border border-accent/30 bg-accent-muted px-4 py-2.5 text-sm font-semibold text-accent-light transition hover:border-accent/60"
        >
          {link.label}
        </Link>
      )}
    </GlassCard>
  )
}
