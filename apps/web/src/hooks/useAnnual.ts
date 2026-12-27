import useSWR from 'swr'
import { useSeasons } from './useSeasons'
import { fetchLastEventPositions, fetchStandings } from './useStandings'
import { getAnnualYears, type AnnualYear } from '../data/annual'
import { mergeAnnualStandings, type AnnualStanding } from '../utils/standings'

export interface AnnualChampion {
  playerId: string
  playerName: string
  /** One entry per title, most recent first */
  titles: { year: number; points: number }[]
}

async function fetchAnnual({ aperturaId, clausuraId }: AnnualYear): Promise<AnnualStanding[]> {
  const [apertura, clausura, clausuraLast] = await Promise.all([
    fetchStandings(aperturaId),
    clausuraId ? fetchStandings(clausuraId) : [],
    clausuraId ? fetchLastEventPositions(clausuraId) : new Map<string, number>(),
  ])

  // The last night of the year is the Clausura's, or the Apertura's before that
  const last = clausuraLast.size > 0 ? clausuraLast : await fetchLastEventPositions(aperturaId)
  return mergeAnnualStandings(apertura, clausura, last)
}

const keyFor = (g: AnnualYear) => `annual-${g.year}-${g.clausuraId ?? 'apertura'}`

/** Annual table of a given year, or of the most recent one if none is given. */
export function useAnnual(year?: number) {
  const { seasons, loading: seasonsLoading, error: seasonsError } = useSeasons()
  const years = getAnnualYears(seasons)
  const current = (year ? years.find((g) => g.year === year) : years[0]) ?? null

  const { data, error, isLoading } = useSWR(
    current ? keyFor(current) : null,
    () => fetchAnnual(current!),
    { revalidateOnFocus: false }
  )

  return {
    years,
    current,
    standings: data ?? [],
    loading: seasonsLoading || isLoading,
    error: seasonsError ?? error?.message ?? null,
  }
}

async function fetchChampions(closed: AnnualYear[]): Promise<AnnualChampion[]> {
  const tables = await Promise.all(closed.map(fetchAnnual))
  const byPlayer = new Map<string, AnnualChampion>()

  closed.forEach(({ year }, i) => {
    const winner = tables[i]?.[0]
    if (!winner) return
    const entry = byPlayer.get(winner.playerId) ?? {
      playerId: winner.playerId,
      playerName: winner.player.name,
      titles: [],
    }
    entry.titles.push({ year, points: winner.totalPoints })
    byPlayer.set(winner.playerId, entry)
  })

  return Array.from(byPlayer.values())
}

/** Winners of every closed annual table, grouped by player. */
export function useAnnualChampions(): AnnualChampion[] {
  const { seasons } = useSeasons()
  const closed = getAnnualYears(seasons).filter((g) => g.closed)

  const { data } = useSWR(
    closed.length > 0 ? `annual-champions-${closed.map((g) => g.year).join('-')}` : null,
    () => fetchChampions(closed),
    { revalidateOnFocus: false }
  )

  return data ?? []
}
