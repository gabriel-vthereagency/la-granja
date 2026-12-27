import { useCallback, useEffect, useRef, useState } from 'react'
import {
  calculateTournamentStats,
  countBounties,
  getFormat,
  getLevelNumber,
  getLiveTitle,
  type TournamentNight,
} from '@lagranja/core'
import type { LivePlayer } from '@lagranja/types'
import { getClockSeconds, useTournamentControl } from './hooks/useTournamentControl'
import { useOnline } from './hooks/useOnline'
import { useTonight } from './hooks/useTonight'
import { ClockRail } from './components/ClockRail'
import { LevelSheet } from './components/LevelSheet'
import { MenuSheet, ResetSheet, type MenuItem } from './components/MenuSheet'
import { NightSheet } from './components/NightSheet'
import { BountySheet, OutSheet } from './components/OutSheet'
import { PlayerRegistration } from './components/PlayerRegistration'
import { ActiveRows, EliminatedRows } from './components/PlayerRows'
import { PlayerSheet } from './components/PlayerSheet'
import { QualifiersSheet } from './components/QualifiersSheet'
import { ResultsSheet } from './components/ResultsSheet'
import { ErrorContext } from './components/Sheet'
import { StartPanel } from './components/StartPanel'
import { StatsLine } from './components/StatsLine'
import { getLoadedNight, toTournamentInfo, type TournamentInfo } from './lib/night'
import { FELT, HONGO } from './lib/theme'

const UNDO_MS = 10 * 1000

/** One panel at a time over the table */
type OpenSheet =
  | { type: 'add' | 'qualifiers' | 'levels' | 'menu' | 'reset' | 'night' | 'results' }
  | { type: 'out' | 'player'; id: string }

interface Undo {
  label: string
  run: () => Promise<unknown>
}

export default function App() {
  const tonight = useTonight()
  const isOnline = useOnline()
  // Lo que se eligió a mano en lugar de lo que dice el fixture
  const [manualNight, setManualNight] = useState<TournamentNight | null>(null)
  const night = manualNight ?? tonight

  const control = useTournamentControl(night)
  const { state, format, loading, error, clearError, clock } = control
  const { players } = state

  const rules = getFormat(format)
  const { blinds, allowsRebuy, countsBounties, recordsResults } = rules
  const isLoaded = state.format !== null || state.tournamentName !== null
  const title = getLiveTitle(state, isLoaded ? null : night)
  // De qué torneo salen los clasificados y los stacks de una instancia final
  const playoffNight = recordsResults ? null : isLoaded ? getLoadedNight(state) : night
  const champion = state.gamePhase === 'champion' ? state.championName : null

  const [sheet, setSheet] = useState<OpenSheet | null>(null)
  const closeSheet = useCallback(() => setSheet(null), [])
  const [isSaved, setIsSaved] = useState(false)
  const { undo, offerUndo, dismissUndo } = useUndo()
  const { busy, withBusy } = useBusy()

  // Al terminar la noche los resultados se abren solos
  useEffect(() => {
    setIsSaved(false)
    setSheet((open) => {
      if (champion) return { type: 'results' }
      return open?.type === 'results' ? null : open
    })
  }, [champion])

  useEffect(() => {
    document.documentElement.style.setProperty('--pano', FELT[format])
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', FELT[format])
  }, [format])

  if (loading) return <Message text="Buscando el torneo..." />
  if (!state.id) {
    return (
      <Message text="No se pudo leer el torneo. Revisá la conexión.">
        <button onClick={() => void control.refresh()} className="btn btn-hueso btn-grande">
          Probar de nuevo
        </button>
      </Message>
    )
  }

  const active = players
    .filter((p) => p.status === 'active')
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  // El último en salir primero: es el que puede hacer falta corregir
  const eliminated = players
    .filter((p) => p.status === 'eliminated')
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  const bounties = countsBounties ? countBounties(players) : new Map<string, number>()
  const names = new Map(players.map((p) => [p.playerId, p.name]))
  const sheetPlayer = sheet && 'id' in sheet ? players.find((p) => p.id === sheet.id) : undefined

  // --- Acciones ---

  // Registrar varios jugadores: los de la lista de WhatsApp o los clasificados
  const handleRegister = (
    added: Array<{ id: string; name: string }>,
    tournamentInfo: TournamentInfo | null
  ) => {
    // Si ya hay un torneo cargado, los que se suman después no lo cambian
    if (tournamentInfo) {
      void control.setTournamentInfo(tournamentInfo).then(() => setManualNight(null))
    }
    for (const player of added) {
      void control.addPlayer({
        playerId: player.id,
        name: player.name,
        status: 'active',
        position: null,
        hasRebuy: false,
      })
    }
    closeSheet()
  }

  const handleOut = async (player: LivePlayer, eliminatedBy: string | null) => {
    closeSheet()
    const id = player.id!
    const place = active.length
    if (!(await withBusy(id, () => control.eliminatePlayer(id, eliminatedBy)))) return
    offerUndo({
      label: `${player.name} salió ${place}°`,
      run: () => control.revertElimination(id),
    })
  }

  const handleRebuy = async (player: LivePlayer) => {
    const id = player.id!
    if (!(await withBusy(id, () => control.addRebuy(id)))) return
    offerUndo({ label: `${player.name} recompró`, run: () => control.revertRebuy(id) })
  }

  const handleRemove = async (player: LivePlayer) => {
    closeSheet()
    const id = player.id!
    if (!(await withBusy(id, () => control.removePlayer(id)))) return
    offerUndo({
      label: `Sacaste a ${player.name}`,
      run: async () => {
        const newId = await control.addPlayer({ ...player, hasRebuy: false })
        if (newId && player.hasRebuy) await control.addRebuy(newId)
      },
    })
  }

  const handlePickBounty = (player: LivePlayer, eliminatedBy: string | null) => {
    if (player.status === 'active') {
      void handleOut(player, eliminatedBy)
      return
    }
    closeSheet()
    void control.setEliminatedBy(player.id!, eliminatedBy)
  }

  const handleGoToLevel = async (index: number) => {
    const previous = {
      currentLevel: state.currentLevel,
      timeRemaining: getClockSeconds(clock, state.isPaused),
      isPaused: state.isPaused,
    }
    closeSheet()
    if (index === state.currentLevel) return
    if (!(await control.goToLevel(index))) return
    const isBreak = blinds[index]?.type === 'break'
    offerUndo({
      label: isBreak ? 'Arrancó el break' : `Arrancó el nivel ${getLevelNumber(index, blinds)}`,
      run: () => control.restoreLevel(previous),
    })
  }

  const handlePickNight = (picked: TournamentNight | null) => {
    closeSheet()
    // Con jugadores ya sentados, lo elegido se guarda ahí mismo
    if (picked && players.length > 0) {
      void control.setTournamentInfo(toTournamentInfo(picked))
    } else {
      setManualNight(picked)
    }
  }

  const handleReset = () => {
    closeSheet()
    dismissUndo()
    setManualNight(null)
    void control.resetTournament()
  }

  const menuItems: MenuItem[] = [
    ...(champion ? [{ label: 'Ver los resultados', onSelect: () => setSheet({ type: 'results' }) }] : []),
    ...(playoffNight
      ? [{ label: 'Clasificados y fichas', onSelect: () => setSheet({ type: 'qualifiers' }) }]
      : []),
    { label: 'Agregar jugadores', onSelect: () => setSheet({ type: 'add' }) },
  ]

  const [titleMain, titleDetail] = (title ?? 'Falta decir qué se juega').split(' · ')

  return (
    <ErrorContext.Provider value={error}>
      {!isOnline && (
        <p role="alert" className="sticky top-0 z-20 bg-hueso px-4 py-2.5 font-semibold text-tinta">
          Sin conexión. Lo que toques ahora no se guarda.
        </p>
      )}

      {players.length === 0 ? (
        <main className="mx-auto flex min-h-dvh max-w-lg flex-col pb-[env(safe-area-inset-bottom)]">
          <StartPanel
            night={isLoaded ? (getLoadedNight(state) ?? night) : night}
            isManual={manualNight !== null}
            onPick={handlePickNight}
            onPickOther={() => setSheet({ type: 'night' })}
            onAddPlayers={() => setSheet({ type: 'add' })}
            onOpenQualifiers={playoffNight ? () => setSheet({ type: 'qualifiers' }) : null}
          />
        </main>
      ) : (
        <main className="mx-auto max-w-lg pb-32 lg:grid lg:max-w-6xl lg:grid-cols-[24rem_1fr] lg:items-start lg:gap-8 lg:p-6">
          {/* En el celular, contents deja que el reloj quede fijo en toda la página */}
          <div className="contents lg:sticky lg:top-6 lg:block">
            <header className="flex items-center gap-3 py-2 pr-1 pl-4 lg:pl-0">
              {countsBounties && <img src={HONGO} alt="" className="h-10 w-10" />}
              <h1 className="min-w-0 flex-1 leading-tight">
                <span className="block text-lg font-extrabold">{titleMain}</span>
                {titleDetail && (
                  <span className="block text-apagado">{titleDetail.replace('/', ' de ')}</span>
                )}
              </h1>
              <button
                onClick={() => setSheet({ type: 'menu' })}
                className="btn w-12 px-0"
                aria-label="Más opciones"
              >
                <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true" fill="currentColor">
                  <circle cx="5" cy="12" r="2.2" />
                  <circle cx="12" cy="12" r="2.2" />
                  <circle cx="19" cy="12" r="2.2" />
                </svg>
              </button>
            </header>

            <div className="sticky top-0 z-10 overflow-hidden shadow-lg shadow-black/25 lg:static lg:rounded-2xl">
              {champion ? (
                <ChampionRail
                  name={champion}
                  isSaved={isSaved || !recordsResults}
                  onOpen={() => setSheet({ type: 'results' })}
                />
              ) : (
                <ClockRail
                  blinds={blinds}
                  currentLevel={state.currentLevel}
                  isPaused={state.isPaused}
                  clock={clock}
                  onPlay={() => void control.play()}
                  onPause={() => void control.pause()}
                  onOpenLevels={() => setSheet({ type: 'levels' })}
                />
              )}
            </div>

            <div className="border-b border-linea px-4 py-3 lg:border-0 lg:px-0 lg:py-5">
              <StatsLine stats={calculateTournamentStats(state, format)} allowsRebuy={allowsRebuy} />
            </div>
          </div>

          <div className="px-4 lg:px-0">
            {!title && (
              <button
                onClick={() => setSheet({ type: 'night' })}
                className="btn btn-hueso btn-grande mt-4 w-full"
              >
                Elegir qué se juega
              </button>
            )}

            <section aria-labelledby="activos">
              <div className="flex items-end gap-3 pt-3 pb-1">
                <div className="flex-1">
                  <h2 id="activos" className="text-xl font-extrabold">
                    En juego
                  </h2>
                  <p className="text-sm text-apagado">Tocá un nombre para corregirlo</p>
                </div>
                <button onClick={() => setSheet({ type: 'add' })} className="btn btn-linea">
                  Agregar
                </button>
              </div>
              <ActiveRows
                players={active}
                bounties={bounties}
                allowsRebuy={allowsRebuy}
                busy={busy}
                onRebuy={(p) => void handleRebuy(p)}
                onOut={(p) => setSheet({ type: 'out', id: p.id! })}
                onOpen={(p) => setSheet({ type: 'player', id: p.id! })}
              />
            </section>

            {eliminated.length > 0 && (
              <section aria-labelledby="afuera" className="mt-6">
                <h2 id="afuera" className="pb-1 text-xl font-extrabold">
                  Afuera
                </h2>
                <EliminatedRows
                  players={eliminated}
                  bounties={bounties}
                  hunters={countsBounties ? names : null}
                  onOpen={(p) => setSheet({ type: 'player', id: p.id! })}
                />
              </section>
            )}
          </div>
        </main>
      )}

      {/* Avisos, siempre al alcance del pulgar */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto grid max-w-lg gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && (
          <div
            role="alert"
            className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[#c22f1c] py-1 pr-1 pl-4 text-white shadow-lg shadow-black/40"
          >
            <p className="flex-1 py-2 font-semibold">{error}</p>
            <button onClick={clearError} className="btn underline underline-offset-4">
              Listo
            </button>
          </div>
        )}
        <div role="status">
          {undo && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-tinta p-2 pl-4 shadow-lg shadow-black/40">
              <p className="flex-1 font-semibold">{undo.label}</p>
              <button
                onClick={() => {
                  dismissUndo()
                  void undo.run()
                }}
                className="btn btn-hueso min-h-12"
              >
                Deshacer
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Paneles */}
      {sheet?.type === 'add' && (
        <PlayerRegistration
          registeredPlayers={players}
          night={night}
          isLoaded={isLoaded}
          onRegister={handleRegister}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'qualifiers' && playoffNight && (
        <QualifiersSheet
          night={playoffNight}
          registeredPlayers={players}
          onRegister={(added) =>
            handleRegister(added, isLoaded ? null : toTournamentInfo(playoffNight))
          }
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'levels' && (
        <LevelSheet
          blinds={blinds}
          currentLevel={state.currentLevel}
          onPick={(index) => void handleGoToLevel(index)}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'menu' && (
        <MenuSheet
          items={menuItems}
          onReset={() => setSheet({ type: 'reset' })}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'reset' && (
        <ResetSheet
          playerCount={players.length}
          hasUnsavedResults={champion !== null && recordsResults && !isSaved}
          onConfirm={handleReset}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'night' && (
        <NightSheet initial={night} onPick={handlePickNight} onClose={closeSheet} />
      )}
      {sheet?.type === 'out' && sheetPlayer && countsBounties && (
        <BountySheet
          victim={sheetPlayer}
          candidates={getBountyCandidates(players, sheetPlayer)}
          allowsRebuy={allowsRebuy}
          onPick={(eliminatedBy) => handlePickBounty(sheetPlayer, eliminatedBy)}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'out' && sheetPlayer && !countsBounties && (
        <OutSheet
          player={sheetPlayer}
          place={active.length}
          allowsRebuy={allowsRebuy}
          onConfirm={() => void handleOut(sheetPlayer, null)}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'player' && sheetPlayer && (
        <PlayerSheet
          player={sheetPlayer}
          countsBounties={countsBounties}
          onRemove={() => void handleRemove(sheetPlayer)}
          onRevertRebuy={() => {
            closeSheet()
            void control.revertRebuy(sheetPlayer.id!)
          }}
          onRevertOut={() => {
            closeSheet()
            void control.revertElimination(sheetPlayer.id!)
          }}
          onEditBounty={() => setSheet({ type: 'out', id: sheetPlayer.id! })}
          onClose={closeSheet}
        />
      )}
      {sheet?.type === 'results' && champion && (
        <ResultsSheet
          title={title}
          format={format}
          winner={champion}
          players={players}
          buyInAmount={state.buyInAmount}
          eventId={state.eventId}
          isSaved={isSaved}
          onSave={async () => {
            const saved = await control.saveResults()
            setIsSaved(saved)
            return saved
          }}
          onSetTournamentInfo={control.setTournamentInfo}
          onClose={closeSheet}
        />
      )}
    </ErrorContext.Provider>
  )
}

/** Takes the place of the clock once there is a winner. */
function ChampionRail({
  name,
  isSaved,
  onOpen,
}: {
  name: string
  isSaved: boolean
  onOpen: () => void
}) {
  return (
    <section aria-label="Ganador" className="flex items-center gap-3 bg-baranda px-4 py-3">
      <p className="flex-1 text-2xl leading-tight font-extrabold wrap-anywhere">Ganó {name}</p>
      <button onClick={onOpen} className={`btn min-h-14 ${isSaved ? 'btn-linea' : 'btn-hueso'}`}>
        {isSaved ? 'Ver resultados' : 'Guardar resultados'}
      </button>
    </section>
  )
}

function Message({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-6 px-5">
      <p className="text-2xl font-extrabold">{text}</p>
      {children}
    </main>
  )
}

/** The last action can be taken back for a few seconds. */
function useUndo() {
  const [undo, setUndo] = useState<Undo | null>(null)
  const timeoutRef = useRef<number | undefined>(undefined)

  const dismissUndo = useCallback(() => {
    clearTimeout(timeoutRef.current)
    setUndo(null)
  }, [])

  const offerUndo = useCallback((next: Undo) => {
    clearTimeout(timeoutRef.current)
    setUndo(next)
    timeoutRef.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }, [])

  useEffect(() => () => clearTimeout(timeoutRef.current), [])

  return { undo, offerUndo, dismissUndo }
}

/** Marks a player while their last tap is being saved, so a second tap does nothing. */
function useBusy() {
  const [busy, setBusy] = useState<Set<string>>(new Set())

  const withBusy = useCallback(async <T,>(id: string, action: () => Promise<T>): Promise<T> => {
    setBusy((prev) => new Set(prev).add(id))
    try {
      return await action()
    } finally {
      setBusy((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    }
  }, [])

  return { busy, withBusy }
}

/**
 * Quiénes pudieron eliminar a un jugador: los que siguen activos y, si se está
 * corrigiendo un bounty viejo, también los que cayeron después que él.
 */
function getBountyCandidates(players: LivePlayer[], victim: LivePlayer): LivePlayer[] {
  return players
    .filter((p) => {
      if (p.playerId === victim.playerId) return false
      if (p.status === 'active') return true
      return victim.position !== null && p.position !== null && p.position < victim.position
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
}
