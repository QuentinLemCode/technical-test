import { HiXMark } from 'react-icons/hi2'
import { TEAM_SIZE, type TeamsState } from '../../hooks/useTeams'
import { displayName } from '../../lib/pokemon'
import type { Side } from '../../types'

interface TeamTrayProps {
  teams: TeamsState
  canFight: boolean
  onRemove: (side: Side, id: number) => void
  onClear: () => void
  onFight: () => void
}

const SIDE_COLORS: Record<Side, { ring: string, text: string, bg: string }> = {
  red: { ring: 'ring-rose-500', text: 'text-rose-500', bg: 'bg-rose-500/10' },
  blue: { ring: 'ring-sky-500', text: 'text-sky-500', bg: 'bg-sky-500/10' },
}

function TeamSlots({ side, team, onRemove }: { side: Side, team: TeamsState[Side], onRemove: TeamTrayProps['onRemove'] }) {
  const colors = SIDE_COLORS[side]
  return (
    <div className="flex flex-col items-center gap-1">
      <span className={`text-[10px] font-bold uppercase tracking-widest ${colors.text}`}>{side} team</span>
      <ul className="flex gap-1.5 sm:gap-2">
        {Array.from({ length: TEAM_SIZE }, (_, i) => {
          const pokemon = team[i]
          return (
            <li key={pokemon?.id ?? `empty-${i}`}>
              {pokemon ? (
                <button
                  onClick={() => onRemove(side, pokemon.id)}
                  title={`Remove ${displayName(pokemon.name)}`}
                  aria-label={`Remove ${displayName(pokemon.name)} from the ${side} team`}
                  className={`group relative flex h-11 w-11 animate-enter items-center justify-center rounded-full ring-2 sm:h-14 sm:w-14 ${colors.ring} ${colors.bg}`}
                >
                  <img src={pokemon.image || pokemon.sprite} alt="" className="h-9 w-9 object-contain sm:h-12 sm:w-12" />
                  <span className="absolute -right-1 -top-1 hidden rounded-full bg-slate-900 p-0.5 text-white group-hover:block group-focus-visible:block dark:bg-white dark:text-slate-900">
                    <HiXMark className="h-3 w-3" />
                  </span>
                </button>
              ) : (
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-slate-300 dark:border-slate-700 dark:text-slate-600 sm:h-14 sm:w-14">
                  +
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Floating bar showing both teams, always visible at the bottom of the Pokédex */
export function TeamTray({ teams, canFight, onRemove, onClear, onFight }: TeamTrayProps) {
  const empty = teams.red.length + teams.blue.length === 0

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 px-3 sm:bottom-5">
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col items-center gap-2 rounded-[2rem] border border-white/60 bg-white/80 p-2.5 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl dark:border-slate-700/60 dark:bg-slate-900/80 sm:flex-row sm:justify-between sm:gap-4 sm:p-3 sm:pl-5">
        <div className="flex items-center gap-3 sm:gap-4">
          <TeamSlots side="red" team={teams.red} onRemove={onRemove} />
          <span className="font-display text-lg font-black italic text-slate-300 dark:text-slate-600 sm:text-2xl">VS</span>
          <TeamSlots side="blue" team={teams.blue} onRemove={onRemove} />
        </div>

        <div className="flex w-full items-center gap-3 sm:w-auto sm:flex-col sm:items-end sm:gap-1">
          <button
            onClick={onFight}
            disabled={!canFight}
            className="flex-1 rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-4 py-2.5 font-display text-sm font-bold text-white shadow-lg shadow-fuchsia-500/30 transition enabled:hover:scale-105 disabled:cursor-not-allowed disabled:from-slate-300 disabled:via-slate-300 disabled:to-slate-300 disabled:shadow-none dark:disabled:from-slate-700 dark:disabled:via-slate-700 dark:disabled:to-slate-700 sm:px-6 sm:py-3 sm:text-base"
          >
            ⚔️ Fight!
          </button>
          {empty ? (
            <span className="shrink-0 text-[11px] text-slate-400">Add Pokémon to each team</span>
          ) : (
            <button onClick={onClear} className="shrink-0 text-[11px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              Clear teams
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
