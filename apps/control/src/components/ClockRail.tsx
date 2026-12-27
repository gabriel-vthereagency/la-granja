import { formatBlinds, getLevelNumber, type LiveClock } from '@lagranja/core'
import type { BlindLevel } from '@lagranja/types'
import { useClock } from '../hooks/useClock'

interface ClockRailProps {
  blinds: BlindLevel[]
  clock: LiveClock
  onPlay: () => void
  onPause: () => void
  onOpenLevels: () => void
}

/** Level, time left and pause, always in view. */
export function ClockRail({
  blinds,
  clock,
  onPlay,
  onPause,
  onOpenLevels,
}: ClockRailProps) {
  const { currentLevel, timeRemaining, isPaused } = useClock(clock, blinds)
  const level = blinds[currentLevel]
  const next = blinds[currentLevel + 1]
  const isBreak = level?.type === 'break'
  const hasStarted = !(isPaused && currentLevel === 0 && timeRemaining >= (level?.durationSec ?? 0))

  const getDetail = () => {
    if (!next && timeRemaining === 0) return 'No hay más niveles'
    if (isPaused) return hasStarted ? 'En pausa' : 'Sin arrancar'
    if (!next) return 'Último nivel'
    return next.type === 'break' ? 'Sigue el break' : `Sigue ${formatBlinds(next)}`
  }

  return (
    <section aria-label="Reloj" className="bg-baranda">
      <div className="flex items-center gap-2 px-3 py-2.5">
        <button
          onClick={onOpenLevels}
          className="btn btn-linea min-h-14 min-w-24 flex-col gap-0 px-2 max-[22.5rem]:min-w-20"
          aria-label={`Cambiar de nivel. Ahora: ${isBreak ? 'break' : `nivel ${getLevelNumber(currentLevel, blinds)}`}`}
        >
          {!isBreak && (
            <span className="text-sm font-semibold text-apagado">
              Nivel {getLevelNumber(currentLevel, blinds)}
            </span>
          )}
          <span className="text-xl font-extrabold">{level ? (isBreak ? 'Break' : formatBlinds(level)) : '-'}</span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div
            role="timer"
            className={`text-[2.625rem] max-[22.5rem]:text-4xl leading-none font-extrabold font-stretch-90% tabular-nums ${isPaused ? 'text-apagado' : ''}`}
          >
            {formatClock(timeRemaining)}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-apagado">{getDetail()}</div>
        </div>

        {isPaused ? (
          <button onClick={onPlay} className="btn btn-hueso min-h-14 min-w-24 max-[22.5rem]:min-w-20 max-[22.5rem]:px-2">
            <svg viewBox="0 0 24 24" className="h-5 w-5 max-[22.5rem]:hidden" aria-hidden="true">
              <path d="M6 3.5v17l14-8.5z" fill="currentColor" />
            </svg>
            {hasStarted ? 'Seguir' : 'Arrancar'}
          </button>
        ) : (
          <button onClick={onPause} className="btn btn-linea min-h-14 min-w-24 max-[22.5rem]:min-w-20 max-[22.5rem]:px-2">
            <svg viewBox="0 0 24 24" className="h-5 w-5 max-[22.5rem]:hidden" aria-hidden="true">
              <path d="M5 4h5v16H5zM14 4h5v16h-5z" fill="currentColor" />
            </svg>
            Pausa
          </button>
        )}
      </div>
    </section>
  )
}

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
