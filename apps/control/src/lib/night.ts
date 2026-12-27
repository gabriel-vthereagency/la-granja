import type { SeasonType, TournamentFormat } from '@lagranja/types'
import {
  getDateFormat,
  getFormat,
  getNightDate,
  getSeasonLabel,
  getSeasonName,
  getSeasonYear,
  getTotalDates,
  type ParsedHeader,
  type TournamentNight,
} from '@lagranja/core'

/** What the live state stores about the night being played. */
export interface TournamentInfo {
  eventId?: string | null
  tournamentName?: string | null
  seasonName?: string | null
  eventNumber?: number | null
  totalEvents?: number | null
  format?: TournamentFormat | null
}

export function toTournamentInfo(night: TournamentNight): TournamentInfo {
  return {
    tournamentName: getFormat(night.format).name ?? getSeasonLabel(night.seasonType),
    seasonName: getSeasonName(night.seasonType, night.year),
    eventNumber: night.eventNumber,
    totalEvents: night.totalEvents,
    format: night.format,
  }
}

/** A night picked by hand, or read from the header of the WhatsApp list. */
export function buildNight(
  seasonType: SeasonType,
  eventNumber: number | null,
  format: TournamentFormat = getDateFormat(seasonType)
): TournamentNight {
  const year = getSeasonYear(seasonType, getNightDate(new Date()))
  const isDate = eventNumber !== null
  return {
    seasonType,
    year,
    format,
    eventNumber,
    totalEvents: isDate ? getTotalDates(seasonType, year) : null,
  }
}

export function getHeaderNight(header: ParsedHeader | null): TournamentNight | null {
  if (!header?.seasonType || !header.eventNumber) return null
  return buildNight(header.seasonType, header.eventNumber)
}

export function isSameNight(a: TournamentNight, b: TournamentNight): boolean {
  return (
    a.seasonType === b.seasonType && a.format === b.format && a.eventNumber === b.eventNumber
  )
}

const SEASON_TYPES: SeasonType[] = ['apertura', 'clausura', 'summer']

/** The night the live state has loaded, or null if nothing is. */
export function getLoadedNight(state: {
  format: TournamentFormat | null
  seasonName: string | null
  eventNumber: number | null
  totalEvents: number | null
}): TournamentNight | null {
  const { format, seasonName, eventNumber, totalEvents } = state
  if (!format || !seasonName) return null
  const year = Number(seasonName.slice(-4))
  const seasonType = SEASON_TYPES.find((type) => getSeasonName(type, year) === seasonName)
  return seasonType ? { seasonType, year, format, eventNumber, totalEvents } : null
}
