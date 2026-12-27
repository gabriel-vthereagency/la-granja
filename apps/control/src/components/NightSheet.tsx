import { useState } from 'react'
import type { SeasonType, TournamentFormat } from '@lagranja/types'
import {
  getFormat,
  getNightDate,
  getSeasonLabel,
  getSeasonYear,
  getTotalDates,
  type TournamentNight,
} from '@lagranja/core'
import { buildNight } from '../lib/night'
import { Sheet } from './Sheet'

const PLAYOFFS: Record<SeasonType, TournamentFormat[]> = {
  apertura: ['subzero', 'fraca', 'final'],
  clausura: ['subzero', 'fraca', 'final'],
  summer: ['summer_final'],
}

const SEASON_TYPES: SeasonType[] = ['summer', 'apertura', 'clausura']

interface NightSheetProps {
  initial: TournamentNight | null
  onPick: (night: TournamentNight) => void
  onClose: () => void
}

/** Picks a tournament by hand, for when the fixture is wrong. */
export function NightSheet({ initial, onPick, onClose }: NightSheetProps) {
  const [seasonType, setSeasonType] = useState<SeasonType>(initial?.seasonType ?? 'summer')
  const totalDates = getTotalDates(seasonType, getSeasonYear(seasonType, getNightDate(new Date())))

  return (
    <Sheet title="¿Qué se juega?" onClose={onClose}>
      <div className="mb-5 grid grid-cols-3 gap-2" role="group" aria-label="Torneo">
        {SEASON_TYPES.map((type) => (
          <button
            key={type}
            onClick={() => setSeasonType(type)}
            aria-pressed={type === seasonType}
            className={`btn px-2 ${type === seasonType ? 'btn-hueso' : 'btn-linea'}`}
          >
            {getSeasonLabel(type)}
          </button>
        ))}
      </div>

      <h3 className="mb-2 font-semibold">Tocá la fecha</h3>
      <div className="mb-5 grid grid-cols-5 gap-2">
        {Array.from({ length: totalDates }, (_, i) => (
          <button
            key={i}
            onClick={() => onPick(buildNight(seasonType, i + 1))}
            className="btn btn-linea px-0 text-lg"
            aria-label={`Fecha ${i + 1}`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <h3 className="mb-2 font-semibold">O la definición</h3>
      <div className="grid gap-2">
        {PLAYOFFS[seasonType].map((format) => (
          <button
            key={format}
            onClick={() => onPick(buildNight(seasonType, null, format))}
            className="btn btn-linea"
          >
            {getFormat(format).name}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
