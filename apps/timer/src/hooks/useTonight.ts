import { useEffect, useState } from 'react'
import { getTonight, type TournamentNight } from '@lagranja/core'

const RECHECK_MS = 60 * 1000

/** What the fixture says is played tonight. Rechecks, so a tab left open does not go stale. */
export function useTonight(): TournamentNight | null {
  const [tonight, setTonight] = useState(() => getTonight(new Date()))

  useEffect(() => {
    const interval = setInterval(() => {
      const next = getTonight(new Date())
      // Same night, same object: avoids rendering everything once a minute
      setTonight((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next))
    }, RECHECK_MS)
    return () => clearInterval(interval)
  }, [])

  return tonight
}
