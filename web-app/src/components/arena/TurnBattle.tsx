import { useEffect, useRef, useState } from 'react'
import { HiPlay, HiPause } from 'react-icons/hi2'
import { useTurnBattle } from '../../hooks/useTurnBattle'
import type { Teams } from '../../types'
import { Spinner } from '../ui/Spinner'
import { BattleLog } from './BattleLog'
import { MovesPanel } from './MovesPanel'
import { Stage } from './Stage'
import { WinnerOverlay } from './WinnerOverlay'

interface TurnBattleProps {
  teams: Teams
  onRematch: () => void
  onExit: () => void
}

export function TurnBattle({ teams, onRematch, onExit }: TurnBattleProps) {
  const { battle, status, effect, log, error, choices, autoplay, setAutoplay, start, playRound } = useTurnBattle(teams)
  const [showWinner, setShowWinner] = useState(true)

  // Start once (the ref survives React StrictMode's double effect in development)
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    started.current = true
    start()
  }, [start])

  if (!battle) {
    return (
      <div className="flex h-[360px] flex-col items-center justify-center gap-4 rounded-[2rem] border border-white/10 bg-slate-900/60 text-center sm:h-[460px]">
        {error ? (
          <>
            <p className="text-rose-300">{error}</p>
            <button onClick={start} className="rounded-full bg-rose-500 px-5 py-2 font-semibold text-white">Try again</button>
          </>
        ) : (
          <>
            <Spinner className="h-8 w-8 text-fuchsia-400" />
            <p className="text-slate-300">Preparing the fighters and their moves…</p>
          </>
        )}
      </div>
    )
  }

  const busy = status === 'thinking' || status === 'animating'
  const finished = status === 'finished'
  const winners = battle.winner ? battle.teams[battle.winner].fighters : []

  return (
    <div className="space-y-4">
      <Stage
        red={battle.teams.red}
        blue={battle.teams.blue}
        effect={effect}
        label={finished ? 'Battle over' : `Round ${battle.round + 1}`}
      >
        {status === 'thinking' && (
          <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-violet-400/30 bg-violet-950/80 px-4 py-2 text-sm text-violet-100 backdrop-blur">
            <Spinner className="h-4 w-4" /> The Virtual game master is choosing the moves…
          </div>
        )}
      </Stage>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={playRound}
          disabled={status !== 'ready' || autoplay}
          className="min-w-48 rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-6 py-3 font-display font-bold text-white shadow-lg shadow-fuchsia-500/30 transition enabled:hover:scale-105 disabled:opacity-50"
        >
          {finished ? 'Battle over' : busy ? 'Fighting…' : `Play round ${battle.round + 1}`}
        </button>
        <button
          onClick={() => setAutoplay(!autoplay)}
          disabled={finished}
          aria-pressed={autoplay}
          className="flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 font-semibold text-slate-200 transition hover:bg-white/5 disabled:opacity-40"
        >
          {autoplay ? <HiPause className="h-5 w-5" /> : <HiPlay className="h-5 w-5" />}
          {autoplay ? 'Pause' : 'Autoplay'}
        </button>
        {finished && !showWinner && (
          <button onClick={onRematch} className="rounded-full border border-white/15 px-5 py-3 font-semibold text-slate-200 hover:bg-white/5">
            Rematch
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-center text-sm text-rose-300">{error}</p>}

      <MovesPanel battle={battle} choices={choices} />
      <BattleLog entries={log} />

      {finished && battle.winner && showWinner && (
        <WinnerOverlay
          winner={battle.winner}
          fighters={winners}
          subtitle={`After ${battle.round} round${battle.round > 1 ? 's' : ''}. Moves chosen by the Virtual game master, damage computed by the battle engine.`}
          onRematch={onRematch}
          onExit={onExit}
          onDismiss={() => setShowWinner(false)}
        />
      )}
    </div>
  )
}
