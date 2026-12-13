import { displayName, readableTextColor, typeColor } from '../../lib/pokemon'
import type { Battle, MoveChoices, Side } from '../../types'

/** The 4 moves of each active fighter, with the one the Virtual game master just picked highlighted */
export function MovesPanel({ battle, choices }: { battle: Battle, choices: MoveChoices | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(['red', 'blue'] as Side[]).map((side) => {
        const team = battle.teams[side]
        const fighter = team.fighters[team.active]
        return (
          <div key={side} className={`rounded-2xl border bg-slate-900/60 p-3 ${side === 'red' ? 'border-rose-500/30' : 'border-sky-500/30'}`}>
            <p className="mb-2 text-xs font-semibold text-slate-400">
              <span className={side === 'red' ? 'text-rose-400' : 'text-sky-400'}>{displayName(fighter.name)}</span> moves
            </p>
            <ul className="grid grid-cols-2 gap-1.5">
              {fighter.moves.map((move) => {
                const picked = choices?.[side] === move.name
                const color = typeColor(move.type)
                return (
                  <li
                    key={move.name}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                      picked ? 'scale-[1.03] shadow-lg ring-2 ring-white/80' : 'opacity-80'
                    }`}
                    style={{ backgroundColor: color, color: readableTextColor(color) }}
                  >
                    <span className="truncate">{displayName(move.name)}</span>
                    <span className="ml-1 opacity-75">{move.power}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
