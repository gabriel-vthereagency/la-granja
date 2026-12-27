import { useState, useEffect, useRef, useCallback } from 'react'
import { useLiveTournament } from './hooks/useLiveTournament'
import { useSoundEffects } from './hooks/useSoundEffects'
import { useTonight } from './hooks/useTonight'
import {
  calculateTournamentStats,
  calculatePrizePool,
  countBounties,
  getFormat,
  getLiveTitle,
  getNightResults,
  getWinner,
} from '@lagranja/core'
import type { GamePhase, LivePlayer, TournamentFormat } from '@lagranja/types'
import { Header } from './components/Header'
import { SidePanel } from './components/SidePanel'
import { CenterPanel } from './components/CenterPanel'
import { StatsRow } from './components/StatsRow'
import { PrizesRow } from './components/PrizesRow'
import { PlayoffPrizesRow } from './components/PlayoffPrizesRow'
import { BountiesRow } from './components/BountiesRow'
import { ChampionModal } from './components/ChampionModal'

const ROTATION_INTERVAL = 8000 // 8 seconds on each view of the bottom row
const ELIM_MODAL_DURATION = 6000 // 6 seconds
const STAGE_W = 1920
const STAGE_H = 1080

// La noche regular conserva los colores de siempre
const THEME_CLASS: Record<TournamentFormat, string> = {
  regular: '',
  summer: 'theme-summer',
  summer_final: 'theme-summer',
  subzero: 'theme-subzero',
  fraca: 'theme-fraca',
  final: 'theme-final',
}

function useStageScale() {
  const [stageStyle, setStageStyle] = useState<React.CSSProperties>({})
  const stageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const override = params.get('scale')

    const calc = () => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const s = override ? parseFloat(override) : Math.min(vw / STAGE_W, vh / STAGE_H) * 0.98

      // Scaled dimensions
      const scaledW = STAGE_W * s
      const scaledH = STAGE_H * s

      // Center in viewport
      const left = (vw - scaledW) / 2
      const top = (vh - scaledH) / 2

      setStageStyle({
        position: 'absolute',
        left: `${left}px`,
        top: `${top}px`,
        transform: `scale(${s})`,
        transformOrigin: 'top left',
      })
    }

    calc()
    window.addEventListener('resize', calc)
    return () => window.removeEventListener('resize', calc)
  }, [])

  return { stageStyle, stageRef }
}

export default function App() {
  const tonight = useTonight()
  const { state, format, loading, error } = useLiveTournament(tonight)
  const [rotation, setRotation] = useState(0)
  const { stageStyle, stageRef } = useStageScale()
  const { playElimination, playRebuy, playLevelUp } = useSoundEffects()
  const [elimModalId, setElimModalId] = useState<string | null>(null)
  const elimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Track previous values to detect changes
  const prevEliminatedRef = useRef<number>(-1)
  const prevRebuysRef = useRef<number>(-1)
  const prevLevelRef = useRef<number>(-1)
  const prevEliminatedNamesRef = useRef<Set<string>>(new Set())

  const triggerFlash = useCallback((panelClass: string) => {
    const el = document.querySelector(`.side-panel.${panelClass}`)
    if (!el) return
    el.classList.remove('flash-effect')
    // Force reflow to restart animation
    void (el as HTMLElement).offsetWidth
    el.classList.add('flash-effect')
  }, [])

  const showElimModal = useCallback((player: LivePlayer) => {
    if (elimTimerRef.current) clearTimeout(elimTimerRef.current)
    setElimModalId(player.playerId)
    elimTimerRef.current = setTimeout(() => setElimModalId(null), ELIM_MODAL_DURATION)
  }, [])

  // Detect eliminations, rebuys, and level changes
  const eliminatedPlayers = state.players.filter((p) => p.status === 'eliminated')
  const eliminatedCount = eliminatedPlayers.length
  const rebuyCount = state.totalRebuys

  useEffect(() => {
    // Hasta que carga no hay con qué comparar: si no, al recargar la página
    // se anunciaría de nuevo a un eliminado viejo
    if (loading) return

    const currentNames = new Set(eliminatedPlayers.map((p) => p.name))

    // Skip first render (initial load)
    if (prevEliminatedRef.current === -1) {
      prevEliminatedRef.current = eliminatedCount
      prevRebuysRef.current = rebuyCount
      prevLevelRef.current = state.currentLevel
      prevEliminatedNamesRef.current = currentNames
      return
    }

    if (eliminatedCount > prevEliminatedRef.current) {
      playElimination()
      triggerFlash('eliminados')
      // Find the newly eliminated player (name not in previous set)
      const newlyEliminated = eliminatedPlayers.find((p) => !prevEliminatedNamesRef.current.has(p.name))
      if (newlyEliminated) {
        showElimModal(newlyEliminated)
      }
    }
    prevEliminatedRef.current = eliminatedCount
    prevEliminatedNamesRef.current = currentNames

    if (rebuyCount > prevRebuysRef.current) {
      playRebuy()
      triggerFlash('recompras')
    }
    prevRebuysRef.current = rebuyCount

    if (state.currentLevel !== prevLevelRef.current) {
      playLevelUp()
    }
    prevLevelRef.current = state.currentLevel
  }, [loading, eliminatedCount, rebuyCount, state.currentLevel, eliminatedPlayers, playElimination, playRebuy, playLevelUp, triggerFlash, showElimModal])

  // Rotate the bottom row: stats, prizes and, in the Summer, bounties
  useEffect(() => {
    const interval = setInterval(() => {
      setRotation((prev) => prev + 1)
    }, ROTATION_INTERVAL)

    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <div className="timer-app">
        <div className="loading-message">Cargando...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="timer-app">
        <div className="error-message">Error: {error}</div>
      </div>
    )
  }

  const rules = getFormat(format)
  const stats = calculateTournamentStats(state, format)
  const prizeBreakdown = calculatePrizePool(
    stats.playersRegistered,
    stats.totalRebuys,
    state.buyInAmount
  )

  const activePlayers = state.players.filter((player) => player.status === 'active').length
  const winner = getWinner(state.players)

  // Solo en heads-up (2 jugadores) mostramos las fotos en círculo
  const activePlayersList = state.players.filter((p) => p.status === 'active')
  const spotlightNames: string[] =
    activePlayers === 2 ? activePlayersList.map((p) => p.name) : []

  const getDisplayPhase = (activeCount: number): GamePhase => {
    if (winner) return 'champion'
    if (activeCount === 2) return 'heads_up'
    if (activeCount > 2 && activeCount <= 9) return 'final_table'
    return 'normal'
  }

  const displayPhase = getDisplayPhase(activePlayers)

  // Con el torneo sin cargar todavía, se anuncia lo que marca el fixture
  const title = getLiveTitle(state, tonight) ?? 'La Granja Poker'
  const isSummer = format === 'summer' || format === 'summer_final'

  const names = new Map(state.players.map((p) => [p.playerId, p.name]))
  const bounties = countBounties(state.players)
  // Se lee del estado: el bounty puede llegar después de la eliminación, o corregirse
  const elimModal = eliminatedPlayers.find((p) => p.playerId === elimModalId)
  const hunterName = elimModal?.eliminatedBy ? names.get(elimModal.eliminatedBy) : null

  const bottomViews = [
    <StatsRow key="stats" stats={stats} rules={rules} />,
    rules.recordsResults ? (
      <PrizesRow key="prizes" prizeBreakdown={prizeBreakdown} />
    ) : (
      <PlayoffPrizesRow key="prizes" rules={rules} />
    ),
    ...(rules.countsBounties && bounties.size > 0
      ? [<BountiesRow key="bounties" bounties={bounties} names={names} />]
      : []),
  ]

  return (
    <div className="timer-app">
      <div
        className={`timer-stage ${THEME_CLASS[format]}`}
        ref={stageRef}
        style={stageStyle}
      >
        {/* Header */}
        <Header
          title={title}
          isSummer={isSummer}
          isPaused={state.isPaused}
          gamePhase={state.gamePhase}
        />

        {/* Main 3-column layout */}
        <div className="main-layout">
          {/* Left: Eliminados */}
          <SidePanel
            type="eliminados"
            players={state.players}
            bountyNames={rules.countsBounties ? names : undefined}
          />

          {/* Center: Level + Clock */}
          <CenterPanel
            blinds={rules.blinds}
            isSummer={isSummer}
            currentLevel={state.currentLevel}
            timeRemaining={state.timeRemaining}
            isPaused={state.isPaused}
            spotlightPlayerNames={spotlightNames}
            gamePhase={displayPhase}
          />

          {/* Right: Recompras, o quiénes quedan si no hay recompra */}
          <SidePanel
            type={rules.allowsRebuy ? 'recompras' : 'en-juego'}
            players={state.players}
          />
        </div>

        {/* Stats/Prizes/Bounties Row - Rotating */}
        <div className="bottom-container">
          {bottomViews.map((view, i) => (
            <div
              key={view.key}
              className={`bottom-content ${i === rotation % bottomViews.length ? 'visible' : 'hidden'}`}
            >
              {view}
            </div>
          ))}
        </div>

        {/* Elimination popup */}
        {elimModal && (
          <div className="elim-modal-backdrop">
            <div className="elim-modal">
              {/* El duelo solo si se sabe quién disparó; si no, el K.O. de siempre */}
              {hunterName ? (
                <img src={`${import.meta.env.BASE_URL}duelo.jpg`} alt="" className="elim-modal-img duelo" />
              ) : (
                <img src={`${import.meta.env.BASE_URL}eliminado.jpg`} alt="Eliminado" className="elim-modal-img" />
              )}
              <div className="elim-modal-name">{elimModal.name}</div>
              {hunterName && (
                <div className="elim-modal-hunter">
                  Lo eliminó <strong>{hunterName}</strong>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Champion Modal - inside stage so it scales with it */}
        {winner && (
          <ChampionModal
            title={format === 'regular' ? null : title}
            results={getNightResults(state.players, state.buyInAmount, format)}
            winnerGoesTo={rules.winnerGoesTo}
          />
        )}
      </div>

    </div>
  )
}
