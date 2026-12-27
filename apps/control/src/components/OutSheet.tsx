import type { LivePlayer } from '@lagranja/types'
import { Sheet } from './Sheet'

interface OutSheetProps {
  player: LivePlayer
  /** Place the player finishes in */
  place: number
  allowsRebuy: boolean
  onConfirm: () => void
  onClose: () => void
}

/** The whole room sees who is out on the timer, so it is asked once. */
export function OutSheet({ player, place, allowsRebuy, onConfirm, onClose }: OutSheetProps) {
  return (
    <Sheet title={`¿${player.name} quedó afuera?`} onClose={onClose}>
      <p className="mb-5 text-lg">
        Termina en el puesto {place}.
        {allowsRebuy && !player.hasRebuy && ' Todavía no usó la recompra.'}
      </p>
      <div className="grid grid-cols-[1fr_1.6fr] gap-3 pb-[env(safe-area-inset-bottom)]">
        <button onClick={onClose} className="btn btn-linea btn-grande">
          Cancelar
        </button>
        <button onClick={onConfirm} className="btn btn-hueso btn-grande">
          Sí, quedó afuera
        </button>
      </div>
    </Sheet>
  )
}

interface BountySheetProps {
  victim: LivePlayer
  /** Who may have taken the bounty */
  candidates: LivePlayer[]
  allowsRebuy: boolean
  onPick: (playerId: string | null) => void
  onClose: () => void
}

/** Asks who knocked a player out. Picking someone confirms the elimination. */
export function BountySheet({
  victim,
  candidates,
  allowsRebuy,
  onPick,
  onClose,
}: BountySheetProps) {
  const isCorrection = victim.status === 'eliminated'
  return (
    <Sheet
      title={`¿Quién eliminó a ${victim.name}?`}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-3">
          <button onClick={onClose} className="btn btn-linea">
            Cancelar
          </button>
          <button onClick={() => onPick(null)} className="btn btn-linea">
            Sin bounty
          </button>
        </div>
      }
    >
      {!isCorrection && allowsRebuy && !victim.hasRebuy && (
        <p className="mb-3">Todavía no usó la recompra.</p>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        {candidates.map((p) => {
          const isCurrent = victim.eliminatedBy === p.playerId
          return (
            <button
              key={p.playerId}
              onClick={() => onPick(p.playerId)}
              aria-pressed={isCorrection ? isCurrent : undefined}
              className={`btn btn-grande wrap-anywhere ${isCurrent ? 'btn-linea' : 'btn-hueso'}`}
            >
              {p.name}
              {isCurrent && ' (ahora)'}
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
