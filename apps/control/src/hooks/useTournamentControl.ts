import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { LivePlayer } from '@lagranja/types'
import {
  EMPTY_LIVE,
  getFormat,
  getLiveFormat,
  getNightResults,
  getWinner,
  keepFresh,
  readClock,
  singleFlight,
  toLiveTournament,
  type ClockReading,
  type LiveSnapshot,
  type LiveTournament,
  type SeasonType,
  type TournamentNight,
} from '@lagranja/core'
import type { TournamentInfo } from '../lib/night'
import { supabase } from '../lib/supabase'
import { useSeasons } from './useSeasons'

const REFRESH_MS = 20 * 1000
/** Una lectura suelta puede fallar; dos seguidas ya es estar sin conexión */
const FAILURES_TO_WARN = 2
const CLOCK_ATTEMPTS = 4
const DEADLOCK = '40P01'

interface DbError {
  message: string
  code?: string
}
type Request<T> = PromiseLike<{ data: T | null; error: DbError | null }>

/**
 * El que maneja la noche. Lo guardado en la base es la única verdad: cada acción
 * se guarda y se relee, y ninguna cuenta sale de lo que este celular creía. Así
 * puede haber varios controles abiertos a la vez.
 */
export function useTournamentControl(tonight: TournamentNight | null) {
  const { resolveEvent } = useSeasons()
  const [live, setLive] = useState<LiveTournament>(EMPTY_LIVE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [failures, setFailures] = useState(0)
  // Lo último que se leyó, para las órdenes: no esperan a que se dibuje
  const liveRef = useRef(live)
  const resolvingEventRef = useRef(false)

  const { state, clock } = live
  const format = getLiveFormat(state, tonight)
  const { blinds, countsBounties } = getFormat(format)

  /** Lee el torneo de la base. Devuelve si pudo. */
  const refresh = useMemo(
    () =>
      singleFlight(async (): Promise<boolean> => {
        const askedAt = Date.now()
        const { data, error: readError } = await supabase.rpc('live_tournament')
        setLoading(false)
        if (readError || !data) {
          console.error('[Control] No se pudo leer el torneo:', readError)
          setFailures((n) => n + 1)
          return false
        }
        liveRef.current = toLiveTournament(data as LiveSnapshot, askedAt, liveRef.current.clock)
        setLive(liveRef.current)
        setFailures(0)
        return true
      }),
    []
  )

  // Enterarse de lo que hacen los otros celulares
  useEffect(() => {
    void refresh()
    const channel = supabase
      .channel('control-live')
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
  }, [refresh])

  /** Guarda un cambio y relee el torneo. Devuelve si lo hizo este celular. */
  const save = useCallback(
    async (request: Request<unknown>, failure: string): Promise<boolean> => {
      const { error: saveError } = await request
      if (saveError && !isAlreadyDone(saveError)) {
        setError(getErrorMessage(saveError, failure))
        void refresh()
        return false
      }
      await refresh()
      return !saveError
    },
    [refresh]
  )

  const updateState = useCallback(
    (values: Record<string, unknown>, failure = 'No se pudo guardar el cambio.') =>
      save(
        supabase
          .from('live_tournament_state')
          .update(values)
          .eq('id', liveRef.current.state.id),
        failure
      ),
    [save]
  )

  // --- Reloj ---

  /** Lo que marca el reloj en este momento */
  const getClock = useCallback(() => readClock(liveRef.current.clock, blinds), [blinds])

  /**
   * Da una orden al reloj a partir de lo que marca ahora; null es que no hay nada
   * que cambiar. Solo entra si nadie lo tocó desde la última lectura: si otro
   * celular se adelantó, se relee y se decide de nuevo con lo que haya.
   */
  const orderClock = useCallback(
    async (decide: (now: ClockReading) => ClockReading | null): Promise<boolean> => {
      const failure = 'No se pudo cambiar el reloj.'
      for (let attempt = 0; attempt < CLOCK_ATTEMPTS; attempt++) {
        const next = decide(getClock())
        if (!next) return true

        const { data, error: orderError } = await supabase
          .from('live_tournament_state')
          .update({
            current_level: next.currentLevel,
            time_remaining: next.timeRemaining,
            is_paused: next.isPaused,
            // Que la base le ponga la hora, aunque sea igual a la orden anterior
            clock_at: null,
          })
          .eq('id', liveRef.current.state.id)
          .eq('clock_at', liveRef.current.clock.stamp)
          .select('id')

        if (orderError) {
          setError(getErrorMessage(orderError, failure))
          void refresh()
          return false
        }
        const isRead = await refresh()
        if (data.length > 0) return true
        if (!isRead) break
      }
      setError(`${failure} Probá de nuevo.`)
      return false
    },
    [getClock, refresh]
  )

  const play = useCallback(
    () => orderClock((now) => (now.isPaused ? { ...now, isPaused: false } : null)),
    [orderClock]
  )

  const pause = useCallback(
    () => orderClock((now) => (now.isPaused ? null : { ...now, isPaused: true })),
    [orderClock]
  )

  // Al cambiar de nivel el reloj arranca solo. Si otro celular ya lo pasó a ese
  // nivel, sigue como está: no vuelve a empezar
  const goToLevel = useCallback(
    (index: number) =>
      orderClock((now) => {
        const level = blinds[index]
        if (!level || now.currentLevel === index) return null
        return { currentLevel: index, timeRemaining: level.durationSec, isPaused: false }
      }),
    [blinds, orderClock]
  )

  // Deshacer un cambio de nivel: vuelve todo como estaba, salvo que otro celular
  // ya lo haya movido
  const undoLevel = useCallback(
    (index: number, previous: ClockReading) =>
      orderClock((now) => (now.currentLevel === index ? previous : null)),
    [orderClock]
  )

  // --- Jugadores ---

  /** Devuelve el id de la fila, o null si este celular no lo cargó */
  const addPlayer = useCallback(
    async (player: Pick<LivePlayer, 'playerId' | 'name'>): Promise<string | null> => {
      const { data, error: addError } = await callRpc<string>('add_player', {
        p_tournament_state_id: liveRef.current.state.id,
        p_player_id: player.playerId,
        p_name: player.name,
      })
      await refresh()
      if (!addError) return data

      // Si otro celular lo cargó a la vez, ya está sentado: no es un error
      const isSeated = liveRef.current.state.players.some((p) => p.playerId === player.playerId)
      if (!isSeated) setError(getErrorMessage(addError, `No se pudo cargar a ${player.name}.`))
      return null
    },
    [refresh]
  )

  const removePlayer = useCallback(
    (id: string) =>
      save(callRpc('remove_player', { p_player_id: id }), 'No se pudo sacar al jugador.'),
    [save]
  )

  /** Devuelve el puesto en que salió, o null si no lo eliminó este celular */
  const eliminatePlayer = useCallback(
    async (id: string, eliminatedBy: string | null = null): Promise<number | null> => {
      // El puesto lo calcula la base, con los jugadores trabados: dos celulares a
      // la vez nunca obtienen el mismo
      const request = countsBounties
        ? callRpc<number>('eliminate_player_by', {
            p_player_id: id,
            p_eliminated_by: eliminatedBy,
          })
        : callRpc<number>('eliminate_player', { p_player_id: id })
      const isSaved = await save(request, 'No se pudo marcar la eliminación.')
      return isSaved ? (await request).data : null
    },
    [countsBounties, save]
  )

  const revertElimination = useCallback(
    (id: string) =>
      save(
        callRpc('revert_elimination', { p_player_id: id }),
        'No se pudo volver al jugador a la mesa.'
      ),
    [save]
  )

  const updatePlayer = useCallback(
    (id: string, values: Record<string, unknown>, failure: string) =>
      save(supabase.from('live_tournament_players').update(values).eq('id', id), failure),
    [save]
  )

  // Corregir quién se llevó el bounty de un jugador ya eliminado
  const setEliminatedBy = useCallback(
    (id: string, eliminatedBy: string | null) =>
      updatePlayer(id, { eliminated_by: eliminatedBy }, 'No se pudo guardar el bounty.'),
    [updatePlayer]
  )

  const addRebuy = useCallback(
    (id: string) => updatePlayer(id, { has_rebuy: true }, 'No se pudo guardar la recompra.'),
    [updatePlayer]
  )

  const revertRebuy = useCallback(
    (id: string) => updatePlayer(id, { has_rebuy: false }, 'No se pudo quitar la recompra.'),
    [updatePlayer]
  )

  // --- Torneo ---

  // Qué se juega. La fecha en la base se busca de nuevo, salvo que ya venga
  const setTournamentInfo = useCallback(
    (info: TournamentInfo) =>
      updateState({
        event_id: info.eventId ?? null,
        tournament_name: info.tournamentName,
        season_name: info.seasonName,
        event_number: info.eventNumber,
        total_events: info.totalEvents,
        format: info.format,
      }),
    [updateState]
  )

  /** Busca o crea la fecha en la temporada y la deja asociada. Devuelve su id. */
  const linkEvent = useCallback(
    async (seasonType: SeasonType, eventNumber: number): Promise<string> => {
      const { event, season } = await resolveEvent(seasonType, eventNumber)
      await save(
        supabase
          .from('live_tournament_state')
          .update({ event_id: event.id, season_name: season.name })
          .eq('id', liveRef.current.state.id)
          // Por si mientras tanto otro celular borró todo o cargó otra fecha
          .eq('event_number', eventNumber),
        'No se pudo asociar la fecha.'
      )
      return event.id
    },
    [resolveEvent, save]
  )

  const saveResults = useCallback(async (): Promise<boolean> => {
    const failure = 'No se pudieron guardar los resultados.'
    // Se guarda lo que hay en la base, no lo que quedó en esta pantalla
    if (!(await refresh())) {
      setError(`${failure} Se cortó la conexión: probá de nuevo.`)
      return false
    }
    const { state: night } = liveRef.current
    const nightFormat = getLiveFormat(night, tonight)
    if (!getWinner(night.players)) {
      setError(`${failure} Todavía no hay un ganador.`)
      return false
    }

    try {
      const seasonType = deriveSeasonType(night.tournamentName ?? night.seasonName)
      const eventId =
        night.eventId ??
        (seasonType && night.eventNumber ? await linkEvent(seasonType, night.eventNumber) : null)
      if (!eventId) {
        setError('No hay evento asociado para guardar resultados')
        return false
      }

      const results = getNightResults(night.players, night.buyInAmount, nightFormat).map((r) => ({
        event_id: eventId,
        player_id: r.player.playerId,
        position: r.position,
        rebuys: r.player.hasRebuy ? 1 : 0,
        points: r.points,
        prize: r.prize,
        ...(getFormat(nightFormat).countsBounties && {
          bounty_count: r.bounties,
          bounty_credit_name: r.bountyTakenBy,
        }),
      }))

      // Insertar resultados (upsert para evitar duplicados)
      const { error: insertError } = await supabase
        .from('event_results')
        .upsert(results, { onConflict: 'event_id,player_id' })
      if (insertError) throw insertError

      // Marcar evento como finalizado: hasta entonces no suma en las tablas
      const { error: finishError } = await supabase
        .from('event_nights')
        .update({ status: 'finished' })
        .eq('id', eventId)
      if (finishError) throw finishError

      return true
    } catch (err) {
      setError(getErrorMessage(err, failure))
      return false
    }
  }, [refresh, linkEvent, tonight])

  // Si hay numero de fecha pero no eventId, intentar resolverlo automaticamente
  const { eventId, eventNumber } = state
  const seasonType = deriveSeasonType(state.tournamentName ?? state.seasonName)
  useEffect(() => {
    if (resolvingEventRef.current) return
    if (eventId || !eventNumber || !seasonType) return

    resolvingEventRef.current = true
    linkEvent(seasonType, eventNumber)
      .catch((err) => {
        setError(getErrorMessage(err, 'No se pudo ubicar la fecha en la temporada.'))
      })
      .finally(() => {
        resolvingEventRef.current = false
      })
  }, [linkEvent, eventId, eventNumber, seasonType])

  const clearError = useCallback(() => setError(null), [])

  // Primero el torneo y después los jugadores: si se corta en el medio, la lista
  // sigue a la vista y se puede volver a borrar
  const resetTournament = useCallback(async () => {
    const failure = 'No se pudo borrar el torneo.'
    const isCleared = await updateState(
      {
        current_level: 0,
        is_paused: true,
        started_at: null,
        game_phase: 'normal',
        champion_id: null,
        champion_name: null,
        event_id: null,
        tournament_name: null,
        season_name: null,
        event_number: null,
        total_events: null,
        format: null,
      },
      failure
    )
    if (!isCleared) return
    await save(
      supabase
        .from('live_tournament_players')
        .delete()
        .eq('tournament_state_id', liveRef.current.state.id),
      failure
    )
  }, [save, updateState])

  return {
    state,
    clock,
    format,
    loading,
    error,
    clearError,
    isOffline: failures >= FAILURES_TO_WARN,
    refresh,
    // Reloj
    getClock,
    play,
    pause,
    goToLevel,
    undoLevel,
    // Jugadores
    addPlayer,
    removePlayer,
    eliminatePlayer,
    setEliminatedBy,
    addRebuy,
    revertElimination,
    revertRebuy,
    // Torneo
    setTournamentInfo,
    saveResults,
    resetTournament,
  }
}

/** Dos celulares se pueden trabar entre sí en la base: el que pierde prueba otra vez. */
async function callRpc<T>(
  name: string,
  args: Record<string, unknown>
): Promise<{ data: T | null; error: DbError | null }> {
  const first = await supabase.rpc(name, args)
  return first.error?.code === DEADLOCK ? await supabase.rpc(name, args) : first
}

/** Otro celular hizo lo mismo un instante antes: ya está como se quería. */
function isAlreadyDone({ message }: DbError): boolean {
  return /not active|not eliminated|not found/.test(message)
}

/** Qué pasó, en criollo. Los avisos propios de la base ya vienen en castellano. */
function getErrorMessage(err: unknown, fallback: string): string {
  const message = String((err as { message?: unknown } | null)?.message ?? '')
  if (/fetch|network|load failed|abort/i.test(message)) {
    return `${fallback} Se cortó la conexión: probá de nuevo.`
  }
  if (/ya está|ya no está/.test(message)) return message
  console.error('[Control]', err)
  return `${fallback} Probá de nuevo.`
}

function deriveSeasonType(name?: string | null): SeasonType | null {
  if (!name) return null
  const lower = name.toLowerCase()
  if (lower.includes('apertura')) return 'apertura'
  if (lower.includes('clausura')) return 'clausura'
  if (lower.includes('summer')) return 'summer'
  return null
}
