import { useState, useEffect } from 'react'
import { getServerTime, type LiveClock } from '@lagranja/core'
import { Hongo } from './Hongo'

interface HeaderProps {
  title: string
  isSummer: boolean
  clock: LiveClock
  /** With a winner, the time of the tournament stops */
  isOver: boolean
}

export function Header({ title, isSummer, clock, isOver }: HeaderProps) {
  const [currentTime, setCurrentTime] = useState(new Date())
  const elapsedSeconds = useElapsedSeconds(clock, isOver)

  // Update current time every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }

  const formatElapsed = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  return (
    <header className="timer-header">
      <div className="header-section header-left">
        <span className="header-label">HORA</span>
        <span className="header-value">{formatTime(currentTime)}</span>
      </div>

      <div className="header-section header-center">
        {isSummer && <Hongo className="header-hongo" />}
        <span className="tournament-title">{title}</span>
        {isSummer && <Hongo className="header-hongo mirrored" />}
      </div>

      <div className="header-section header-right">
        <span className="header-label">TIEMPO DE TORNEO</span>
        <span className="header-value">{formatElapsed(elapsedSeconds)}</span>
      </div>
    </header>
  )
}

/** Tournament time since the first start. Pauses don't stop it, reloading doesn't reset it. */
function useElapsedSeconds(clock: LiveClock, isOver: boolean): number {
  const { startedAt } = clock
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const getElapsed = () =>
      startedAt === null ? 0 : Math.max(0, Math.floor((getServerTime(clock) - startedAt) / 1000))

    // Once over it stays where it was or, after reloading, where it is by then
    if (isOver) {
      setSeconds((prev) => prev || getElapsed())
      return
    }
    setSeconds(getElapsed())
    const interval = setInterval(() => setSeconds(getElapsed()), 1000)
    return () => clearInterval(interval)
  }, [clock, startedAt, isOver])

  return seconds
}
