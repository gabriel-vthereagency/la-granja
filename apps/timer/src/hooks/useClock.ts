import { useEffect, useState } from 'react'
import { readClock, type ClockReading, type LiveClock } from '@lagranja/core'
import type { BlindLevel } from '@lagranja/types'

const CHECK_MS = 200

/** The tournament clock right now. Renders again only when what it shows changes. */
export function useClock(clock: LiveClock, blinds: BlindLevel[]): ClockReading {
  const [, setShown] = useState('')

  useEffect(() => {
    const interval = setInterval(() => {
      setShown(JSON.stringify(readClock(clock, blinds)))
    }, CHECK_MS)
    return () => clearInterval(interval)
  }, [clock, blinds])

  return readClock(clock, blinds)
}
