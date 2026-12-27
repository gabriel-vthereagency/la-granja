import { useEffect, useRef } from 'react'
import { formatBlinds, formatDuration, getLevelNumber } from '@lagranja/core'
import type { BlindLevel } from '@lagranja/types'
import { Sheet } from './Sheet'

interface LevelSheetProps {
  blinds: BlindLevel[]
  currentLevel: number
  onPick: (index: number) => void
  onClose: () => void
}

/** Every level of the night: tap one to move the clock there. */
export function LevelSheet({ blinds, currentLevel, onPick, onClose }: LevelSheetProps) {
  const currentRef = useRef<HTMLLIElement>(null)

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' })
  }, [])

  return (
    <Sheet title="Cambiar de nivel" onClose={onClose}>
      <p className="mb-3 text-apagado">
        El reloj pasa solo al nivel siguiente. Si elegís uno, arranca desde el principio.
      </p>
      <ol>
        {blinds.map((level) => {
          const isCurrent = level.index === currentLevel
          return (
            <li key={level.index} ref={isCurrent ? currentRef : null}>
              <button
                onClick={() => onPick(level.index)}
                aria-current={isCurrent || undefined}
                className={`flex min-h-13 w-full items-center gap-3 rounded-lg px-3 text-left ${
                  isCurrent ? 'bg-hueso text-tinta' : ''
                }`}
              >
                <span className="w-18 font-semibold">
                  {level.type === 'break' ? '' : `Nivel ${getLevelNumber(level.index, blinds)}`}
                </span>
                <span className="flex-1 text-lg font-extrabold">
                  {level.type === 'break' ? 'Break' : formatBlinds(level)}
                </span>
                <span className={isCurrent ? 'font-semibold' : 'text-apagado'}>
                  {isCurrent ? 'Ahora' : formatDuration(level.durationSec)}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}
