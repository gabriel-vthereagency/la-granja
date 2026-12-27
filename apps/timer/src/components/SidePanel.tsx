import type { LivePlayer } from '@lagranja/types'
import { Hongo } from './Hongo'

type PanelType = 'eliminados' | 'recompras' | 'en-juego'

interface SidePanelProps {
  type: PanelType
  players: LivePlayer[]
  /** Names by playerId, to show who knocked each player out. Only with bounties */
  bountyNames?: Map<string, string>
}

const PANELS: Record<PanelType, { label: string; icon: string; empty: string }> = {
  eliminados: { label: 'ELIMINADOS', icon: '💀', empty: 'Sin eliminados' },
  recompras: { label: 'RECOMPRAS', icon: '🐒', empty: 'Sin recompras' },
  'en-juego': { label: 'EN JUEGO', icon: '🃏', empty: 'Sin jugadores' },
}

// How many rows fit. With bounties each eliminated player takes two lines
const MAX_VISIBLE = 9
const MAX_VISIBLE_WITH_BOUNTY = 6
const RECOMPRAS_SCROLL_THRESHOLD = 5

function getPanelPlayers(type: PanelType, players: LivePlayer[]): LivePlayer[] {
  switch (type) {
    case 'eliminados':
      // Latest elimination first
      return players
        .filter((p) => p.status === 'eliminated' && p.position !== null)
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    case 'recompras':
      return players.filter((p) => p.hasRebuy)
    case 'en-juego':
      return players
        .filter((p) => p.status === 'active')
        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }
}

export function SidePanel({ type, players, bountyNames }: SidePanelProps) {
  const { label, icon, empty } = PANELS[type]
  const allPlayers = getPanelPlayers(type, players)

  // Eliminados shows the most recent ones; the other panels scroll when they overflow
  const maxEliminados = bountyNames ? MAX_VISIBLE_WITH_BOUNTY : MAX_VISIBLE
  const displayPlayers = type === 'eliminados' ? allPlayers.slice(0, maxEliminados) : allPlayers
  const scrollThreshold = type === 'recompras' ? RECOMPRAS_SCROLL_THRESHOLD : MAX_VISIBLE
  const needsScroll = type !== 'eliminados' && displayPlayers.length > scrollThreshold

  const renderPlayerItem = (player: LivePlayer, index: number, keyPrefix = '') => {
    const bountyWinner = player.eliminatedBy ? bountyNames?.get(player.eliminatedBy) : null
    return (
      <div key={`${keyPrefix}${player.playerId || index}`} className="side-panel-item">
        <span className="player-icon">{icon}</span>
        <div className="player-info">
          <span className="player-name">{player.name}</span>
          {bountyWinner && (
            <span className="player-bounty">
              <Hongo className="player-bounty-hongo" />
              {bountyWinner}
            </span>
          )}
        </div>
        {type === 'eliminados' && <span className="player-position">(#{player.position})</span>}
      </div>
    )
  }

  return (
    <div className={`side-panel ${type}`}>
      <div className="side-panel-header">
        <span className="side-panel-label">{label}</span>
        {allPlayers.length > 0 && (
          <span className={`side-panel-count ${type}`}>{allPlayers.length}</span>
        )}
      </div>
      <div className={`side-panel-list ${needsScroll ? 'scroll-active' : ''}`}>
        {displayPlayers.length === 0 ? (
          <div className="side-panel-empty">{empty}</div>
        ) : (
          <div className="side-panel-scroll">
            {displayPlayers.map((player, index) => renderPlayerItem(player, index))}
            {/* Duplicate list for infinite scroll effect */}
            {needsScroll &&
              displayPlayers.map((player, index) => renderPlayerItem(player, index, 'dup-'))}
          </div>
        )}
      </div>
    </div>
  )
}
