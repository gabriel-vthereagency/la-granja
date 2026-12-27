import { Link, useParams } from 'react-router-dom'
import { useAnnual } from '../hooks/useAnnual'
import { StandingsTable } from '../components/StandingsTable'
import { GlassCard, PageContainer, PageHeader, TableSkeleton } from '../components/ui'
import { ANNUAL_FIRST_YEAR, ANNUAL_PATH, ANNUAL_TITLE } from '../data/annual'

export function TablaAnualPage() {
  const { year } = useParams()
  const { years, current, standings, loading, error } = useAnnual(year ? Number(year) : undefined)
  const winner = current?.closed ? standings[0] : undefined

  return (
    <PageContainer>
      <div className="space-y-6">
        <PageHeader
          title={current ? `Tabla Anual ${current.year}` : 'Tabla Anual'}
          subtitle="Puntos del Apertura y del Clausura sumados"
        />

        {years.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {years.map((g) => (
              <Link
                key={g.year}
                to={`${ANNUAL_PATH}/${g.year}`}
                className={`px-4 py-1.5 rounded-full text-sm font-medium border transition ${
                  g.year === current?.year
                    ? 'border-accent/50 bg-accent-muted text-text-primary'
                    : 'border-glass-border text-text-secondary hover:border-accent/30 hover:text-text-primary'
                }`}
              >
                {g.year}
              </Link>
            ))}
          </div>
        )}

        {error ? (
          <GlassCard className="p-8 text-center text-accent-light">Error: {error}</GlassCard>
        ) : loading ? (
          <TableSkeleton rows={10} />
        ) : !current ? (
          <GlassCard className="p-8 text-center text-text-secondary">
            {year ? `No hay tabla anual de ${year}` : `La Tabla Anual arranca con el Apertura ${ANNUAL_FIRST_YEAR}`}
          </GlassCard>
        ) : standings.length === 0 ? (
          <GlassCard className="p-8 text-center text-text-secondary">
            Todavía no hay fechas jugadas
          </GlassCard>
        ) : (
          <>
            <GlassCard className="p-5 text-sm text-text-secondary">
              {winner ? (
                <>
                  <Link to={`/jugadores/${winner.playerId}`} className="font-semibold text-blue-400 hover:underline">
                    {winner.player.name}
                  </Link>{' '}
                  es el {ANNUAL_TITLE} {current.year} y se llevó la inscripción a un torneo de live poker.
                </>
              ) : (
                <>
                  El que termine primero al cierre del Clausura es el{' '}
                  <strong className="text-blue-400">{ANNUAL_TITLE}</strong> y se lleva la inscripción a un torneo de
                  live poker.
                </>
              )}
            </GlassCard>
            <StandingsTable
              standings={standings}
              showZones={false}
              splits={new Map(standings.map((s) => [s.playerId, { apertura: s.aperturaPoints, clausura: s.clausuraPoints }]))}
            />
          </>
        )}
      </div>
    </PageContainer>
  )
}
