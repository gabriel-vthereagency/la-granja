import { useMemo, useRef, useState } from 'react'
import type { Player, LivePlayer } from '@lagranja/types'
import {
  parseWhatsAppList,
  parseWhatsAppHeader,
  matchPlayers,
  getNightTitle,
  type ParsedEntry,
  type TournamentNight,
} from '@lagranja/core'
import { usePlayers } from '../hooks/usePlayers'
import { useSeasons } from '../hooks/useSeasons'
import { getHeaderNight, isSameNight, toTournamentInfo, type TournamentInfo } from '../lib/night'
import { PlayerSearch } from './PlayerSearch'
import { Sheet } from './Sheet'

interface PlayerRegistrationProps {
  /** Jugadores ya registrados en el torneo actual */
  registeredPlayers: LivePlayer[]
  /** Lo que se juega hoy según el fixture, o lo elegido a mano */
  night: TournamentNight | null
  /** Ya hay un torneo cargado: esta lista solo suma jugadores */
  isLoaded: boolean
  onRegister: (
    players: Array<{ id: string; name: string }>,
    tournamentInfo: TournamentInfo | null
  ) => void
  onClose: () => void
}

/** Quién es cada uno: alguien de la base, alguien nuevo, o nadie */
type Choice =
  | { type: 'existing'; player: Player; saveAlias: boolean }
  | { type: 'new'; name: string }
  | { type: 'skip' }

/** Un renglón de la lista de WhatsApp */
interface ReviewItem {
  entry: ParsedEntry
  /** Lo reconoció solo, por nombre o por alias */
  isRecognized: boolean
  choice: Choice | null
}

export function PlayerRegistration({
  registeredPlayers,
  night,
  isLoaded,
  onRegister,
  onClose,
}: PlayerRegistrationProps) {
  const { players, aliases, loading, error, createPlayer, createAlias } = usePlayers()
  const { resolveEvent } = useSeasons()

  // Al empezar se pega la lista; después, lo que falta es sumar a alguno
  const [mode, setMode] = useState<'paste' | 'pick'>(
    registeredPlayers.length > 0 ? 'pick' : 'paste'
  )
  const [text, setText] = useState('')
  const [pasteError, setPasteError] = useState<string | null>(null)
  const [items, setItems] = useState<ReviewItem[] | null>(null)
  const [headerNight, setHeaderNight] = useState<TournamentNight | null>(null)
  const [picked, setPicked] = useState<Choice[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Si algo falla a mitad de camino, al reintentar no se crean dos veces
  const createdRef = useRef(new Map<string, Player>())

  const registeredIds = useMemo(
    () => new Set(registeredPlayers.map((p) => p.playerId)),
    [registeredPlayers]
  )
  const available = players.filter((p) => !registeredIds.has(p.id))

  const handleRead = (list: string) => {
    const entries = parseWhatsAppList(list)
    if (entries.length === 0) {
      setPasteError('No encontré jugadores. La lista tiene que venir numerada: 1. Tala, 2. Yamo...')
      return
    }
    setPasteError(null)
    // El encabezado de la lista se compara con el fixture, y manda si hoy no hay fecha
    setHeaderNight(getHeaderNight(parseWhatsAppHeader(list)))
    const results = matchPlayers(entries, {
      players,
      aliases,
      alreadyRegistered: [...registeredIds],
    })
    if (results.length === 0) {
      setPasteError('Todos los de esa lista ya están cargados.')
      return
    }
    setItems(
      results.map(({ entry, player }) => ({
        entry,
        isRecognized: player !== null,
        choice: player && { type: 'existing', player, saveAlias: false },
      }))
    )
  }

  const handlePaste = async () => {
    try {
      const copied = await navigator.clipboard.readText()
      setText(copied)
      handleRead(copied)
    } catch {
      setPasteError('El celular no dejó leer lo copiado. Mantené apretado el cuadro y tocá Pegar.')
    }
  }

  const choose = (index: number, choice: Choice | null) => {
    setItems((prev) => prev && prev.map((item, i) => (i === index ? { ...item, choice } : item)))
  }

  const handleConfirm = async (choices: { choice: Choice; writtenAs?: string }[]) => {
    setIsSaving(true)
    setSaveError(null)
    try {
      const toRegister = new Map<string, Player>()
      for (const { choice, writtenAs } of choices) {
        if (choice.type === 'existing') {
          toRegister.set(choice.player.id, choice.player)
          if (choice.saveAlias && writtenAs) await createAlias(choice.player.id, writtenAs)
        }
        if (choice.type === 'new') {
          const created = createdRef.current.get(choice.name) ?? (await createPlayer(choice.name))
          if (!created) {
            setSaveError(`No se pudo crear a ${choice.name}. Revisá la conexión y probá de nuevo.`)
            return
          }
          if (!createdRef.current.has(choice.name)) {
            createdRef.current.set(choice.name, created)
            // Guardar el nombre del WhatsApp como alias si es diferente
            if (writtenAs && writtenAs.toLowerCase() !== choice.name.toLowerCase()) {
              await createAlias(created.id, writtenAs)
            }
          }
          toRegister.set(created.id, created)
        }
      }

      const target = isLoaded ? null : (night ?? headerNight)
      const tournamentInfo = target && toTournamentInfo(target)
      if (target?.eventNumber && tournamentInfo) {
        try {
          const resolved = await resolveEvent(target.seasonType, target.eventNumber)
          tournamentInfo.eventId = resolved.event.id
          tournamentInfo.seasonName = resolved.season.name
        } catch (err) {
          console.error('[Registration] Error resolviendo evento:', err)
          // Continuar sin eventId: se reintenta solo al cargar el torneo
        }
      }

      // Nombre oficial, no el alias de WhatsApp
      onRegister([...toRegister.values()].map(({ id, name }) => ({ id, name })), tournamentInfo)
    } finally {
      setIsSaving(false)
    }
  }

  if (loading || error) {
    return (
      <Sheet title="Cargar jugadores" onClose={onClose}>
        <p className="pb-4 text-lg">
          {loading
            ? 'Buscando a los jugadores...'
            : 'No se pudo leer la lista de jugadores. Revisá la conexión, cerrá y probá de nuevo.'}
        </p>
      </Sheet>
    )
  }

  if (items) {
    const chosen = items.flatMap(({ entry, choice }) =>
      choice && choice.type !== 'skip' ? [{ choice, writtenAs: entry.normalizedName }] : []
    )
    const pending = items.filter((item) => item.choice === null).length
    return (
      <Sheet
        title="Revisá la lista"
        onClose={onClose}
        footer={
          <>
            <SaveError message={saveError} />
            <div className="grid grid-cols-[1fr_1.8fr] gap-3">
              <button onClick={() => setItems(null)} className="btn btn-linea btn-grande">
                Volver
              </button>
              <button
                onClick={() => void handleConfirm(chosen)}
                disabled={pending > 0 || chosen.length === 0 || isSaving}
                className="btn btn-hueso btn-grande"
              >
                {isSaving
                  ? 'Cargando...'
                  : pending > 0
                    ? `Falta aclarar ${pending}`
                    : `Cargar ${countPlayers(chosen.length)}`}
              </button>
            </div>
          </>
        }
      >
        {!isLoaded && <DetectedTournament night={night} headerNight={headerNight} />}
        {items.map(
          (item, index) =>
            !item.isRecognized && (
              <UnknownEntry
                key={index}
                item={item}
                players={available}
                onChoose={(choice) => choose(index, choice)}
              />
            )
        )}
        <h3 className="mt-2 mb-1 font-semibold">
          Reconocidos: {items.filter((item) => item.isRecognized).length}
        </h3>
        <ul className="grid grid-cols-2 gap-x-4">
          {items.map(
            ({ entry, isRecognized, choice }, index) =>
              isRecognized &&
              choice?.type === 'existing' && (
                <li key={index} className="border-b border-linea py-1.5 wrap-anywhere">
                  <span className="font-bold">{choice.player.name}</span>
                  {choice.player.name.toLowerCase() !== entry.normalizedName.toLowerCase() && (
                    <span className="block text-sm text-apagado">dice {entry.normalizedName}</span>
                  )}
                </li>
              )
          )}
        </ul>
      </Sheet>
    )
  }

  const togglePicked = (player: Player) => {
    setPicked((prev) =>
      prev.some((c) => c.type === 'existing' && c.player.id === player.id)
        ? prev.filter((c) => !(c.type === 'existing' && c.player.id === player.id))
        : [...prev, { type: 'existing', player, saveAlias: false }]
    )
  }
  const pickedIds = new Set(picked.flatMap((c) => (c.type === 'existing' ? [c.player.id] : [])))
  const newNames = picked.flatMap((c) => (c.type === 'new' ? [c.name] : []))

  return (
    <Sheet
      title={registeredPlayers.length > 0 ? 'Agregar jugadores' : 'Cargar jugadores'}
      onClose={onClose}
      footer={
        mode === 'pick' ? (
          <>
            <SaveError message={saveError} />
            <button
              onClick={() => void handleConfirm(picked.map((choice) => ({ choice })))}
              disabled={picked.length === 0 || isSaving}
              className="btn btn-hueso btn-grande w-full"
            >
              {isSaving
                ? 'Agregando...'
                : picked.length === 0
                  ? 'Elegí a quién agregar'
                  : `Agregar ${countPlayers(picked.length)}`}
            </button>
          </>
        ) : undefined
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        <button
          onClick={() => setMode('paste')}
          aria-pressed={mode === 'paste'}
          className={`btn ${mode === 'paste' ? 'btn-hueso' : 'btn-linea'}`}
        >
          Lista de WhatsApp
        </button>
        <button
          onClick={() => setMode('pick')}
          aria-pressed={mode === 'pick'}
          className={`btn ${mode === 'pick' ? 'btn-hueso' : 'btn-linea'}`}
        >
          Elegir uno por uno
        </button>
      </div>

      {mode === 'paste' ? (
        <div className="grid gap-3 pb-[env(safe-area-inset-bottom)]">
          <p>Copiá la lista del grupo de WhatsApp y volvé acá.</p>
          <button onClick={() => void handlePaste()} className="btn btn-hueso btn-grande">
            Pegar la lista copiada
          </button>
          {pasteError && (
            <p role="alert" className="font-semibold">
              {pasteError}
            </p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'O pegala o escribila acá:\n1. Tala\n2. Yamo\n3. Santi'}
            aria-label="Lista de jugadores"
            className="campo h-40 resize-none"
          />
          {text.trim() && (
            <button onClick={() => handleRead(text)} className="btn btn-linea btn-grande">
              Leer lo que está escrito
            </button>
          )}
        </div>
      ) : (
        <>
          {newNames.length > 0 && (
            <ul className="mb-3">
              {newNames.map((name) => (
                <li key={name} className="flex items-center gap-3 border-b border-linea">
                  <span className="flex-1 text-lg font-bold">{name} (nuevo)</span>
                  <button
                    onClick={() =>
                      setPicked((prev) => prev.filter((c) => c.type !== 'new' || c.name !== name))
                    }
                    className="btn px-2 underline underline-offset-4"
                  >
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PlayerSearch
            players={available}
            placeholder="Buscar por nombre"
            showAll
            renderPlayer={(player) => (
              <label className="flex min-h-13 cursor-pointer items-center gap-3 text-lg font-bold">
                <input
                  type="checkbox"
                  checked={pickedIds.has(player.id)}
                  onChange={() => togglePicked(player)}
                  className="h-6 w-6 accent-hueso"
                />
                {player.name}
              </label>
            )}
            renderNew={(name) =>
              !newNames.includes(name) && (
                <button
                  onClick={() => setPicked((prev) => [...prev, { type: 'new', name }])}
                  className="btn btn-linea mt-3 w-full"
                >
                  Crear a “{name}” como jugador nuevo
                </button>
              )
            }
          />
        </>
      )}
    </Sheet>
  )
}

/** Un nombre de la lista que no está en la base: hay que decir quién es. */
function UnknownEntry({
  item: { entry, choice },
  players,
  onChoose,
}: {
  item: ReviewItem
  players: Player[]
  onChoose: (choice: Choice | null) => void
}) {
  const [saveAlias, setSaveAlias] = useState(true)
  const written = entry.normalizedName

  if (choice) {
    const getAnswer = () => {
      if (choice.type === 'existing') return `es ${choice.player.name}`
      return choice.type === 'new' ? 'es nuevo' : 'no se carga'
    }
    return (
      <div className="mb-2 flex items-center gap-3 rounded-xl border border-linea pl-4">
        <p className="flex-1">
          <strong>{written}</strong> {getAnswer()}
        </p>
        <button onClick={() => onChoose(null)} className="btn underline underline-offset-4">
          Cambiar
        </button>
      </div>
    )
  }

  return (
    <section className="mb-3 rounded-xl border-2 border-hueso p-4">
      <h3 className="mb-3 text-lg font-extrabold">¿Quién es “{written}”?</h3>
      <PlayerSearch
        players={players}
        placeholder="Buscar en la base"
        renderPlayer={(player) => (
          <button
            onClick={() => onChoose({ type: 'existing', player, saveAlias })}
            className="flex min-h-12 w-full items-center text-left text-lg font-bold"
          >
            {player.name}
          </button>
        )}
      />
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={saveAlias}
          onChange={(e) => setSaveAlias(e.target.checked)}
          className="h-6 w-6 shrink-0 accent-hueso"
        />
        Recordarlo para la próxima lista
      </label>
      <div className="mt-1 grid grid-cols-2 gap-2">
        <button onClick={() => onChoose({ type: 'new', name: written })} className="btn btn-linea">
          Es alguien nuevo
        </button>
        <button onClick={() => onChoose({ type: 'skip' })} className="btn btn-linea">
          No cargarlo
        </button>
      </div>
    </section>
  )
}

/** Qué torneo se va a cargar, y un aviso si la lista dice otra cosa. */
function DetectedTournament({
  night,
  headerNight,
}: {
  night: TournamentNight | null
  headerNight: TournamentNight | null
}) {
  const target = night ?? headerNight
  if (!target) return null

  const differs = night !== null && headerNight !== null && !isSameNight(night, headerNight)
  return (
    <div className="mb-4">
      <p>Se carga como {getNightTitle(target).replace(' · ', ', ')}.</p>
      {differs && (
        <p role="alert" className="mt-2 rounded-lg bg-hueso px-4 py-3 font-semibold text-tinta">
          La lista dice {getNightTitle(headerNight).replace(' · ', ', ')}. Si es la correcta, cerrá
          y tocá “Hoy se juega otra cosa”.
        </p>
      )}
    </div>
  )
}

function SaveError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="mb-3 font-semibold">
      {message}
    </p>
  )
}

function countPlayers(count: number): string {
  return count === 1 ? '1 jugador' : `${count} jugadores`
}
