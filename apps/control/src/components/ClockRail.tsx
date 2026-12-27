import { useEffect, useState } from 'react'
import { formatBlinds, getLevelNumber } from '@lagranja/core'
import type { BlindLevel } from '@lagranja/types'
import { getClockSeconds, type ClockAnchor } from '../hooks/useTournamentControl'

/** The timer reports every 10 seconds: past this, it is closed or offline */
const TIMER_SILENT_MS = 25 * 1000

interface ClockRailProps {
  blinds: BlindLevel[]
  currentLevel: number
  isPaused: boolean
  clock: ClockAnchor
  onPlay: () => void
  onPause: () => void
  onOpenLevels: () => void
}

/** Level, time left and pause, always in view. */
export function ClockRail({
  blinds,
  currentLevel,
  isPaused,
  clock,
  onPlay,
  onPause,
  onOpenLevels,
}: ClockRailProps) {
  useTick(!isPaused)
  const level = blinds[currentLevel]
  const next = blinds[currentLevel + 1]
  const isBreak = level?.type === 'break'
  const seconds = getClockSeconds(clock, isPaused)
  const hasStarted = !(isPaused && currentLevel === 0 && seconds >= (level?.durationSec ?? 0))
  const timerIsSilent = !isPaused && Date.now() - clock.at > TIMER_SILENT_MS

  const getDetail = () => {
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
            {formatClock(seconds)}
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
      {timerIsSilent && (
        <p role="alert" className="bg-hueso px-4 py-2 font-semibold text-tinta">
          El timer no responde. Fijate que su página esté abierta: sin ella el reloj no corre.
        </p>
      )}
    </section>
  )
}

/** Renders again every second while the clock runs. */
function useTick(isRunning: boolean) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!isRunning) return
    const interval = setInterval(() => setTick((t) => t + 1), 1000)
    return () => clearInterval(interval)
  }, [isRunning])
}

function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
