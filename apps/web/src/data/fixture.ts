import { SEASON_FIXTURE, getFormat, getSeasonLabel } from '@lagranja/core'
import { formatDayMonth, formatShortDay, formatWeekday } from '../utils/days'

/**
 * The calendar as the rules page prints it. The dates live in SEASON_FIXTURE
 * (packages/core), which the control and the timer read too.
 */
export const FIXTURE_YEAR = Math.max(...SEASON_FIXTURE.map((s) => s.year))

export interface FixtureTournament {
  name: string
  period: string
  detail: string
  /** One dd/mm per date, in order. All of them are played on Tuesdays */
  dates: string[]
  finals: { label: string; when: string }[]
}

export const FIXTURE: FixtureTournament[] = SEASON_FIXTURE.filter(
  (s) => s.year === FIXTURE_YEAR
).map(({ type, dates, playoffs }) => ({
  name: getSeasonLabel(type),
  period: `${formatDayMonth(dates[0]!)} — ${formatDayMonth(dates[dates.length - 1]!)}`,
  detail: `${dates.length} fechas + ${type === 'summer' ? 'Mesa Final Inclusiva' : 'Fraca + Final'}`,
  dates: dates.map(formatShortDay),
  finals: playoffs.map(({ format, date }) => ({
    label: getFormat(format).name ?? '',
    when: `${formatWeekday(date)} ${formatShortDay(date)}`,
  })),
}))

export const CANUELAZO = {
  name: 'Cañuelazo',
  when: 'Sábado 16 de enero',
  detail: 'Asado + Truco + Pileta',
  tournament: 'Tag Team Invitational',
}
