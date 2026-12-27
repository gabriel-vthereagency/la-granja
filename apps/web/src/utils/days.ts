/**
 * Reads a yyyy-mm-dd day from the database. `new Date('2026-12-29')` is
 * midnight in London, which in Argentina is still the 28th.
 */
export function parseDay(day: string): Date {
  return new Date(`${day}T12:00:00`)
}

/** "29 de diciembre" */
export function formatDayMonth(day: string): string {
  return parseDay(day).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })
}

/** "29/12" */
export function formatShortDay(day: string): string {
  const [, month, date] = day.split('-')
  return `${date}/${month}`
}

/** "Martes" */
export function formatWeekday(day: string): string {
  const weekday = parseDay(day).toLocaleDateString('es-AR', { weekday: 'long' })
  return weekday.charAt(0).toUpperCase() + weekday.slice(1)
}
