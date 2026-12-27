import type { NightResult } from '@lagranja/core'
import logoImg from '/logo.png'
import laurelesImg from '/laureles.png'
import monkeyImg from '/Monkey-Selfie.webp'
import { Hongo } from './Hongo'

interface ChampionModalProps {
  /** Which tournament was won. Null on regular nights, which never showed it */
  title: string | null
  results: NightResult[]
  /** Where the winner goes, in the repechages */
  winnerGoesTo: string | null
}

function handleImgError(e: React.SyntheticEvent<HTMLImageElement>) {
  const img = e.currentTarget
  if (img.dataset.fallback) return // Prevent infinite loop
  img.dataset.fallback = '1'
  img.src = monkeyImg
}

export function ChampionModal({ title, results, winnerGoesTo }: ChampionModalProps) {
  const [first, second, third] = results

  return (
    <div className="champion-overlay">
      <div className="champion-screen">
        {title && <div className="champion-tournament">{title}</div>}

        <div className="champion-cards">
          <div className="champion-card champion-card-secondary">
            <Avatar result={second} />
            <div className="champion-rank">#2</div>
            <div className="champion-name">{second?.player.name ?? '-'}</div>
            <Bounties result={second} />
          </div>

          <div className="champion-card champion-card-main">
            <Avatar result={first} main />
            <div className="champion-badge">
              <img src={laurelesImg} alt="Laureles" />
              <span className="champion-rank">#1</span>
            </div>
            <div className="champion-title">
              {winnerGoesTo ? `Pasa al ${winnerGoesTo}` : 'Campeon'}
            </div>
            <div className="champion-name">{first?.player.name ?? '-'}</div>
            <Bounties result={first} />
          </div>

          <div className="champion-card champion-card-tertiary">
            <Avatar result={third} />
            <div className="champion-rank">#3</div>
            <div className="champion-name">{third?.player.name ?? '-'}</div>
            <Bounties result={third} />
          </div>
        </div>

        <div className="champion-footer">
          <img src={logoImg} alt="La Granja Poker Club" />
        </div>
      </div>
    </div>
  )
}

function Avatar({ result, main = false }: { result: NightResult | undefined; main?: boolean }) {
  return (
    <div className={`champion-avatar ${main ? 'champion-avatar-main' : ''}`}>
      <img
        src={result ? `/Players/${result.player.playerId}.png` : monkeyImg}
        alt={result?.player.name ?? 'Jugador'}
        onError={handleImgError}
      />
    </div>
  )
}

function Bounties({ result }: { result: NightResult | undefined }) {
  if (!result?.bounties) return null
  return (
    <div className="champion-bounties">
      <Hongo className="champion-bounties-hongo" />
      {result.bounties} {result.bounties === 1 ? 'bounty' : 'bounties'}
    </div>
  )
}
