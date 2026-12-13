import { useEffect, useMemo, useRef, useState } from 'react'
import { HiArrowLeft } from 'react-icons/hi2'
import type { TeamsState } from '../../hooks/useTeams'
import { displayName } from '../../lib/pokemon'
import type { Pokemon, Side, Teams } from '../../types'
import { GameMasterBadge } from '../layout/GameMasterBadge'
import { StoryBattle } from './StoryBattle'
import { TurnBattle } from './TurnBattle'

type Mode = 'turn' | 'story'

interface ArenaProps {
  teams: TeamsState
  onClose: () => void
}

function TeamPreview({ side, pokemons }: { side: Side, pokemons: Pokemon[] }) {
  return (
    <div className={`flex flex-1 flex-col items-center gap-2 ${side === 'blue' ? 'sm:items-end' : 'sm:items-start'}`}>
      <span className={`text-xs font-bold uppercase tracking-widest ${side === 'red' ? 'text-rose-400' : 'text-sky-400'}`}>{side} team</span>
      <div className="flex gap-1">
        {pokemons.map((pokemon, i) => (
          <figure key={pokemon.id} className="animate-enter text-center" style={{ animationDelay: `${i * 120}ms` }}>
            <img src={pokemon.image} alt="" className={`h-20 w-20 animate-float object-contain drop-shadow-xl sm:h-28 sm:w-28 ${side === 'red' ? '-scale-x-100' : ''}`} />
            <figcaption className="text-xs font-semibold text-slate-300">{displayName(pokemon.name)}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}

const MODES: { mode: Mode, title: string, badge: string, description: string }[] = [
  {
    mode: 'turn',
    title: 'Turn by turn',
    badge: 'Game master + battle engine',
    description: 'Each round the Virtual game master picks the moves in a persistent chat session. The server computes damage, type matchups and KOs, then reports back to it.',
  },
  {
    mode: 'story',
    title: 'Story mode',
    badge: 'Streamed live',
    description: 'The Virtual game master narrates the whole battle using its knowledge base of the 898 Pokémon, streamed word by word.',
  },
]

/** Full-screen battle view: pick a mode, then fight */
export function Arena({ teams, onClose }: ArenaProps) {
  const [mode, setMode] = useState<Mode | null>(null)
  // Changing the key remounts the battle: simplest way to get a clean rematch
  const [battleKey, setBattleKey] = useState(0)
  const ids = useMemo<Teams>(() => ({ red: teams.red.map((p) => p.id), blue: teams.blue.map((p) => p.id) }), [teams])
  const closeButton = useRef<HTMLButtonElement>(null)

  // Modal behaviour: focus inside, Escape closes, the page behind does not scroll
  useEffect(() => {
    closeButton.current?.focus()
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div role="dialog" aria-modal aria-label="Battle arena" className="dark fixed inset-0 z-50 overflow-y-auto bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-5xl px-4 pb-10 pt-5 sm:px-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <button
            ref={closeButton}
            onClick={onClose}
            className="flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-white/5"
          >
            <HiArrowLeft className="h-4 w-4" /> Pokédex
          </button>
          <h1 className="font-display text-xl font-bold sm:text-2xl">
            <span className="bg-gradient-to-r from-rose-400 via-fuchsia-400 to-indigo-400 bg-clip-text text-transparent">Arena</span>
            {mode && <span className="ml-2 hidden text-sm font-medium text-slate-400 sm:inline">· {mode === 'turn' ? 'Turn by turn' : 'Story mode'}</span>}
          </h1>
          <GameMasterBadge />
        </div>

        {mode === null && (
          <div className="space-y-8">
            <div className="flex flex-col items-center gap-4 rounded-[2rem] border border-white/10 bg-[radial-gradient(ellipse_at_top,_#312e81_0%,_#0f172a_70%)] p-6 sm:flex-row sm:p-10">
              <TeamPreview side="red" pokemons={teams.red} />
              <span className="font-display text-4xl font-black italic text-white/80 sm:text-6xl">VS</span>
              <TeamPreview side="blue" pokemons={teams.blue} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {MODES.map((option) => (
                <button
                  key={option.mode}
                  onClick={() => setMode(option.mode)}
                  className="group rounded-3xl border border-white/10 bg-slate-900/70 p-6 text-left transition hover:-translate-y-1 hover:border-fuchsia-400/50 hover:shadow-2xl hover:shadow-fuchsia-500/10"
                >
                  <span className="rounded-full bg-fuchsia-500/15 px-3 py-1 text-xs font-semibold text-fuchsia-300">{option.badge}</span>
                  <h2 className="mt-3 font-display text-2xl font-bold">{option.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{option.description}</p>
                  <p className="mt-4 font-semibold text-fuchsia-300 transition group-hover:translate-x-1">Start →</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'turn' && (
          <TurnBattle key={battleKey} teams={ids} onRematch={() => setBattleKey((k) => k + 1)} onExit={onClose} />
        )}
        {mode === 'story' && (
          <StoryBattle key={battleKey} pokemons={teams} teams={ids} onRematch={() => setBattleKey((k) => k + 1)} onExit={onClose} />
        )}
      </div>
    </div>
  )
}
