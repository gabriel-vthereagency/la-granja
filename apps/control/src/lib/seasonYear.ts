import type { SeasonType } from '@lagranja/core'

/**
 * Year a season is filed under. The Summer Cup starts in the last days of
 * December but belongs to the next year (the one opened on 26/12/2024 is
 * Summer Cup 2025). Without this, its first date would land on the previous
 * Summer Cup and overwrite its results.
 */
export function getSeasonYear(type: SeasonType, date: Date): number {
  const isDecember = date.getMonth() === 11
  return date.getFullYear() + (type === 'summer' && isDecember ? 1 : 0)
}
