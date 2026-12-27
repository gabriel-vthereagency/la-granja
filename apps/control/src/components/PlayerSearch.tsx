import { useState, type ReactNode } from 'react'
import type { Player } from '@lagranja/types'

interface PlayerSearchProps {
  players: Player[]
  placeholder: string
  /** Shown before typing. Without it the list only appears with a search */
  showAll?: boolean
  renderPlayer: (player: Player) => ReactNode
  /** What to offer when the search is not the exact name of anyone */
  renderNew?: (name: string) => ReactNode
}

/** Finds a player by typing a piece of the name, accents or not. */
export function PlayerSearch({
  players,
  placeholder,
  showAll = false,
  renderPlayer,
  renderNew,
}: PlayerSearchProps) {
  const [query, setQuery] = useState('')
  const term = simplify(query)
  const found = term
    ? players.filter((p) => simplify(p.name).includes(term))
    : showAll
      ? players
      : []
  const isExact = players.some((p) => simplify(p.name) === term)

  return (
    <div>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        className="campo"
      />
      <ul className="mt-1">
        {found.map((player) => (
          <li key={player.id} className="border-b border-linea">
            {renderPlayer(player)}
          </li>
        ))}
      </ul>
      {term && !isExact && renderNew?.(query.trim())}
    </div>
  )
}

function simplify(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}
