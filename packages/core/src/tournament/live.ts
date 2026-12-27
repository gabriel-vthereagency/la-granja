import type { LivePlayer, LiveTournamentState, TournamentFormat } from '@lagranja/types'
import { getSeasonName, type TournamentNight } from '../season/fixture'
import { getFormat } from './formats'

/** Row of live_tournament_players, as the control and the timer read it. */
interface LivePlayerRow {
  id: string
  player_id: string | null
  name: string
  status: string
  position: number | null
  has_rebuy: boolean
  eliminated_by?: string | null
}

export function toLivePlayers(rows: LivePlayerRow[] | null): LivePlayer[] {
  return (rows ?? []).map((p) => {
    const eliminated = p.status === 'eliminated'
    return {
      id: p.id,
      playerId: p.player_id ?? p.id,
      name: p.name,
      status: eliminated ? 'eliminated' : 'active',
      position: p.position,
      hasRebuy: p.has_rebuy,
      eliminatedBy: eliminated ? (p.eliminated_by ?? null) : null,
    }
  })
}

/** Whether an update of live_tournament_state is the control's reset. */
export function isResetRow(row: Record<string, unknown>): boolean {
  return (
    row.current_level === 0 &&
    row.is_paused === true &&
    row.champion_id === null &&
    row.event_id === null &&
    row.game_phase === 'normal' &&
    !row.tournament_name &&
    !row.format
  )
}

type LoadedTournament = Pick<
  LiveTournamentState,
  'format' | 'tournamentName' | 'seasonName' | 'eventNumber' | 'totalEvents'
>

/** The loaded tournament's format or, with nothing loaded, tonight's. */
export function getLiveFormat(
  state: LoadedTournament,
  tonight: TournamentNight | null
): TournamentFormat {
  if (state.format) return state.format
  const name = (state.tournamentName ?? state.seasonName)?.toLowerCase()
  if (name) return name.includes('summer') ? 'summer' : 'regular'
  return tonight?.format ?? 'regular'
}

/** "Summer Cup 2027 · Fecha 1/9" or "Fraca Seven · Apertura 2027" */
export function getNightTitle(night: TournamentNight): string {
  const season = getSeasonName(night.seasonType, night.year)
  const { name } = getFormat(night.format)
  if (name) return `${name} · ${season}`
  const total = night.totalEvents ? `/${night.totalEvents}` : ''
  return night.eventNumber ? `${season} · Fecha ${night.eventNumber}${total}` : season
}

/** Title of the loaded tournament or, with nothing loaded, tonight's. */
export function getLiveTitle(
  state: LoadedTournament,
  tonight: TournamentNight | null
): string | null {
  const season = state.seasonName ?? state.tournamentName
  if (!season) return tonight ? getNightTitle(tonight) : null
  const name = state.format ? getFormat(state.format).name : null
  if (name) return `${name} · ${season}`
  const total = state.totalEvents ? `/${state.totalEvents}` : ''
  return state.eventNumber ? `${season} · Fecha ${state.eventNumber}${total}` : season
}
