import { useEffect, useState } from 'react'
import {
  EMPTY_LIVE,
  getFormat,
  getLiveFormat,
  keepFresh,
  singleFlight,
  toLiveTournament,
  type LiveSnapshot,
  type LiveTournament,
  type TournamentNight,
} from '@lagranja/core'
import { supabase } from '../lib/supabase'
import { useClock } from './useClock'

const REFRESH_MS = 20 * 1000
/** Una lectura suelta puede fallar; dos seguidas ya es estar sin conexión */
const FAILURES_TO_WARN = 2

/**
 * El timer solo muestra: quien maneja la noche es el control. Acá no se escribe
 * nada, así que se puede cerrar, recargar o abrir en varias pantallas a la vez.
 */
export function useLiveTournament(tonight: TournamentNight | null) {
  const [live, setLive] = useState<LiveTournament | null>(null)
  const [failures, setFailures] = useState(0)

  useEffect(() => {
    const refresh = singleFlight(async () => {
      const askedAt = Date.now()
      const { data, error } = await supabase.rpc('live_tournament')
      if (error || !data) {
        console.error('[Timer] No se pudo leer el torneo:', error)
        setFailures((n) => n + 1)
        return
      }
      setLive((prev) => toLiveTournament(data as LiveSnapshot, askedAt, (prev ?? EMPTY_LIVE).clock))
      setFailures(0)
    })

    void refresh()
    const channel = supabase
      .channel('timer-live')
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
      // También al reconectarse: lo que pasó durante el corte no se vuelve a avisar
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') void refresh()
      })
    const stop = keepFresh(() => void refresh(), REFRESH_MS)

    return () => {
      stop()
      void channel.unsubscribe()
    }
  }, [])

  const { state, clock } = live ?? EMPTY_LIVE
  const format = getLiveFormat(state, tonight)
  const reading = useClock(clock, getFormat(format).blinds)

  return {
    state,
    clock,
    reading,
    format,
    loading: live === null,
    isOffline: failures >= FAILURES_TO_WARN,
  }
}
