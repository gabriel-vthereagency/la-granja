import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { usePlayerProfile } from '../hooks/usePlayerProfile'
import { usePlayerHistory } from '../hooks/usePlayerHistory'
import { useAnnualChampions } from '../hooks/useAnnual'
import { ANNUAL_TITLE } from '../data/annual'
import { formatPoints } from '../utils/formatPoints'
import { GlassCard, AnimatedCounter, PageHeader, CardSkeleton, PageContainer } from '../components/ui'
import { fadeIn, staggerContainer, staggerItem, staggerFast } from '../lib/motion'

const INITIAL_SHOW = 20

export function PlayerProfilePage() {
  const { playerId } = useParams()
  const { profile, loading, error } = usePlayerProfile(playerId)
  const { history, loading: historyLoading } = usePlayerHistory(playerId)
  const annualTitles = useAnnualChampions().find((c) => c.playerId === playerId)?.titles ?? []
  const [showAll, setShowAll] = useState(false)

  if (loading) {
    return (
      <PageContainer>
      <div className="space-y-6">
        <PageHeader title="Cargando..." backTo="/jugadores" backLabel="Volver a jugadores" />
        <div className="flex flex-col md:flex-row items-center gap-6">
          <div className="w-24 h-24 rounded-full bg-surface-3/60 animate-pulse" />
          <div className="space-y-2">
            <div className="h-6 w-40 rounded bg-surface-3/60 animate-pulse" />
            <div className="h-4 w-24 rounded bg-surface-3/60 animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </div>
      </PageContainer>
    )
  }

  if (error || !profile) {
    return (
      <PageContainer>
      <div className="space-y-6">
        <PageHeader title="Error" backTo="/jugadores" backLabel="Volver a jugadores" />
        <GlassCard className="p-8 text-center text-accent-light">
          {error ?? 'Jugador no encontrado'}
        </GlassCard>
      </div>
      </PageContainer>
    )
  }

  const { player, aliases, favoriteHand, memberSince, stats } = profile

  return (
    <PageContainer>
    <div className="space-y-6">
      <PageHeader title={player.name} backTo="/jugadores" backLabel="Volver a jugadores" />

      {/* Header del perfil */}
      <motion.div variants={fadeIn} initial="initial" animate="animate">
        <GlassCard className="p-6 flex flex-col md:flex-row items-center gap-6">
          <div className="w-24 h-24 bg-surface-3 rounded-full flex items-center justify-center text-5xl shrink-0 ring-2 ring-glass-border overflow-hidden">
            <img
              src={`/Players/${player.id}.png`}
              alt={player.name}
              className="w-full h-full object-cover object-top"
              style={{ transform: 'scale(1.8)', transformOrigin: 'top center' }}
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; e.currentTarget.parentElement!.textContent = '🐵' }}
            />
          </div>
          <div className="text-center md:text-left">
            <h1 className="text-2xl font-bold tracking-tight">{player.name}</h1>
            {player.nickname && (
              <p className="text-text-secondary">"{player.nickname}"</p>
            )}
            {aliases.length > 0 && (
              <p className="text-text-tertiary text-sm">
                Aliases: {aliases.join(', ')}
              </p>
            )}
            {favoriteHand && (
              <p className="text-text-tertiary text-sm italic mt-2">
                Mano favorita: {favoriteHand}
              </p>
            )}
          </div>
        </GlassCard>
      </motion.div>

      {/* Badges HOF */}
      {(stats.finalSevens > 0 || annualTitles.length > 0) && (
        <motion.div
          className="flex flex-wrap gap-2"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
        >
          {stats.finalSevens > 0 && (
            <span className="px-3 py-1 bg-accent-muted text-accent-light rounded-full text-sm font-medium">
              {stats.finalSevens}x Final Seven
            </span>
          )}
          {annualTitles.map((t) => (
            <span key={t.year} className="px-3 py-1 bg-blue-500/15 text-blue-400 rounded-full text-sm font-medium">
              {ANNUAL_TITLE} {t.year}
            </span>
          ))}
        </motion.div>
      )}

      {/* Stats principales */}
      <motion.div
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <div className="text-2xl font-bold text-text-primary">
              {memberSince ? formatDate(memberSince) : '-'}
            </div>
            <div className="text-text-tertiary text-sm">Miembro desde</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter
              value={stats.totalEvents}
              className="text-2xl font-bold text-text-primary"
            />
            <div className="text-text-tertiary text-sm">Fechas jugadas</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter
              value={stats.totalPoints}
              format={(v) => formatPoints(Math.round(v))}
              className="text-2xl font-bold text-success"
            />
            <div className="text-text-tertiary text-sm">Puntos totales</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter
              value={stats.effectiveness}
              format={(v) => v.toFixed(2)}
              className="text-2xl font-bold text-blue-400"
            />
            <div className="text-text-tertiary text-sm">Efectividad</div>
          </GlassCard>
        </motion.div>
      </motion.div>

      {/* Posiciones */}
      <motion.div variants={fadeIn} initial="initial" animate="animate">
        <h2 className="text-lg font-medium mb-3 text-text-secondary">Posiciones</h2>
        <motion.div
          className="grid grid-cols-3 md:grid-cols-6 gap-3"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
        >
          {[
            { label: '🥇 Oros', value: stats.golds, color: 'text-gold' },
            { label: '🥈 Platas', value: stats.silvers, color: 'text-silver' },
            { label: '🥉 Bronce', value: stats.bronzes, color: 'text-bronze' },
            { label: '4°', value: stats.fourths, color: 'text-text-secondary' },
            { label: '5°', value: stats.fifths, color: 'text-text-secondary' },
            { label: 'Burbujas', value: stats.bubbles, color: 'text-text-tertiary' },
          ].map((s) => (
            <motion.div key={s.label} variants={staggerItem}>
              <GlassCard className="p-4 text-center">
                <AnimatedCounter value={s.value} className={`text-2xl font-bold ${s.color}`} />
                <div className="text-text-tertiary text-sm whitespace-nowrap">{s.label}</div>
              </GlassCard>
            </motion.div>
          ))}
        </motion.div>
      </motion.div>

      {/* Otros stats */}
      <motion.div
        className="grid grid-cols-2 md:grid-cols-4 gap-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter value={stats.finalSevens} className="text-2xl font-bold text-gold" />
            <div className="text-text-tertiary text-sm">Final Seven jugados</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter value={stats.finalTables} className="text-2xl font-bold text-purple-400" />
            <div className="text-text-tertiary text-sm">Mesas finales</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter value={stats.lastPlaces} className="text-2xl font-bold text-accent-light" />
            <div className="text-text-tertiary text-sm">Últimos puestos</div>
          </GlassCard>
        </motion.div>
        <motion.div variants={staggerItem}>
          <GlassCard className="p-4 text-center">
            <AnimatedCounter
              value={stats.golds + stats.silvers + stats.bronzes + stats.fourths + stats.fifths}
              className="text-2xl font-bold text-blue-400"
            />
            <div className="text-text-tertiary text-sm">Podios (top 5)</div>
          </GlassCard>
        </motion.div>
      </motion.div>

      {/* Historial de fechas */}
      <motion.div variants={fadeIn} initial="initial" animate="animate">
        <h2 className="text-lg font-medium mb-3 text-text-secondary">Resultados destacados</h2>
        {historyLoading ? (
          <GlassCard className="p-4">
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-10 rounded-lg bg-surface-3/60 animate-pulse" />
              ))}
            </div>
          </GlassCard>
        ) : history.length === 0 ? (
          <GlassCard className="p-6 text-center text-text-tertiary">
            Sin resultados registrados
          </GlassCard>
        ) : (
          <GlassCard className="overflow-hidden">
            <div className="overflow-x-auto">
              <motion.table
                className="w-full"
                variants={staggerFast}
                initial="initial"
                animate="animate"
              >
                <thead>
                  <tr className="border-b border-glass-border">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-text-tertiary uppercase tracking-wider">Fecha</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-text-tertiary uppercase tracking-wider">Pos</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-text-tertiary uppercase tracking-wider">Pts</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-text-tertiary uppercase tracking-wider hidden sm:table-cell">Temporada</th>
                  </tr>
                </thead>
                <tbody>
                  {(showAll ? history : history.slice(0, INITIAL_SHOW)).map((entry, i) => (
                    <motion.tr
                      key={`${entry.eventId}-${i}`}
                      variants={staggerItem}
                      className={`border-b border-glass-border/50 hover:bg-glass-hover transition-colors ${i % 2 === 0 ? 'bg-glass/20' : ''}`}
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          to={`/historial/${entry.seasonId}/${entry.eventId}`}
                          className="text-sm text-text-primary hover:text-accent-light transition-colors"
                        >
                          #{entry.eventNumber}
                          <span className="text-text-tertiary ml-2 text-xs">
                            {entry.date.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}
                          </span>
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className={`text-sm font-semibold ${
                          entry.position === 1 ? 'text-gold' :
                          entry.position === 2 ? 'text-silver' :
                          entry.position === 3 ? 'text-bronze' :
                          entry.isLastPlace ? 'text-accent-light' :
                          'text-text-primary'
                        }`}>
                          {entry.position === 1 ? '🥇' : entry.position === 2 ? '🥈' : entry.position === 3 ? '🥉' : entry.position}
                          {entry.isLastPlace && ' 💀'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <span className="text-sm font-medium text-success">
                          {formatPoints(entry.points)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right hidden sm:table-cell">
                        <span className="text-xs text-text-tertiary">{entry.seasonName}</span>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </motion.table>
            </div>
            {history.length > INITIAL_SHOW && (
              <button
                onClick={() => setShowAll(!showAll)}
                className="w-full py-3 text-sm text-text-secondary hover:text-accent-light border-t border-glass-border hover:bg-glass-hover transition-colors"
              >
                {showAll ? 'Mostrar menos' : `Ver todas (${history.length})`}
              </button>
            )}
          </GlassCard>
        )}
      </motion.div>
    </div>
    </PageContainer>
  )
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('es-AR', {
    month: 'short',
    year: 'numeric',
  })
}
