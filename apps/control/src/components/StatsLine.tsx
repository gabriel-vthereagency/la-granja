import { formatCurrency, type TournamentStats } from '@lagranja/core'

interface StatsLineProps {
  stats: TournamentStats
  allowsRebuy: boolean
}

export function StatsLine({ stats, allowsRebuy }: StatsLineProps) {
  const items: [string, string][] = [
    ['Jugadores', `${stats.playersActive} de ${stats.playersRegistered}`],
    ...(allowsRebuy
      ? ([
          ['Recompras', String(stats.totalRebuys)],
          ['Pozo', formatCurrency(stats.prizePool)],
        ] as [string, string][])
      : ([['Fichas', stats.totalChips.toLocaleString('es-AR')]] as [string, string][])),
    ['Promedio', stats.averageStack.toLocaleString('es-AR')],
  ]

  return (
    <dl className="flex justify-between gap-3 max-[22.5rem]:gap-2">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-apagado max-[22.5rem]:text-xs">{label}</dt>
          <dd className="text-lg leading-tight font-bold whitespace-nowrap tabular-nums max-[22.5rem]:text-base">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
