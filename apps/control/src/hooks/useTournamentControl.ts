import { useEffect, useState, useCallback, useRef } from 'react'
import type {
  LiveTournamentState,
  LivePlayer,
  GamePhase,
  TournamentFormat,
} from '@lagranja/types'
import {
  BLIND_STRUCTURE,
  getFormat,
  getLiveFormat,
  getNightResults,
  isResetRow,
  toLivePlayers,
  type SeasonType,
  type TournamentNight,
} from '@lagranja/core'
import { supabase } from '../lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useSeasons } from './useSeasons'

const DEFAULT_STATE: LiveTournamentState = {
  id: '',
  eventId: null,
  currentLevel: 0,
  timeRemaining: BLIND_STRUCTURE[0]?.durationSec ?? 720,
  isPaused: true,
  gamePhase: 'normal',
  championId: null,
  championName: null,
  players: [],
  totalRebuys: 0,
  buyInAmount: 12000,
  tournamentName: null,
  seasonName: null,
  eventNumber: null,
  totalEvents: null,
  format: null,
  updatedAt: new Date(),
}

/** Cuánto faltaba y cuándo se supo. La cuenta regresiva del control sale de acá. */
export interface ClockAnchor {
  seconds: number
  at: number
}

/** Segundos que faltan ahora. El reloj de verdad es el del timer: esto lo sigue. */
export function getClockSeconds(anchor: ClockAnchor, isPaused: boolean): number {
  if (isPaused) return anchor.seconds
  return Math.max(0, anchor.seconds - Math.floor((Date.now() - anchor.at) / 1000))
}

interface ClockRow {
  time: number
  level: number
  paused: boolean
}

export function useTournamentControl(tonight: TournamentNight | null) {
  const { resolveEvent } = useSeasons()
  const [state, setState] = useState<LiveTournamentState>(DEFAULT_STATE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const format = getLiveFormat(state, tonight)
  const { blinds, countsBounties } = getFormat(format)
  const stateIdRef = useRef<string | null>(null)
  const resolvingEventRef = useRef(false)
  // Copia de los jugadores actuales para validar duplicados sin depender del closure
  const playersRef = useRef<LivePlayer[]>([])
  useEffect(() => {
    playersRef.current = state.players
  }, [state.players])

  // El control no maneja la cuenta regresiva: la lleva el timer, que guarda el
  // tiempo cada 10 segundos. Acá solo se la sigue entre un aviso y el otro.
  const [clock, setClock] = useState<ClockAnchor>(() => ({
    seconds: DEFAULT_STATE.timeRemaining,
    at: Date.now(),
  }))
  const clockRowRef = useRef<ClockRow>({ time: -1, level: 0, paused: true })
  const trackClock = useCallback((row: ClockRow) => {
    const before = clockRowRef.current
    clockRowRef.current = row
    const resumed = before.paused && !row.paused
    if (row.time !== before.time || row.level !== before.level || resumed) {
      setClock({ seconds: row.time, at: Date.now() })
    } else if (row.paused && !before.paused) {
      // Recién pausado: queda donde estaba hasta que el timer mande el exacto
      setClock((prev) => ({ seconds: getClockSeconds(prev, false), at: Date.now() }))
    }
  }, [])

  const channelRef = useRef<RealtimeChannel | null>(null)

  // Realtime subscription para ver actualizaciones del Timer
  useEffect(() => {
    if (!stateIdRef.current || loading) return

    // Helper para cargar jugadores
    const loadPlayers = async () => {
      if (!stateIdRef.current) return
      const { data: playersData } = await supabase
        .from('live_tournament_players')
        .select('*')
        .eq('tournament_state_id', stateIdRef.current)

      const players = toLivePlayers(playersData)

      const totalRebuys = players.filter((p) => p.hasRebuy).length
      setState((prev) => ({ ...prev, players, totalRebuys }))
    }

    // Suscribirse a cambios en live_tournament_state (tiempo del Timer)
    const stateChannel = supabase
      .channel('control-state-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'live_tournament_state',
          filter: `id=eq.${stateIdRef.current}`,
        },
        (payload) => {
          const stateData = payload.new as Record<string, unknown>
          trackClock({
            time: stateData.time_remaining as number,
            level: stateData.current_level as number,
            paused: stateData.is_paused as boolean,
          })

          if (isResetRow(stateData)) {
            const firstLevelDuration = BLIND_STRUCTURE[0]?.durationSec ?? 720
            setState((prev) => ({
              ...prev,
              players: [],
              totalRebuys: 0,
              currentLevel: 0,
              timeRemaining: stateData.time_remaining as number ?? firstLevelDuration,
              isPaused: true,
              gamePhase: 'normal',
              championId: null,
              championName: null,
              eventId: null,
              tournamentName: null,
              seasonName: null,
              eventNumber: null,
              totalEvents: null,
              format: null,
              updatedAt: new Date(stateData.updated_at as string),
            }))
            // El reset ya borró a los jugadores; si no fue un reset, vuelven
            void loadPlayers()
            return
          }

          setState((prev) => ({
            ...prev,
            currentLevel: stateData.current_level as number,
            timeRemaining: stateData.time_remaining as number,
            isPaused: stateData.is_paused as boolean,
            eventId: stateData.event_id !== undefined ? (stateData.event_id as string | null) : prev.eventId,
            gamePhase: stateData.game_phase ? (stateData.game_phase as GamePhase) : prev.gamePhase,
            championId: stateData.champion_id !== undefined ? (stateData.champion_id as string | null) : prev.championId,
            championName: stateData.champion_name !== undefined ? (stateData.champion_name as string | null) : prev.championName,
            buyInAmount: typeof stateData.buy_in_amount === 'number' ? stateData.buy_in_amount : prev.buyInAmount,
            tournamentName: stateData.tournament_name !== undefined ? (stateData.tournament_name as string | null) : prev.tournamentName,
            seasonName: stateData.season_name !== undefined ? (stateData.season_name as string | null) : prev.seasonName,
            eventNumber: stateData.event_number !== undefined ? (stateData.event_number as number | null) : prev.eventNumber,
            totalEvents: stateData.total_events !== undefined ? (stateData.total_events as number | null) : prev.totalEvents,
            format: stateData.format !== undefined ? (stateData.format as TournamentFormat | null) : prev.format,
            updatedAt: new Date(stateData.updated_at as string),
          }))
        }
      )
      .subscribe((status) => {
        console.log('[Control] State subscription status:', status)
      })

    // Suscribirse a cambios en live_tournament_players
    const playersChannel = supabase
      .channel('control-players-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_tournament_players',
          filter: `tournament_state_id=eq.${stateIdRef.current}`,
        },
        () => void loadPlayers()
      )
      .subscribe((status) => {
        console.log('[Control] Players subscription status:', status)
      })

    channelRef.current = stateChannel

    return () => {
      stateChannel.unsubscribe()
      playersChannel.unsubscribe()
    }
  }, [loading, trackClock])

  // Leer el torneo de la base: al abrir y cada vez que el control vuelve a la vista
  const refresh = useCallback(async () => {
    try {
      let { data: stateData, error: fetchError } = await supabase
        .from('live_tournament_state')
        .select('*')
        .limit(1)
        .single()

      if (fetchError) {
        if (fetchError.code === 'PGRST116') {
          // No hay registro, crear uno nuevo
          const { data: newData, error: insertError } = await supabase
            .from('live_tournament_state')
            .insert({
              current_level: 0,
              time_remaining: BLIND_STRUCTURE[0]?.durationSec ?? 720,
              is_paused: true,
              buy_in_amount: 12000,
            })
            .select()
            .single()

          if (insertError) throw insertError
          stateData = newData
        } else {
          throw fetchError
        }
      }

      if (stateData) {
        stateIdRef.current = stateData.id

        // Cargar jugadores
        const { data: playersData } = await supabase
          .from('live_tournament_players')
          .select('*')
          .eq('tournament_state_id', stateData.id)

        const players = toLivePlayers(playersData)

        const totalRebuys = players.filter((p) => p.hasRebuy).length

        trackClock({
          time: stateData.time_remaining,
          level: stateData.current_level,
          paused: stateData.is_paused,
        })
        setState({
          id: stateData.id,
          eventId: stateData.event_id,
          currentLevel: stateData.current_level,
          timeRemaining: stateData.time_remaining,
          isPaused: stateData.is_paused,
          gamePhase: (stateData.game_phase as GamePhase) ?? 'normal',
          championId: stateData.champion_id,
          championName: stateData.champion_name,
          players,
          totalRebuys,
          buyInAmount: stateData.buy_in_amount ?? 12000,
          tournamentName: stateData.tournament_name ?? null,
          seasonName: stateData.season_name ?? null,
          eventNumber: stateData.event_number ?? null,
          totalEvents: stateData.total_events ?? null,
          format: stateData.format ?? null,
          updatedAt: new Date(stateData.updated_at),
        })
      }
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo leer el torneo.'))
    } finally {
      setLoading(false)
    }
  }, [trackClock])

  useEffect(() => {
    void refresh()

    // Con el celular bloqueado no llegan los cambios: al volver se lee todo de nuevo
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    const handleOnline = () => void refresh()
    document.addEventListener('visibilitychange', handleVisible)
    window.addEventListener('online', handleOnline)
    return () => {
      document.removeEventListener('visibilitychange', handleVisible)
      window.removeEventListener('online', handleOnline)
    }
  }, [refresh])

  // Actualizar estado en Supabase
  const updateState = useCallback(async (updates: Partial<LiveTournamentState>): Promise<boolean> => {
    if (!stateIdRef.current) return false

    const dbUpdates: Record<string, unknown> = {}

    if (updates.eventId !== undefined) dbUpdates.event_id = updates.eventId
    if (updates.currentLevel !== undefined) dbUpdates.current_level = updates.currentLevel
    if (updates.timeRemaining !== undefined) dbUpdates.time_remaining = updates.timeRemaining
    if (updates.isPaused !== undefined) dbUpdates.is_paused = updates.isPaused
    if (updates.buyInAmount !== undefined) dbUpdates.buy_in_amount = updates.buyInAmount
    if (updates.gamePhase !== undefined) dbUpdates.game_phase = updates.gamePhase
    if (updates.championId !== undefined) dbUpdates.champion_id = updates.championId
    if (updates.championName !== undefined) dbUpdates.champion_name = updates.championName
    if (updates.tournamentName !== undefined) dbUpdates.tournament_name = updates.tournamentName
    if (updates.seasonName !== undefined) dbUpdates.season_name = updates.seasonName
    if (updates.eventNumber !== undefined) dbUpdates.event_number = updates.eventNumber
    if (updates.totalEvents !== undefined) dbUpdates.total_events = updates.totalEvents
    if (updates.format !== undefined) dbUpdates.format = updates.format

    try {
      const { error: updateError } = await supabase
        .from('live_tournament_state')
        .update(dbUpdates)
        .eq('id', stateIdRef.current)

      if (updateError) throw updateError

      // Actualizar estado local
      const row = clockRowRef.current
      trackClock({
        time: updates.timeRemaining ?? row.time,
        level: updates.currentLevel ?? row.level,
        paused: updates.isPaused ?? row.paused,
      })
      setState((prev) => ({ ...prev, ...updates, updatedAt: new Date() }))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar el cambio.'))
      return false
    }
  }, [trackClock])

  // Controles del reloj
  const play = useCallback(() => updateState({ isPaused: false }), [updateState])
  const pause = useCallback(() => updateState({ isPaused: true }), [updateState])

  // Al cambiar de nivel el reloj arranca solo
  const goToLevel = useCallback(
    (index: number) => {
      const level = blinds[index]
      if (!level) return Promise.resolve(false)
      return updateState({
        currentLevel: index,
        timeRemaining: level.durationSec,
        isPaused: false,
      })
    },
    [blinds, updateState]
  )

  // Deshacer un cambio de nivel: vuelve el nivel, el tiempo que faltaba y la pausa
  const restoreLevel = useCallback(
    (previous: Pick<LiveTournamentState, 'currentLevel' | 'timeRemaining' | 'isPaused'>) =>
      updateState(previous),
    [updateState]
  )

  // Gestión de jugadores (guardar en DB)
  // Devuelve el id de la fila, o null si no se pudo cargar
  const addPlayer = useCallback(async (player: LivePlayer): Promise<string | null> => {
    if (!stateIdRef.current) return null

    // Failsafe cliente: no permitir el mismo jugador dos veces en el torneo.
    // La DB también lo rechaza (migración 020), esto evita el round-trip.
    const duplicate = playersRef.current.find(
      (p) =>
        p.playerId === player.playerId ||
        p.name.trim().toLowerCase() === player.name.trim().toLowerCase()
    )
    if (duplicate) {
      setError(`${duplicate.name} ya está registrado en este torneo`)
      return null
    }

    try {
      const { data: newId, error: rpcError } = await supabase
        .rpc('add_player', {
          p_tournament_state_id: stateIdRef.current,
          p_player_id: player.playerId,
          p_name: player.name,
        })

      if (rpcError) throw rpcError

      if (newId) {
        const newPlayer: LivePlayer = {
          id: newId as unknown as string,
          playerId: player.playerId,
          name: player.name,
          status: 'active',
          position: null,
          hasRebuy: false,
        }
        setState((prev) => ({
          ...prev,
          players: [...prev.players, newPlayer],
        }))
      }
      return newId as unknown as string | null
    } catch (err) {
      setError(getErrorMessage(err, `No se pudo cargar a ${player.name}.`))
      return null
    }
  }, [])

  const removePlayer = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: rpcError } = await supabase
        .rpc('remove_player', { p_player_id: id })

      if (rpcError) throw rpcError

      setState((prev) => ({
        ...prev,
        players: prev.players.filter((p) => p.id !== id),
      }))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo sacar al jugador.'))
      return false
    }
  }, [])

  // Determinar la fase del juego basada en jugadores activos
  const determineGamePhase = useCallback((activePlayers: number): GamePhase => {
    if (activePlayers <= 1) return 'champion'
    if (activePlayers === 2) return 'heads_up'
    if (activePlayers <= 9) return 'final_table'
    return 'normal'
  }, [])

  const eliminatePlayer = useCallback(async (
    id: string,
    eliminatedBy: string | null = null
  ): Promise<boolean> => {
    try {
      // Posición se calcula atómicamente en el servidor (función SQL) para evitar
      // race conditions cuando múltiples dispositivos eliminan jugadores simultáneamente.
      // La función bloquea las filas del torneo con FOR UPDATE, garantizando que
      // dos eliminaciones concurrentes nunca obtengan la misma posición.
      const { data: position, error: rpcError } = countsBounties
        ? await supabase.rpc('eliminate_player_by', {
            p_player_id: id,
            p_eliminated_by: eliminatedBy,
          })
        : await supabase.rpc('eliminate_player', { p_player_id: id })

      if (rpcError) throw rpcError

      // Actualizar estado local y calcular nueva fase
      setState((prev) => {
        const updatedPlayers = prev.players.map((p) =>
          p.id === id ? { ...p, status: 'eliminated' as const, position, eliminatedBy } : p
        )
        const activeCount = updatedPlayers.filter((p) => p.status === 'active').length
        const newPhase = determineGamePhase(activeCount)

        // Si hay un campeón, obtener su info
        let championId = prev.championId
        let championName = prev.championName
        if (newPhase === 'champion') {
          const champion = updatedPlayers.find((p) => p.status === 'active')
          if (champion) {
            championId = champion.playerId
            championName = champion.name
            // Marcar al campeón como posición 1
            const championIndex = updatedPlayers.findIndex((p) => p.id === champion.id)
            if (championIndex !== -1 && updatedPlayers[championIndex]) {
              updatedPlayers[championIndex] = { ...updatedPlayers[championIndex], position: 1 } as LivePlayer
            }
          }
        }

        // Actualizar fase en DB si cambió
        if (newPhase !== prev.gamePhase) {
          const dbUpdates: Record<string, unknown> = { game_phase: newPhase }
          if (newPhase === 'champion' && championId) {
            dbUpdates.champion_id = championId
            dbUpdates.champion_name = championName
            dbUpdates.is_paused = true // Pausar reloj cuando hay campeón

            // Guardar posición 1 del campeón en la DB
            const champion = updatedPlayers.find((p) => p.status === 'active')
            if (champion?.id) {
              void supabase
                .from('live_tournament_players')
                .update({ position: 1 })
                .eq('id', champion.id)
                .then(({ error: e }) => e && console.error('[Control] Champion pos update error:', e))
            }
          }
          void supabase
            .from('live_tournament_state')
            .update(dbUpdates)
            .eq('id', stateIdRef.current!)
            .then(({ error: e }) => e && console.error('[Control] Phase update error:', e))
        }

        return {
          ...prev,
          players: updatedPlayers,
          gamePhase: newPhase,
          championId,
          championName,
          isPaused: newPhase === 'champion' ? true : prev.isPaused,
        }
      })
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo marcar la eliminación.'))
      return false
    }
  }, [countsBounties, determineGamePhase])

  // Corregir quién se llevó el bounty de un jugador ya eliminado
  const setEliminatedBy = useCallback(async (
    id: string,
    eliminatedBy: string | null
  ): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('live_tournament_players')
        .update({ eliminated_by: eliminatedBy })
        .eq('id', id)

      if (updateError) throw updateError

      setState((prev) => ({
        ...prev,
        players: prev.players.map((p) => (p.id === id ? { ...p, eliminatedBy } : p)),
      }))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar el bounty.'))
      return false
    }
  }, [])

  const addRebuy = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('live_tournament_players')
        .update({ has_rebuy: true })
        .eq('id', id)

      if (updateError) throw updateError

      setState((prev) => ({
        ...prev,
        players: prev.players.map((p) =>
          p.id === id ? { ...p, hasRebuy: true } : p
        ),
        totalRebuys: prev.totalRebuys + 1,
      }))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo guardar la recompra.'))
      return false
    }
  }, [])

  // Deshacer eliminación (volver a activo)
  const revertElimination = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: rpcError } = await supabase
        .rpc('revert_elimination', { p_player_id: id })

      if (rpcError) throw rpcError

      const players = playersRef.current.map((p) =>
        p.id === id
          ? { ...p, status: 'active' as const, position: null, eliminatedBy: null }
          : p
      )
      const activePlayers = players.filter((p) => p.status === 'active')
      setState((prev) => ({ ...prev, players }))

      // Si ya había campeón deja de serlo: hay que volver la fase atrás, o la
      // próxima eliminación no lo anuncia
      if (activePlayers.length === 2) {
        const formerChampion = activePlayers.find((p) => p.id !== id)
        if (formerChampion?.id) {
          await supabase
            .from('live_tournament_players')
            .update({ position: null })
            .eq('id', formerChampion.id)
        }
      }
      return await updateState({
        gamePhase: determineGamePhase(activePlayers.length),
        championId: null,
        championName: null,
      })
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo volver al jugador a la mesa.'))
      return false
    }
  }, [determineGamePhase, updateState])

  // Deshacer rebuy
  const revertRebuy = useCallback(async (id: string): Promise<boolean> => {
    try {
      const { error: updateError } = await supabase
        .from('live_tournament_players')
        .update({ has_rebuy: false })
        .eq('id', id)

      if (updateError) throw updateError

      setState((prev) => ({
        ...prev,
        players: prev.players.map((p) =>
          p.id === id ? { ...p, hasRebuy: false } : p
        ),
        totalRebuys: Math.max(0, prev.totalRebuys - 1),
      }))
      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo quitar la recompra.'))
      return false
    }
  }, [])

  // Guardar resultados en event_results
  const saveResults = useCallback(async () => {
    if (!stateIdRef.current) {
      setError('No hay torneo activo para guardar resultados')
      return false
    }

    try {
      let eventId = state.eventId

      if (!eventId && state.eventNumber) {
        const seasonType = deriveSeasonType(
          state.tournamentName ?? state.seasonName
        )

        if (seasonType) {
          const resolved = await resolveEvent(seasonType, state.eventNumber)
          eventId = resolved.event.id
          await updateState({
            eventId,
            seasonName: resolved.season.name,
          })
        }
      }

      if (!eventId) {
        setError('No hay evento asociado para guardar resultados')
        return false
      }

      const results = getNightResults(state.players, state.buyInAmount, format).map((r) => ({
        event_id: eventId,
        player_id: r.player.playerId,
        position: r.position,
        rebuys: r.player.hasRebuy ? 1 : 0,
        points: r.points,
        prize: r.prize,
        ...(countsBounties && {
          bounty_count: r.bounties,
          bounty_credit_name: r.bountyTakenBy,
        }),
      }))

      // Insertar resultados (upsert para evitar duplicados)
      const { error: insertError } = await supabase
        .from('event_results')
        .upsert(results, { onConflict: 'event_id,player_id' })

      if (insertError) throw insertError

      // Marcar evento como finalizado
      await supabase
        .from('event_nights')
        .update({ status: 'finished' })
        .eq('id', eventId)

      return true
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudieron guardar los resultados.'))
      return false
    }
  }, [
    resolveEvent,
    state.eventId,
    state.eventNumber,
    state.players,
    state.buyInAmount,
    format,
    countsBounties,
    state.tournamentName,
    state.seasonName,
    updateState,
  ])

  // Si hay numero de fecha pero no eventId, intentar resolverlo automaticamente
  useEffect(() => {
    if (resolvingEventRef.current) return
    if (state.eventId || !state.eventNumber) return

    const seasonType = deriveSeasonType(
      state.tournamentName ?? state.seasonName
    )
    if (!seasonType) return

    resolvingEventRef.current = true
    resolveEvent(seasonType, state.eventNumber)
      .then((resolved) => {
        updateState({
          eventId: resolved.event.id,
          seasonName: resolved.season.name,
        })
      })
      .catch((err) => {
        console.error('[Control] Error resolviendo evento automáticamente:', err)
        setError(getErrorMessage(err, 'No se pudo ubicar la fecha en la temporada.'))
      })
      .finally(() => {
        resolvingEventRef.current = false
      })
  }, [
    resolveEvent,
    state.eventId,
    state.eventNumber,
    state.tournamentName,
    state.seasonName,
    updateState,
  ])

  const clearError = useCallback(() => setError(null), [])

  // Reset torneo
  const resetTournament = useCallback(async () => {
    if (!stateIdRef.current) return

    try {
      // Eliminar todos los jugadores
      await supabase
        .from('live_tournament_players')
        .delete()
        .eq('tournament_state_id', stateIdRef.current)

      // Resetear estado en DB (UN SOLO UPDATE con todos los campos)
      const firstLevel = BLIND_STRUCTURE[0]
      const firstLevelDuration = firstLevel?.durationSec ?? 720

      await supabase
        .from('live_tournament_state')
        .update({
          current_level: 0,
          time_remaining: firstLevelDuration,
          is_paused: true,
          game_phase: 'normal',
          champion_id: null,
          champion_name: null,
          event_id: null,
          tournament_name: null,
          season_name: null,
          event_number: null,
          total_events: null,
          format: null,
        })
        .eq('id', stateIdRef.current)

      // Actualizar estado local
      setState((prev) => ({
        ...prev,
        players: [],
        totalRebuys: 0,
        currentLevel: 0,
        timeRemaining: firstLevelDuration,
        isPaused: true,
        gamePhase: 'normal',
        championId: null,
        championName: null,
        eventId: null,
        tournamentName: null,
        seasonName: null,
        eventNumber: null,
        totalEvents: null,
        format: null,
      }))
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo borrar el torneo.'))
    }
  }, [])

  // Asociar evento al torneo
  const setEventId = useCallback(async (eventId: string) => {
    if (!stateIdRef.current) return

    try {
      const { error: updateError } = await supabase
        .from('live_tournament_state')
        .update({ event_id: eventId })
        .eq('id', stateIdRef.current)

      if (updateError) throw updateError

      setState((prev) => ({ ...prev, eventId }))
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo asociar la fecha.'))
    }
  }, [])

  // Actualizar info del torneo para display (nombre/fecha)
  const setTournamentInfo = useCallback(
    async (info: {
      eventId?: string | null
      tournamentName?: string | null
      seasonName?: string | null
      eventNumber?: number | null
      totalEvents?: number | null
      format?: TournamentFormat | null
    }) => {
      const hasUpdates = Object.values(info).some((value) => value !== undefined)
      if (!hasUpdates) return
      // Cada formato tiene sus ciegas: antes de arrancar, el reloj se pone en
      // la duración del primer nivel de lo que se va a jugar
      const notStarted = state.currentLevel === 0 && state.isPaused
      const firstLevel = info.format ? getFormat(info.format).blinds[0] : undefined
      await updateState({
        ...info,
        ...(notStarted && firstLevel && { timeRemaining: firstLevel.durationSec }),
      })
    },
    [state.currentLevel, state.isPaused, updateState]
  )

  return {
    state,
    format,
    loading,
    error,
    clearError,
    refresh,
    // Controles del reloj
    clock,
    play,
    pause,
    goToLevel,
    restoreLevel,
    // Gestión de jugadores
    addPlayer,
    removePlayer,
    eliminatePlayer,
    setEliminatedBy,
    addRebuy,
    // Deshacer
    revertElimination,
    revertRebuy,
    // Reset
    resetTournament,
    // Evento
    setEventId,
    setTournamentInfo,
    // Resultados
    saveResults,
  }
}

/** Qué pasó, en criollo. Los avisos propios de la base ya vienen en castellano. */
function getErrorMessage(err: unknown, fallback: string): string {
  const message = String((err as { message?: unknown } | null)?.message ?? '')
  if (/fetch|network|load failed/i.test(message)) {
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



