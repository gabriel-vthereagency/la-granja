import type { BlindLevel } from '@lagranja/types'

/**
 * The last clock order of the control, as the database stamped it. Every screen
 * works out the time from here: none of them counts seconds or saves them.
 */
export interface LiveClock {
  level: number
  /** Seconds left when the order was given */
  seconds: number
  isPaused: boolean
  /** When the order was given, in ms of the database's time */
  at: number
  /** The same moment as stored, to tell whether another phone changed it since */
  stamp: string
  /** First start of the night, in ms of the database's time. Null if not started */
  startedAt: number | null
  /** What to add to this device's time to get the database's */
  offset: number
  /** How far off that may be: half of what the answer took, in ms */
  margin: number
}

/** What the clock shows at a given moment. */
export interface ClockReading {
  currentLevel: number
  timeRemaining: number
  isPaused: boolean
}

/** The database's time, whatever this device's clock says. */
export function getServerTime(clock: LiveClock): number {
  return Date.now() + clock.offset
}

/**
 * Of two measures of the offset keeps the finer one, so the seconds on screen
 * don't hop. If they can't both be true, the device's clock was changed: the new
 * one stands.
 */
export function pickOffset(
  previous: Pick<LiveClock, 'offset' | 'margin'>,
  measured: Pick<LiveClock, 'offset' | 'margin'>
): Pick<LiveClock, 'offset' | 'margin'> {
  const wasChanged =
    Math.abs(measured.offset - previous.offset) > measured.margin + previous.margin
  const { offset, margin } =
    wasChanged || measured.margin < previous.margin ? measured : previous
  return { offset, margin }
}

/** The clock moves to the next level by itself, and stops when there are no more. */
export function readClock(
  clock: LiveClock,
  blinds: BlindLevel[],
  now: number = getServerTime(clock)
): ClockReading {
  // Each format has its own blinds: until it starts, it shows the first level's
  if (clock.startedAt === null) {
    return { currentLevel: 0, timeRemaining: blinds[0]?.durationSec ?? 0, isPaused: true }
  }
  if (clock.isPaused) {
    return { currentLevel: clock.level, timeRemaining: clock.seconds, isPaused: true }
  }

  let level = clock.level
  let left = clock.seconds * 1000 - Math.max(0, now - clock.at)
  while (left <= 0) {
    const next = blinds[level + 1]
    if (!next) return { currentLevel: level, timeRemaining: 0, isPaused: true }
    level += 1
    left += next.durationSec * 1000
  }
  return { currentLevel: level, timeRemaining: Math.ceil(left / 1000), isPaused: false }
}
