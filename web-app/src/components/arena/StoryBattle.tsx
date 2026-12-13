import { useEffect, useState } from 'react'
import { useStoryBattle } from '../../hooks/useStoryBattle'
import type { TeamsState } from '../../hooks/useTeams'
import type { Pokemon, Teams } from '../../types'
import { MarkdownText } from '../ui/MarkdownText'
import { Spinner } from '../ui/Spinner'
import { Stage, type StageTeam } from './Stage'
import { WinnerOverlay } from './WinnerOverlay'

interface StoryBattleProps {
  pokemons: TeamsState
  teams: Teams
  onRematch: () => void
  onExit: () => void
}

const toStageTeam = (pokemons: Pokemon[]): StageTeam => ({
  fighters: pokemons.map((p) => ({ name: p.name, image: p.image, types: p.apiTypes.map((t) => t.name) })),
  active: 0,
})

export function StoryBattle({ pokemons, teams, onRematch, onExit }: StoryBattleProps) {
  const { text, status, error, winner, start, stop } = useStoryBattle(teams)
  const [showWinner, setShowWinner] = useState(true)

  // Stream on mount, abort on unmount
  useEffect(() => {
    start()
    return stop
  }, [start, stop])

  const streaming = status === 'streaming'

  return (
    <div className="space-y-4">
      <Stage red={toStageTeam(pokemons.red)} blue={toStageTeam(pokemons.blue)} label="Story mode" />

      <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Live commentary</h2>
          {streaming && (
            <span className="flex items-center gap-2 text-xs font-semibold text-fuchsia-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-fuchsia-400" /> Streaming from the Virtual game master
            </span>
          )}
        </div>

        {status === 'streaming' && !text && (
          <p className="flex items-center gap-2 text-slate-400">
            <Spinner /> The commentator is warming up…
          </p>
        )}
        <div aria-live="polite">
          <MarkdownText
            text={text}
            className="prose-invert text-[15px] prose-headings:text-fuchsia-200 prose-strong:text-white prose-blockquote:border-fuchsia-400/60"
          />
          {streaming && text && <span className="inline-block h-4 w-2 animate-blink bg-fuchsia-300 align-middle" />}
        </div>

        {error && (
          <div role="alert" className="mt-3 flex items-center gap-3 text-sm text-rose-300">
            {error}
            <button onClick={start} className="rounded-full bg-rose-500 px-4 py-1.5 font-semibold text-white">Retry</button>
          </div>
        )}
        {status === 'done' && (
          <div className="mt-5 flex flex-wrap gap-2">
            <button onClick={onRematch} className="rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-5 py-2 font-semibold text-white">
              Tell another story
            </button>
            <button onClick={onExit} className="rounded-full border border-white/15 px-5 py-2 font-semibold text-slate-200 hover:bg-white/5">
              New teams
            </button>
          </div>
        )}
      </section>

      {winner && showWinner && (
        <WinnerOverlay
          winner={winner}
          fighters={pokemons[winner]}
          subtitle="As told by the Virtual game master, streamed live from VirtualBrain."
          onRematch={onRematch}
          onExit={onExit}
          onDismiss={() => setShowWinner(false)}
        />
      )}
    </div>
  )
}
