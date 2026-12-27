import type { LivePlayer } from '@lagranja/types'
import { HONGO } from '../lib/theme'

interface ActiveRowsProps {
  players: LivePlayer[]
  bounties: Map<string, number>
  allowsRebuy: boolean
  /** Players whose last tap is still being saved */
  busy: Set<string>
  onRebuy: (player: LivePlayer) => void
  onOut: (player: LivePlayer) => void
  onOpen: (player: LivePlayer) => void
}

/** Who is still in, with the two things that happen all night: rebuy and out. */
export function ActiveRows({
  players,
  bounties,
  allowsRebuy,
  busy,
  onRebuy,
  onOut,
  onOpen,
}: ActiveRowsProps) {
  return (
    <ul className="gap-x-8 xl:grid xl:grid-cols-2">
      {players.map((player) => {
        const isBusy = busy.has(player.id!)
        return (
          <li key={player.id} className="flex items-center gap-2.5 max-[22.5rem]:gap-2 border-b border-linea py-1.5">
            <NameButton player={player} onOpen={onOpen}>
              <span className="pila" aria-hidden="true">
                {player.hasRebuy && <span className="ficha ficha-abajo" />}
                <span className="ficha">{getInitial(player.name)}</span>
              </span>
              <PlayerName
                name={player.name}
                notes={player.hasRebuy ? 'Recompró' : null}
                bounties={bounties.get(player.playerId) ?? 0}
              />
            </NameButton>
            {allowsRebuy && !player.hasRebuy && (
              <button
                onClick={() => onRebuy(player)}
                disabled={isBusy}
                className="btn btn-hueso max-[22.5rem]:px-2"
                aria-label={`Recompra de ${player.name}`}
              >
                Recompra
              </button>
            )}
            <button
              onClick={() => onOut(player)}
              disabled={isBusy}
              className="btn btn-tinta min-w-16 max-[22.5rem]:min-w-12 max-[22.5rem]:px-2"
              aria-label={`${player.name} quedó afuera`}
            >
              OUT
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface EliminatedRowsProps {
  players: LivePlayer[]
  bounties: Map<string, number>
  /** Names by player id, or null when the night does not count bounties */
  hunters: Map<string, string> | null
  onOpen: (player: LivePlayer) => void
}

/** Who is out, latest first: that is the one that may need a correction. */
export function EliminatedRows({ players, bounties, hunters, onOpen }: EliminatedRowsProps) {
  return (
    <ul className="gap-x-8 xl:grid xl:grid-cols-2">
      {players.map((player) => {
        const hunter = player.eliminatedBy && hunters?.get(player.eliminatedBy)
        const notes = [
          hunters && (hunter ? `Lo eliminó ${hunter}` : 'Sin bounty'),
          player.hasRebuy && 'recompró',
        ].filter(Boolean)
        return (
          <li key={player.id} className="flex border-b border-linea py-1">
            <NameButton player={player} onOpen={onOpen}>
              <span className="w-9.5 text-center text-lg font-extrabold tabular-nums">
                {player.position}°
              </span>
              <PlayerName
                name={player.name}
                notes={notes.join(', ')}
                bounties={bounties.get(player.playerId) ?? 0}
              />
              <span className="ml-auto text-apagado underline underline-offset-4">Corregir</span>
            </NameButton>
          </li>
        )
      })}
    </ul>
  )
}

function NameButton({
  player,
  onOpen,
  children,
}: {
  player: LivePlayer
  onOpen: (player: LivePlayer) => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={() => onOpen(player)}
      className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left"
      aria-label={`Corregir a ${player.name}`}
    >
      {children}
    </button>
  )
}

function PlayerName({
  name,
  notes,
  bounties,
}: {
  name: string
  notes: string | null
  bounties: number
}) {
  return (
    <span className="min-w-0">
      <span className="flex items-center gap-x-1.5 max-[22.5rem]:flex-wrap">
        <span className="text-[1.1875rem] leading-tight font-bold wrap-anywhere">{name}</span>
        {bounties > 0 && (
          <span className="flex shrink-0 items-center font-bold" title="Bounties de la noche">
            <img src={HONGO} alt="Bounties:" className="h-5 w-5" />
            {bounties}
          </span>
        )}
      </span>
      {notes && <span className="block text-sm text-apagado">{notes}</span>}
    </span>
  )
}

function getInitial(name: string): string {
  return ([...name][0] ?? '').toUpperCase()
}
