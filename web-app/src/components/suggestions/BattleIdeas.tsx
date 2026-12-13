import { useMemo } from 'react'
import { HiArrowPath, HiOutlineChatBubbleLeftRight } from 'react-icons/hi2'
import { useBattleSuggestions, useNewSuggestions, usePokemons } from '../../api/queries'
import type { TeamsState } from '../../hooks/useTeams'
import { displayName } from '../../lib/pokemon'
import type { BattleSuggestion, Pokemon, Side } from '../../types'
import { GameMasterAvatar } from '../chat/GameMasterAvatar'
import { Spinner } from '../ui/Spinner'

interface BattleIdeasProps {
  onFight: (teams: TeamsState) => void
  onAsk: (question: string) => void
}

interface Idea extends BattleSuggestion {
  teams: TeamsState
}

const names = (pokemons: Pokemon[]) => pokemons.map((p) => displayName(p.name)).join(', ')

function TeamFaces({ side, pokemons }: { side: Side, pokemons: Pokemon[] }) {
  return (
    <div className={`flex min-w-0 flex-1 ${side === 'red' ? 'justify-end' : 'justify-start'}`}>
      {pokemons.map((pokemon, i) => (
        <img
          key={pokemon.id}
          src={pokemon.image || pokemon.sprite}
          alt={displayName(pokemon.name)}
          title={displayName(pokemon.name)}
          loading="lazy"
          className={`object-contain drop-shadow-md transition group-hover:scale-110 ${pokemons.length > 2 ? 'h-11 w-11' : 'h-14 w-14'} ${i > 0 ? '-ml-3' : ''} ${side === 'red' ? '-scale-x-100' : ''}`}
        />
      ))}
    </div>
  )
}

function IdeaCard({ idea, index, onFight, onAsk }: { idea: Idea } & BattleIdeasProps & { index: number }) {
  const question = `Who would win: ${names(idea.teams.red)} against ${names(idea.teams.blue)}? Explain the key matchups.`
  return (
    <li
      className="group flex animate-enter flex-col rounded-3xl border border-slate-200 bg-white/80 p-4 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:shadow-xl hover:shadow-fuchsia-500/10 dark:border-slate-800 dark:bg-slate-900/70"
      style={{ animationDelay: `${index * 80}ms` }}
    >
      <h3 className="font-display font-bold leading-snug">{idea.title}</h3>
      <div className="my-2 flex items-center gap-1.5 overflow-hidden rounded-2xl px-1 bg-gradient-to-r from-rose-500/10 via-transparent to-sky-500/10 py-1">
        <TeamFaces side="red" pokemons={idea.teams.red} />
        <span className="font-display text-sm font-black italic text-slate-400">VS</span>
        <TeamFaces side="blue" pokemons={idea.teams.blue} />
      </div>
      <p className="flex-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{idea.why}</p>
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => onFight(idea.teams)}
          className="flex-1 whitespace-nowrap rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-3 py-2 text-sm font-bold text-white shadow-md shadow-fuchsia-500/20 transition hover:scale-[1.03]"
        >
          ⚔️ Fight
        </button>
        <button
          onClick={() => onAsk(question)}
          title="Ask the Virtual game master who would win"
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-fuchsia-400 hover:text-fuchsia-600 dark:border-slate-700 dark:text-slate-300 dark:hover:text-fuchsia-300"
        >
          <HiOutlineChatBubbleLeftRight className="h-4 w-4" /> Who wins?
        </button>
      </div>
    </li>
  )
}

/** Battle ideas written by the Virtual game master, at the top of the page */
export function BattleIdeas({ onFight, onAsk }: BattleIdeasProps) {
  const { data, error, isPending, refetch } = useBattleSuggestions()
  const newIdeas = useNewSuggestions()
  const { data: pokedex } = usePokemons()

  // Ids → Pokémon. An idea whose Pokémon are not loaded yet is skipped.
  const ideas = useMemo<Idea[]>(() => {
    const byId = new Map(pokedex?.pokemons.map((p) => [p.id, p]))
    const team = (ids: number[]) => ids.map((id) => byId.get(id)).filter((p): p is Pokemon => p !== undefined)
    return (data?.suggestions ?? [])
      .map((suggestion) => ({ ...suggestion, teams: { red: team(suggestion.red), blue: team(suggestion.blue) } }))
      .filter((idea) => idea.teams.red.length === idea.red.length && idea.teams.blue.length === idea.blue.length)
  }, [data, pokedex])

  const thinking = isPending || newIdeas.isPending
  const failure = newIdeas.error ?? error

  return (
    <section aria-labelledby="battle-ideas" className="mb-8">
      <div className="mb-3 flex items-center gap-3">
        <GameMasterAvatar className="h-9 w-9 text-lg" />
        <div className="flex-1">
          <h2 id="battle-ideas" className="font-display text-xl font-bold">Battle ideas</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Suggested by the Virtual game master</p>
        </div>
        <button
          onClick={() => newIdeas.mutate()}
          disabled={thinking}
          className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-sm font-semibold text-slate-600 transition hover:border-fuchsia-400 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300"
        >
          <HiArrowPath className={`h-4 w-4 ${thinking ? 'animate-spin' : ''}`} /> New ideas
        </button>
      </div>

      {failure && !thinking ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-3xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
          {failure.message}
          <button onClick={() => (data ? newIdeas.mutate() : refetch())} className="font-semibold text-fuchsia-600 hover:underline dark:text-fuchsia-300">
            Try again
          </button>
        </div>
      ) : thinking ? (
        <div>
          <p className="mb-2 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <Spinner /> The Virtual game master is imagining battles…
          </p>
          <ul aria-hidden className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="relative h-56 overflow-hidden rounded-3xl bg-slate-200/70 dark:bg-slate-800/60">
                <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/5" />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ideas.map((idea, i) => (
            <IdeaCard key={`${data?.generatedAt}-${i}`} idea={idea} index={i} onFight={onFight} onAsk={onAsk} />
          ))}
        </ul>
      )}
    </section>
  )
}
