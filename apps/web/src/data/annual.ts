import type { Season } from '@lagranja/types'

/**
 * Tabla Anual: the points of the Apertura and the Clausura of one year, added
 * up. The Summer Cup does not count.
 *
 * Nothing about it shows on the site until the Apertura of the first year
 * starts. The control app creates that season as `active` on its first night,
 * and that is what switches on the menu entry, the Home top 5, the Reglamento
 * tab and the page. The champion appears once that year's Clausura is marked
 * `finished`.
 */

export const ANNUAL_TITLE = 'Granjero del Año'
export const ANNUAL_PATH = '/tabla-anual'

/** VITE_ANNUAL_FIRST_YEAR=2026 previews it locally with last year's results. */
const previewYear = Number(import.meta.env.VITE_ANNUAL_FIRST_YEAR)
export const ANNUAL_FIRST_YEAR = previewYear > 0 ? previewYear : 2027

export interface AnnualYear {
  year: number
  aperturaId: string
  clausuraId: string | null
  /** True once the Clausura is over, so the first place is the champion */
  closed: boolean
}

/** Years with an annual table under way or closed, most recent first. */
export function getAnnualYears(seasons: Season[]): AnnualYear[] {
  return seasons
    .filter((s) => s.type === 'apertura' && s.year >= ANNUAL_FIRST_YEAR && s.status !== 'upcoming')
    .map((apertura) => {
      const clausura = seasons.find((s) => s.type === 'clausura' && s.year === apertura.year)
      return {
        year: apertura.year,
        aperturaId: apertura.id,
        clausuraId: clausura?.id ?? null,
        closed: clausura?.status === 'finished',
      }
    })
    .sort((a, b) => b.year - a.year)
}
