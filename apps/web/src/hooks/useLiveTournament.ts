import { useEffect, useState } from 'react'
import {
  EMPTY_LIVE,
  keepFresh,
  singleFlight,
  toLiveTournament,
  type LiveSnapshot,
  type LiveTournament,
} from '@lagranja/core'
import { supabase } from '../lib/supabase'

const REFRESH_MS = 60 * 1000

/** The tournament as the control left it. Null until it is read. */
export function useLiveTournament(): LiveTournament | null {
  const [live, setLive] = useState<LiveTournament | null>(null)

  useEffect(() => {
    const refresh = singleFlight(async () => {
      const askedAt = Date.now()
      const { data, error } = await supabase.rpc('live_tournament')
      if (error || !data) return
      setLive((prev) => toLiveTournament(data as LiveSnapshot, askedAt, (prev ?? EMPTY_LIVE).clock))
    })

    void refresh()
    const channel = supabase
      .channel('web-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_tournament_state' },
        () => void refresh()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_tournament_players' },
        () => void refresh()
      )
      .subscribe()
    const stop = keepFresh(() => void refresh(), REFRESH_MS)

    return () => {
      stop()
      void channel.unsubscribe()
    }
  }, [])

  return live
}
