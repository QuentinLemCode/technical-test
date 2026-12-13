import { memo } from 'react'
import { HiOutlineArrowDownTray } from 'react-icons/hi2'
import { api } from '../../api/client'
import { displayName, pokedexNumber } from '../../lib/pokemon'
import { TypeBadge } from '../ui/TypeBadge'
import { TeamButtons, type TeamButtonsProps } from './TeamButtons'

type PokemonRowProps = Omit<TeamButtonsProps, 'layout'>

/** Same columns for the header and the rows. Stats are hidden on small screens. */
export const ROW_COLUMNS =
  'grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 md:grid-cols-[3.5rem_minmax(9rem,1.4fr)_9rem_repeat(4,minmax(3.5rem,1fr))_3.5rem_auto]'

function StatCell({ value }: { value: number }) {
  const color = value < 60 ? '#f97316' : value < 90 ? '#eab308' : value < 120 ? '#22c55e' : '#06b6d4'
  return (
    <div className="hidden md:block">
      <span className="text-sm font-semibold tabular-nums">{value}</span>
      <div className="mt-1 h-1 rounded-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, (value / 160) * 100)}%`, backgroundColor: color }} />
      </div>
    </div>
  )
}

function PokemonRowComponent(props: PokemonRowProps) {
  const { pokemon, inRed, inBlue } = props
  const name = displayName(pokemon.name)
  const { HP, attack, defense, speed } = pokemon.stats
  const total = Object.values(pokemon.stats).reduce((sum, value) => sum + value, 0)
  const accent = inRed && inBlue ? 'border-l-fuchsia-500' : inRed ? 'border-l-rose-500' : inBlue ? 'border-l-sky-500' : 'border-l-transparent'

  return (
    <li
      className={`content-auto-row ${ROW_COLUMNS} rounded-2xl border border-l-4 border-slate-200/70 bg-white px-3 py-2 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900 ${accent}`}
    >
      <img src={pokemon.image || pokemon.sprite} alt="" loading="lazy" decoding="async" width={56} height={56} className="h-11 w-11 object-contain drop-shadow md:h-12 md:w-12" />

      <div className="min-w-0">
        <p className="truncate font-display font-semibold">
          {name} <span className="ml-1 font-mono text-xs font-normal text-slate-400">{pokedexNumber(pokemon.id)}</span>
        </p>
        {/* Mobile: types and key stats under the name */}
        <div className="mt-0.5 flex flex-wrap items-center gap-1 md:hidden">
          {pokemon.apiTypes.map((type) => (
            <TypeBadge key={type.name} type={type.name} size="xs" />
          ))}
          <span className="ml-1 text-[11px] tabular-nums text-slate-500">
            HP {HP} · ATK {attack} · DEF {defense} · SPD {speed}
          </span>
        </div>
      </div>

      <div className="hidden gap-1 md:flex">
        {pokemon.apiTypes.map((type) => (
          <TypeBadge key={type.name} type={type.name} size="xs" />
        ))}
      </div>
      <StatCell value={HP} />
      <StatCell value={attack} />
      <StatCell value={defense} />
      <StatCell value={speed} />
      <span className="hidden text-sm font-bold tabular-nums text-slate-500 md:block">{total}</span>

      <div className="flex items-center gap-1">
        <TeamButtons {...props} layout="compact" />
        <a
          href={api.markdownUrl(pokemon.id)}
          download
          title={`Download ${name} as Markdown`}
          aria-label={`Download ${name} as Markdown`}
          className="hidden rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-500 dark:hover:bg-slate-800 sm:block"
        >
          <HiOutlineArrowDownTray className="h-4 w-4" />
        </a>
      </div>
    </li>
  )
}

export const PokemonRow = memo(PokemonRowComponent)
