import { getNextNight, getNightTitle, type TournamentNight } from '@lagranja/core'
import { HONGO } from '../lib/theme'

interface StartPanelProps {
  night: TournamentNight | null
  isManual: boolean
  onPick: (night: TournamentNight | null) => void
  onPickOther: () => void
  onAddPlayers: () => void
  /** Loads the qualified players, on the nights that have them */
  onOpenQualifiers: (() => void) | null
}

/** Before anyone sits down: what is played tonight, and one thing to do. */
export function StartPanel({
  night,
  isManual,
  onPick,
  onPickOther,
  onAddPlayers,
  onOpenQualifiers,
}: StartPanelProps) {
  if (!night) return <NoDatePanel onPickOther={onPickOther} onAddPlayers={onAddPlayers} />

  const isSummer = night.format === 'summer' || night.format === 'summer_final'
  const [title, detail] = getNightTitle(night).split(' · ')

  return (
    <section className="flex flex-1 flex-col justify-center gap-8 px-5 py-8">
      <div>
        {isSummer && <img src={HONGO} alt="" className="mb-4 h-24 w-24" />}
        <h1 className="text-[2.5rem] leading-[1.05] font-extrabold text-balance">{title}</h1>
        {detail && <p className="mt-2 text-2xl font-semibold">{detail.replace('/', ' de ')}</p>}
        <p className="mt-3 text-apagado">
          {isManual ? 'Lo elegiste a mano.' : 'Es lo que marca el fixture para hoy.'}
        </p>
      </div>

      <div className="grid gap-3">
        <button onClick={onOpenQualifiers ?? onAddPlayers} className="btn btn-hueso btn-grande">
          {onOpenQualifiers ? 'Cargar a los clasificados' : 'Cargar a los jugadores'}
        </button>
        {/* The SubZero is played first, on the same night as the Fraca */}
        {night.format === 'fraca' && (
          <button
            onClick={() => onPick({ ...night, format: 'subzero' })}
            className="btn btn-linea btn-grande"
          >
            Primero va el SubZero
          </button>
        )}
        <button
          onClick={isManual ? () => onPick(null) : onPickOther}
          className="btn underline underline-offset-4"
        >
          {isManual ? 'Volver a lo que marca el fixture' : 'Hoy se juega otra cosa'}
        </button>
      </div>
    </section>
  )
}

function NoDatePanel({
  onPickOther,
  onAddPlayers,
}: Pick<StartPanelProps, 'onPickOther' | 'onAddPlayers'>) {
  const next = getNextNight(new Date())
  return (
    <section className="flex flex-1 flex-col justify-center gap-8 px-5 py-8">
      <div>
        <h1 className="text-[2.5rem] leading-[1.05] font-extrabold text-balance">
          Hoy no hay fecha
        </h1>
        {next && (
          <p className="mt-3 text-lg">
            La próxima es {getNightTitle(next.night).replace(' · ', ', ').replace('/', ' de ')}, el{' '}
            {formatDay(next.date)}.
          </p>
        )}
      </div>
      <div className="grid gap-3">
        <button onClick={onPickOther} className="btn btn-hueso btn-grande">
          Elegir qué se juega
        </button>
        <button onClick={onAddPlayers} className="btn btn-linea btn-grande">
          Pegar la lista igual
        </button>
      </div>
    </section>
  )
}

function formatDay(isoDate: string): string {
  const day = new Date(`${isoDate}T12:00:00`).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return day.replace(',', '')
}
