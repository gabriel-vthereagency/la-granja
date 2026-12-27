import type { LivePlayer } from '@lagranja/types'
import { Sheet } from './Sheet'

interface PlayerSheetProps {
  player: LivePlayer
  countsBounties: boolean
  onRemove: () => void
  onRevertRebuy: () => void
  onRevertOut: () => void
  onEditBounty: () => void
  onClose: () => void
}

/** Corrections for one player: rare, so they live one tap away from the list. */
export function PlayerSheet({
  player,
  countsBounties,
  onRemove,
  onRevertRebuy,
  onRevertOut,
  onEditBounty,
  onClose,
}: PlayerSheetProps) {
  const isOut = player.status === 'eliminated'
  return (
    <Sheet title={player.name} onClose={onClose}>
      <div className="grid gap-3 pb-[env(safe-area-inset-bottom)]">
        {isOut && (
          <button onClick={onRevertOut} className="btn btn-hueso btn-grande">
            Vuelve a la mesa
          </button>
        )}
        {isOut && countsBounties && (
          <button onClick={onEditBounty} className="btn btn-linea btn-grande">
            Cambiar quién lo eliminó
          </button>
        )}
        {player.hasRebuy && (
          <button onClick={onRevertRebuy} className="btn btn-linea btn-grande">
            Quitar la recompra
          </button>
        )}
        {!isOut && (
          <button onClick={onRemove} className="btn btn-linea btn-grande">
            No vino, sacarlo de la lista
          </button>
        )}
      </div>
    </Sheet>
  )
}
