import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAnnualChampions, type AnnualChampion } from '../../hooks/useAnnual'
import { ANNUAL_TITLE } from '../../data/annual'
import { formatPoints } from '../../utils/formatPoints'
import { fadeIn, staggerContainer, staggerItem } from '../../lib/motion'
import { CutoutPhoto } from '../champion/CutoutPhoto'

function describeTitles({ titles }: AnnualChampion): string {
  const [first] = titles
  if (titles.length === 1 && first) return `${first.year} · ${formatPoints(first.points)} pts`
  return titles.map((t) => t.year).join(', ')
}

/** Hall of Fame block for the yearly champions. Hidden until there is one. */
export function GranjeroSection() {
  const champions = useAnnualChampions()

  if (champions.length === 0) return null

  return (
    <motion.section className="space-y-4" variants={fadeIn} initial="initial" animate="animate">
      <div>
        <h2 className="text-xl font-medium text-blue-400">{ANNUAL_TITLE}</h2>
        <p className="text-sm text-text-tertiary">Ganadores de la Tabla Anual</p>
      </div>

      {/* Desktop */}
      <motion.div
        className="hidden md:flex md:flex-wrap md:justify-center gap-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {champions.map((champion) => (
          <motion.div key={champion.playerId} variants={staggerItem}>
            <GranjeroDesktopCard champion={champion} />
          </motion.div>
        ))}
      </motion.div>

      {/* Mobile */}
      <motion.div
        className="md:hidden space-y-2"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {champions.map((champion) => (
          <motion.div key={champion.playerId} variants={staggerItem}>
            <GranjeroMobileCard champion={champion} />
          </motion.div>
        ))}
      </motion.div>
    </motion.section>
  )
}

function GranjeroDesktopCard({ champion }: { champion: AnnualChampion }) {
  return (
    <Link
      to={`/jugadores/${champion.playerId}`}
      className="group relative block rounded-xl overflow-hidden border border-glass-border hover:border-blue-400/40 transition-all duration-300 h-[380px] w-[280px]"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-blue-500/15 via-surface-2/80 to-surface-1" />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 50% 30%, rgba(96,165,250,0.12) 0%, transparent 70%)' }}
      />

      <div className="absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full bg-glass/80 border border-glass-border text-sm font-bold text-blue-400">
        {champion.titles.length}x
      </div>

      <div className="absolute inset-0 flex items-end justify-center pb-[100px]">
        <CutoutPhoto
          playerId={champion.playerId}
          alt={champion.playerName}
          size="md"
          className="!h-[85%] group-hover:scale-[1.03] transition-transform duration-300"
        />
      </div>

      <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/[0.06] backdrop-blur-xl border border-white/[0.1] p-3 pt-4 text-center space-y-1.5 overflow-hidden">
        <div
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(96,165,250,0.10) 0%, transparent 60%)' }}
        />
        <div className="relative inline-flex items-center justify-center px-5 py-1 rounded-full bg-gradient-to-r from-white/[0.08] via-white/[0.15] to-white/[0.08] border border-white/[0.1] shadow-[0_0_20px_rgba(255,255,255,0.06)]">
          <h3 className="text-lg font-bold text-text-primary tracking-tight">{champion.playerName}</h3>
        </div>
        <p className="relative text-text-tertiary text-xs">{describeTitles(champion)}</p>
      </div>
    </Link>
  )
}

function GranjeroMobileCard({ champion }: { champion: AnnualChampion }) {
  return (
    <Link
      to={`/jugadores/${champion.playerId}`}
      className="group relative block rounded-xl overflow-hidden border border-glass-border hover:border-blue-400/40 transition-all duration-300 h-[110px]"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-blue-500/15 via-surface-2/80 to-surface-1" />
      <div
        className="absolute inset-0"
        style={{ background: 'radial-gradient(ellipse at 80% 50%, rgba(96,165,250,0.12) 0%, transparent 60%)' }}
      />

      <div className="absolute left-3 top-2.5 bottom-2.5 right-28 z-10 flex flex-col justify-between">
        <div>
          <div className="inline-flex self-start items-center px-3 py-0.5 rounded-full bg-gradient-to-r from-white/[0.08] via-white/[0.15] to-white/[0.08] border border-white/[0.1]">
            <span className="font-bold text-text-primary text-sm truncate">{champion.playerName}</span>
          </div>
          <div className="text-[11px] font-semibold tracking-widest mt-1 ml-1 text-blue-400">
            {champion.titles.length}x GRANJERO DEL AÑO
          </div>
        </div>
        <div className="text-text-tertiary text-[11px] truncate">{describeTitles(champion)}</div>
      </div>

      <div className="absolute right-0 top-0 bottom-0 w-28 overflow-hidden">
        <CutoutPhoto
          playerId={champion.playerId}
          alt=""
          size="sm"
          className="absolute top-[-15%] right-0 !h-[160%] !max-w-none"
        />
      </div>
    </Link>
  )
}
