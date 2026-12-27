import { Sheet } from './Sheet'

export interface MenuItem {
  label: string
  onSelect: () => void
}

interface MenuSheetProps {
  items: MenuItem[]
  onReset: () => void
  onClose: () => void
}

/** What is not needed every hand. */
export function MenuSheet({ items, onReset, onClose }: MenuSheetProps) {
  return (
    <Sheet title="Más opciones" onClose={onClose}>
      <div className="grid gap-3 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ label, onSelect }) => (
          <button key={label} onClick={onSelect} className="btn btn-linea btn-grande">
            {label}
          </button>
        ))}
        <a
          href="/reloj/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-linea btn-grande"
        >
          Abrir el timer
        </a>
        <button onClick={onReset} className="btn btn-rojo btn-grande mt-4">
          Borrar todo y empezar de cero
        </button>
      </div>
    </Sheet>
  )
}

interface ResetSheetProps {
  playerCount: number
  /** The night ended and nobody saved it from here */
  hasUnsavedResults: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ResetSheet({ playerCount, hasUnsavedResults, onConfirm, onClose }: ResetSheetProps) {
  return (
    <Sheet title="¿Borrar todo?" onClose={onClose}>
      <p className="mb-5 text-lg">
        {hasUnsavedResults
          ? 'Todavía no guardaste los resultados de esta noche desde acá. Si borrás ahora, se pierden.'
          : `Se borran ${playerCount === 1 ? 'el jugador' : `los ${playerCount} jugadores`} de esta noche y el reloj vuelve al nivel 1. Lo que ya está guardado en la tabla no cambia.`}
      </p>
      <div className="grid grid-cols-[1fr_1.6fr] gap-3 pb-[env(safe-area-inset-bottom)]">
        <button onClick={onClose} className="btn btn-linea btn-grande">
          Cancelar
        </button>
        <button onClick={onConfirm} className="btn btn-rojo btn-grande">
          Sí, borrar todo
        </button>
      </div>
    </Sheet>
  )
}
