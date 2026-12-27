import { useMemo, useState } from 'react'
import type { LivePlayer, TournamentFormat } from '@lagranja/types'
import type { SeasonType } from '@lagranja/core'
import {
  calculatePrizePool,
  formatCurrency,
  getFormat,
  getNextNight,
  getNightResults,
  getSeasonLabel,
} from '@lagranja/core'
import { useSeasons } from '../hooks/useSeasons'
import { buildNight, toTournamentInfo, type TournamentInfo } from '../lib/night'
import { Sheet } from './Sheet'

// Numero de WhatsApp para backup de resultados (sin el +)
const WHATSAPP_BACKUP_NUMBER = '5491151010968'

interface ResultsSheetProps {
  /** "Summer Cup 2027 · Fecha 1/9" */
  title: string | null
  format: TournamentFormat
  winner: string
  players: LivePlayer[]
  buyInAmount: number
  eventId: string | null
  isSaved: boolean
  onSave: () => Promise<boolean>
  onSetTournamentInfo: (info: TournamentInfo) => Promise<boolean>
  onClose: () => void
}

/** End of the night: final table, save, and the backup by WhatsApp. */
export function ResultsSheet({
  title,
  format,
  winner,
  players,
  buyInAmount,
  eventId,
  isSaved,
  onSave,
  onSetTournamentInfo,
  onClose,
}: ResultsSheetProps) {
  const [isSaving, setIsSaving] = useState(false)
  const { recordsResults, allowsRebuy } = getFormat(format)
  const totalRebuys = players.filter((p) => p.hasRebuy).length
  const { netPool } = calculatePrizePool(players.length, totalRebuys, buyInAmount)
  const results = useMemo(
    () => getNightResults(players, buyInAmount, format),
    [players, buyInAmount, format]
  )

  const whatsappUrl = useMemo(() => {
    const lines = [
      `Resultados La Granja - ${new Date().toLocaleDateString('es-AR')}`,
      ...(title ? [title] : []),
      '',
      `Jugadores: ${players.length}`,
      ...(allowsRebuy ? [`Recompras: ${totalRebuys}`, `Pozo: ${formatCurrency(netPool)}`] : []),
      '',
      'Posiciones:',
      ...results.map(({ position, player, bounties }) => {
        const rebuyMark = player.hasRebuy ? ' (R)' : ''
        const bountyMark = bounties > 0 ? `, ${getBountyLabel(bounties)}` : ''
        return `#${position} ${player.name}${rebuyMark}${bountyMark}`
      }),
    ]
    return `https://wa.me/${WHATSAPP_BACKUP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`
  }, [title, players.length, allowsRebuy, totalRebuys, netPool, results])

  const handleSave = async () => {
    setIsSaving(true)
    await onSave()
    setIsSaving(false)
  }

  const canSave = recordsResults && eventId !== null
  const sendButton = (
    <a
      href={whatsappUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`btn btn-grande ${isSaved || !recordsResults ? 'btn-hueso' : 'btn-linea'}`}
    >
      Enviar al Chiqui
    </a>
  )

  return (
    <Sheet
      title={`Ganó ${winner}`}
      onClose={onClose}
      footer={
        <div className="grid gap-3">
          {isSaved && (
            <p role="status" className="text-lg font-bold">
              Resultados guardados. Ya están en la web.
            </p>
          )}
          {!recordsResults && (
            <p>Esta noche no suma puntos: el resultado no se guarda en la tabla.</p>
          )}
          {recordsResults && !eventId && <EventPicker onSetTournamentInfo={onSetTournamentInfo} />}
          {canSave && !isSaved && (
            <button
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="btn btn-hueso btn-grande"
            >
              {isSaving ? 'Guardando...' : 'Guardar resultados'}
            </button>
          )}
          {sendButton}
        </div>
      }
    >
      {title && <p className="text-lg font-semibold">{title.replace(' · ', ', ')}</p>}
      {allowsRebuy && (
        <p className="text-apagado">
          {players.length} jugadores, {totalRebuys} {totalRebuys === 1 ? 'recompra' : 'recompras'},
          pozo de {formatCurrency(netPool)}
        </p>
      )}
      <ol className="mt-3">
        {results.map(({ player, position, points, bounties, prize }) => {
          const award = prize > 0 ? formatCurrency(prize) : getPlayoffAward(format, position)
          const notes = [player.hasRebuy && 'Recompró', bounties > 0 && getBountyLabel(bounties)]
            .filter(Boolean)
            .join(', ')
          return (
            <li key={player.id} className="flex items-center gap-3 border-b border-linea py-2">
              <span className="w-9 text-lg font-extrabold tabular-nums">{position}°</span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg leading-tight font-bold wrap-anywhere">
                  {player.name}
                </span>
                {notes && <span className="text-sm text-apagado">{notes}</span>}
              </span>
              <span className="text-right tabular-nums">
                {award && <span className="block font-bold">{award}</span>}
                {points !== 0 && (
                  <span className={award ? 'text-sm text-apagado' : 'font-bold'}>
                    {points.toLocaleString('es-AR')} pts
                  </span>
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}

/** When nobody said which date this was: without it there is nowhere to save. */
function EventPicker({
  onSetTournamentInfo,
}: Pick<ResultsSheetProps, 'onSetTournamentInfo'>) {
  const { resolveEvent } = useSeasons()
  const [seasonType, setSeasonType] = useState<SeasonType>(
    () => getNextNight(new Date())?.night.seasonType ?? 'clausura'
  )
  const [eventNumber, setEventNumber] = useState('')
  const [isResolving, setIsResolving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleResolve = async () => {
    const number = parseInt(eventNumber, 10)
    if (!number || number < 1) {
      setError('Escribí el número de fecha.')
      return
    }
    setIsResolving(true)
    setError(null)
    try {
      const resolved = await resolveEvent(seasonType, number)
      await onSetTournamentInfo({
        ...toTournamentInfo(buildNight(seasonType, number)),
        eventId: resolved.event.id,
        seasonName: resolved.season.name,
      })
    } catch {
      setError('No se pudo ubicar la fecha. Revisá la conexión y probá de nuevo.')
    } finally {
      setIsResolving(false)
    }
  }

  return (
    <div>
      <p className="mb-2 font-semibold">¿Qué fecha fue? Hace falta para guardar.</p>
      <div className="flex gap-2">
        <select
          value={seasonType}
          onChange={(e) => setSeasonType(e.target.value as SeasonType)}
          className="campo min-w-0 flex-1"
          aria-label="Torneo"
        >
          {(['apertura', 'clausura', 'summer'] as const).map((type) => (
            <option key={type} value={type}>
              {getSeasonLabel(type)}
            </option>
          ))}
        </select>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          value={eventNumber}
          onChange={(e) => setEventNumber(e.target.value)}
          placeholder="Fecha"
          aria-label="Número de fecha"
          className="campo w-24"
        />
        <button
          onClick={() => void handleResolve()}
          disabled={isResolving || !eventNumber}
          className="btn btn-hueso"
        >
          {isResolving ? '...' : 'Usar'}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 font-semibold">
          {error}
        </p>
      )}
    </div>
  )
}

function getBountyLabel(bounties: number): string {
  return `${bounties} ${bounties === 1 ? 'bounty' : 'bounties'}`
}

/** What a position earns in a playoff: a seat or a share of the pool. */
function getPlayoffAward(format: TournamentFormat, position: number): string | null {
  const { winnerGoesTo, poolShares } = getFormat(format)
  if (winnerGoesTo) return position === 1 ? `Pasa al ${winnerGoesTo}` : null
  const share = poolShares?.[position - 1]
  return share ? `${share}% del pozo` : null
}
