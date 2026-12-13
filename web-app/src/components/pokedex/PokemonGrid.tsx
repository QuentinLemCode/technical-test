import type { Pokemon, Side } from '../../types'
import { PokemonCard } from './PokemonCard'
import { PokemonRow, ROW_COLUMNS } from './PokemonRow'

export type ViewMode = 'grid' | 'list'

export interface PokemonCollectionProps {
  pokemons: Pokemon[]
  selection: Record<Side, Set<number>>
  full: Record<Side, boolean>
  onToggle: (side: Side, pokemon: Pokemon) => void
}

const GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

/** Props shared by a card and a row: each one only re-renders when its own selection changes */
const itemProps = (pokemon: Pokemon, { selection, full, onToggle }: Omit<PokemonCollectionProps, 'pokemons'>) => ({
  pokemon,
  inRed: selection.red.has(pokemon.id),
  inBlue: selection.blue.has(pokemon.id),
  redFull: full.red,
  blueFull: full.blue,
  onToggle,
})

export function PokemonGrid({ pokemons, ...rest }: PokemonCollectionProps) {
  return (
    <div className={GRID}>
      {pokemons.map((pokemon) => (
        <PokemonCard key={pokemon.id} {...itemProps(pokemon, rest)} />
      ))}
    </div>
  )
}

export function PokemonList({ pokemons, ...rest }: PokemonCollectionProps) {
  return (
    <div>
      <div className={`${ROW_COLUMNS} mb-2 hidden px-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400 md:grid`} aria-hidden>
        <span />
        <span>Name</span>
        <span>Types</span>
        <span>HP</span>
        <span>Attack</span>
        <span>Defense</span>
        <span>Speed</span>
        <span>Total</span>
        <span className="text-right">Teams</span>
      </div>
      <ul className="space-y-2">
        {pokemons.map((pokemon) => (
          <PokemonRow key={pokemon.id} {...itemProps(pokemon, rest)} />
        ))}
      </ul>
    </div>
  )
}

export function PokemonSkeleton({ view, count = 12 }: { view: ViewMode, count?: number }) {
  return (
    <div className={view === 'grid' ? GRID : 'space-y-2'} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`relative overflow-hidden bg-slate-200/70 dark:bg-slate-800/60 ${view === 'grid' ? 'h-80 rounded-3xl' : 'h-16 rounded-2xl'}`}>
          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/5" />
        </div>
      ))}
    </div>
  )
}
