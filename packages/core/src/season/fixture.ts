import type { SeasonType, TournamentFormat } from '@lagranja/types'

/**
 * Official calendar. The rules page prints it, and the control and the timer
 * read it to know what is being played tonight. If a date moves, change it here.
 */
export interface FixtureSeason {
  type: SeasonType
  year: number
  /** One yyyy-mm-dd per date, in order */
  dates: string[]
  playoffs: { format: TournamentFormat; date: string }[]
}

export const SEASON_FIXTURE: FixtureSeason[] = [
  {
    type: 'summer',
    year: 2027,
    dates: [
      '2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26',
      '2027-02-02', '2027-02-09', '2027-02-16', '2027-02-23',
    ],
    playoffs: [{ format: 'summer_final', date: '2027-03-02' }],
  },
  {
    type: 'apertura',
    year: 2027,
    dates: [
      '2027-03-09', '2027-03-16', '2027-03-23', '2027-03-30', '2027-04-06',
      '2027-04-13', '2027-04-20', '2027-04-27', '2027-05-04', '2027-05-11',
      '2027-05-18', '2027-05-25', '2027-06-01', '2027-06-08', '2027-06-15',
      '2027-06-22', '2027-06-29', '2027-07-06', '2027-07-13', '2027-07-20',
    ],
    playoffs: [
      { format: 'fraca', date: '2027-07-23' },
      { format: 'final', date: '2027-07-27' },
    ],
  },
  {
    type: 'clausura',
    year: 2027,
    dates: [
      '2027-08-03', '2027-08-10', '2027-08-17', '2027-08-24', '2027-08-31',
      '2027-09-07', '2027-09-14', '2027-09-21', '2027-09-28', '2027-10-05',
      '2027-10-12', '2027-10-19', '2027-10-26', '2027-11-02', '2027-11-09',
      '2027-11-16', '2027-11-23', '2027-11-30', '2027-12-07', '2027-12-14',
    ],
    playoffs: [
      { format: 'fraca', date: '2027-12-17' },
      { format: 'final', date: '2027-12-21' },
    ],
  },
]

/** What is played on a given night. */
export interface TournamentNight {
  seasonType: SeasonType
  year: number
  format: TournamentFormat
  /** null in the playoffs, which are not numbered */
  eventNumber: number | null
  totalEvents: number | null
}

const HOUR = 60 * 60 * 1000
const ARGENTINA_OFFSET = 3 * HOUR
/** Tournaments run past midnight: until 6 AM it is still the night before */
const NIGHT_ENDS_AT = 6 * HOUR

/** yyyy-mm-dd of the poker night an instant belongs to, in Argentine time. */
export function getNightDate(now: Date): string {
  return new Date(now.getTime() - ARGENTINA_OFFSET - NIGHT_ENDS_AT).toISOString().slice(0, 10)
}

function listNights(): { date: string; night: TournamentNight }[] {
  return SEASON_FIXTURE.flatMap(({ type, year, dates, playoffs }) => [
    ...dates.map((date, i) => ({
      date,
      night: {
        seasonType: type,
        year,
        format: getDateFormat(type),
        eventNumber: i + 1,
        totalEvents: dates.length,
      },
    })),
    ...playoffs.map(({ format, date }) => ({
      date,
      night: { seasonType: type, year, format, eventNumber: null, totalEvents: null },
    })),
  ])
}

/** What the fixture has for tonight, or null if nothing is played. */
export function getTonight(now: Date): TournamentNight | null {
  const today = getNightDate(now)
  return listNights().find(({ date }) => date === today)?.night ?? null
}

export function getNextNight(now: Date): { date: string; night: TournamentNight } | null {
  const today = getNightDate(now)
  return (
    listNights()
      .filter(({ date }) => date > today)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null
  )
}

export function getDateFormat(type: SeasonType): TournamentFormat {
  return type === 'summer' ? 'summer' : 'regular'
}

/** How many dates a tournament has: the fixture's, or the usual ones. */
export function getTotalDates(type: SeasonType, year: number): number {
  const season = SEASON_FIXTURE.find((s) => s.type === type && s.year === year)
  if (season) return season.dates.length
  return type === 'summer' ? 9 : 20
}

/**
 * Year a season is filed under. The Summer Cup starts in the last days of
 * December but belongs to the next year (the one opened on 26/12/2024 is
 * Summer Cup 2025). Without this, its first date would land on the previous
 * Summer Cup and overwrite its results.
 */
export function getSeasonYear(type: SeasonType, nightDate: string): number {
  const year = Number(nightDate.slice(0, 4))
  const isDecember = nightDate.slice(5, 7) === '12'
  return type === 'summer' && isDecember ? year + 1 : year
}

const SEASON_LABELS: Record<SeasonType, string> = {
  apertura: 'Apertura',
  clausura: 'Clausura',
  summer: 'Summer Cup',
}

export function getSeasonLabel(type: SeasonType): string {
  return SEASON_LABELS[type]
}

export function getSeasonName(type: SeasonType, year: number): string {
  return `${SEASON_LABELS[type]} ${year}`
}
