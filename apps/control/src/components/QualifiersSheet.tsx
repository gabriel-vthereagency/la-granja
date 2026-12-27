import { useState } from 'react'
import type { LivePlayer } from '@lagranja/types'
import {
  getFormat,
  getNightTitle,
  getQualifiers,
  getStartingStacks,
  type TournamentNight,
} from '@lagranja/core'
import { useSeasonTable, type SeasonRow } from '../hooks/useSeasonTable'
import { Sheet } from './Sheet'

interface QualifiersSheetProps {
  night: TournamentNight
  registeredPlayers: LivePlayer[]
  onRegister: (players: { id: string; name: string }[]) => void
  onClose: () => void
}

const EMPTY_TABLE: SeasonRow[] = []

/** Loads a playoff straight from the season table, with everyone's starting stack. */
export function QualifiersSheet({
  night,
  registeredPlayers,
  onRegister,
  onClose,
}: QualifiersSheetProps) {
  const { table, error } = useSeasonTable(night)
  const { format } = night
  const { fixedChips, startingStack } = getFormat(format)
  const rows = table ?? EMPTY_TABLE
  const qualified = getQualifiers(format, rows)
  const registeredIds = new Set(registeredPlayers.map((p) => p.playerId))

  // The ninth seat: the SubZero winner in the Fraca, the Fraca winner in the Final
  const guestLabel =
    format === 'fraca' ? 'Ganador del SubZero' : format === 'final' ? 'Ganador del Fraca' : null
  const guestCandidates = guestLabel ? rows.slice(format === 'fraca' ? 16 : 8) : []

  // Null until someone touches it: meanwhile, whoever should be playing
  const [touched, setTouched] = useState<Set<string> | null>(null)
  const [pickedGuestId, setPickedGuestId] = useState<string | null>(null)

  const getDefaultSelection = () => {
    if (registeredIds.size > 0) return registeredIds
    // The SubZero is optional: whoever signs up plays
    return new Set(format === 'subzero' ? [] : qualified.map((q) => q.playerId))
  }
  const selected = touched ?? getDefaultSelection()
  const guestId =
    pickedGuestId ?? guestCandidates.find((c) => registeredIds.has(c.playerId))?.playerId ?? ''

  const playing = qualified.filter((q) => selected.has(q.playerId))
  const guest = guestCandidates.find((c) => c.playerId === guestId) ?? null
  const stacks = getStartingStacks(format, playing, guest?.playerId ?? null)
  const toLoad = [...playing, ...(guest ? [guest] : [])].filter(
    (p) => !registeredIds.has(p.playerId)
  )

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (!next.delete(id)) next.add(id)
    setTouched(next)
  }

  const showStack = (id: string) => (stacks.get(id) ?? 0).toLocaleString('es-AR')

  if (qualified.length === 0) {
    return (
      <Sheet title={getNightTitle(night).replace(' · ', ', ')} onClose={onClose}>
        <p className="pb-4 text-lg">
          {error ??
            (table
              ? 'Todavía no hay clasificados: nadie llega a las fechas jugadas que pide el reglamento.'
              : 'Leyendo la tabla...')}
        </p>
      </Sheet>
    )
  }

  return (
    <Sheet
      title={getNightTitle(night).replace(' · ', ', ')}
      onClose={onClose}
      footer={
        <button
          onClick={() => onRegister(toLoad.map((p) => ({ id: p.playerId, name: p.name })))}
          disabled={toLoad.length === 0}
          className="btn btn-hueso btn-grande w-full"
        >
          {toLoad.length === 0
            ? registeredIds.size > 0
              ? 'Ya están todos cargados'
              : 'Elegí quiénes juegan'
            : `Cargar ${toLoad.length === 1 ? '1 jugador' : `${toLoad.length} jugadores`}`}
        </button>
      }
    >
      <p className="mb-2 text-apagado">
        {fixedChips
          ? `Fichas según los puntos: ${fixedChips.toLocaleString('es-AR')} en total.`
          : `Marcá a los que se anotaron. Arrancan con ${startingStack} fichas.`}
      </p>
      <ul>
        {qualified.map((q) => (
          <li key={q.playerId} className="border-b border-linea">
            <label className="flex min-h-13 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={selected.has(q.playerId)}
                onChange={() => toggle(q.playerId)}
                className="h-6 w-6 accent-hueso"
              />
              <span className="w-8 text-apagado tabular-nums">{q.position}°</span>
              <span className="flex-1 text-lg font-bold">{q.name}</span>
              {selected.has(q.playerId) && (
                <span className="text-lg font-bold tabular-nums">{showStack(q.playerId)}</span>
              )}
            </label>
          </li>
        ))}
      </ul>
      {guestLabel && (
        <div className="mt-4">
          <label htmlFor="guest" className="mb-1.5 flex justify-between font-semibold">
            {guestLabel}
            {guest && <span className="tabular-nums">{showStack(guest.playerId)} fichas</span>}
          </label>
          <select
            id="guest"
            value={guestId}
            onChange={(e) => setPickedGuestId(e.target.value)}
            className="campo"
          >
            <option value="">Elegir...</option>
            {guestCandidates.map((c) => (
              <option key={c.playerId} value={c.playerId}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </Sheet>
  )
}
