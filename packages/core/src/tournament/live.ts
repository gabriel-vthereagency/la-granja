import type {
  GamePhase,
  LivePlayer,
  LiveTournamentState,
  TournamentFormat,
} from '@lagranja/types'
import { getSeasonName, type TournamentNight } from '../season/fixture'
import { getWinner } from './bounties'
import { pickOffset, type LiveClock } from './clock'
import { getFormat } from './formats'

/** Row of live_tournament_players, as live_tournament() returns it. */
interface LivePlayerRow {
  id: string
  player_id: string | null
  name: string
  status: string
  position: number | null
  has_rebuy: boolean
  eliminated_by: string | null
}

/** What the live_tournament() function of the database returns. */
export interface LiveSnapshot {
  /** The database's time when it answered */
  now: string
  state: {
    id: string
    event_id: string | null
    current_level: number
    time_remaining: number
    is_paused: boolean
    clock_at: string
    started_at: string | null
    buy_in_amount: number | null
    tournament_name: string | null
    season_name: string | null
    event_number: number | null
    total_events: number | null
    format: TournamentFormat | null
  }
  players: LivePlayerRow[]
}

export interface LiveTournament {
  state: LiveTournamentState
  clock: LiveClock
}

const DEFAULT_BUY_IN = 12000

/** Until the first read arrives. */
export const EMPTY_LIVE: LiveTournament = {
  state: {
    id: '',
    eventId: null,
    players: [],
    totalRebuys: 0,
    buyInAmount: DEFAULT_BUY_IN,
    tournamentName: null,
    seasonName: null,
    eventNumber: null,
    totalEvents: null,
    format: null,
  },
  clock: {
    level: 0,
    seconds: 0,
    isPaused: true,
    at: 0,
    stamp: '',
    startedAt: null,
    offset: 0,
    margin: Infinity,
  },
}

/** askedAt, in this device's time, is to measure how far off its clock is. */
export function toLiveTournament(
  { now, state, players: rows }: LiveSnapshot,
  askedAt: number,
  previous: LiveClock
): LiveTournament {
  const players = rows.map(toLivePlayer)
  const answeredAt = Date.now()
  return {
    state: {
      id: state.id,
      eventId: state.event_id,
      players,
      totalRebuys: players.filter((p) => p.hasRebuy).length,
      buyInAmount: state.buy_in_amount ?? DEFAULT_BUY_IN,
      tournamentName: state.tournament_name,
      seasonName: state.season_name,
      eventNumber: state.event_number,
      totalEvents: state.total_events,
      format: state.format,
    },
    clock: {
      level: state.current_level,
      seconds: state.time_remaining,
      isPaused: state.is_paused,
      at: Date.parse(state.clock_at),
      stamp: state.clock_at,
      startedAt: state.started_at ? Date.parse(state.started_at) : null,
      ...pickOffset(previous, {
        offset: Date.parse(now) - (askedAt + answeredAt) / 2,
        margin: (answeredAt - askedAt) / 2,
      }),
    },
  }
}

function toLivePlayer(row: LivePlayerRow): LivePlayer {
  const eliminated = row.status === 'eliminated'
  return {
    id: row.id,
    playerId: row.player_id ?? row.id,
    name: row.name,
    status: eliminated ? 'eliminated' : 'active',
    position: row.position,
    hasRebuy: row.has_rebuy,
    eliminatedBy: eliminated ? row.eliminated_by : null,
  }
}

/** Told by who is left, so every screen agrees without anybody saving it. */
export function getGamePhase(players: LivePlayer[]): GamePhase {
  if (getWinner(players)) return 'champion'
  const active = players.filter((p) => p.status === 'active').length
  if (active === 2) return 'heads_up'
  if (active > 2 && active <= 9) return 'final_table'
  return 'normal'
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
