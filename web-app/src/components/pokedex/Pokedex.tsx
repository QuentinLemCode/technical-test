import { usePokemons } from '../../api/queries'
import { usePersistentState } from '../../hooks/usePersistentState'
import { usePokemonFilters } from '../../hooks/usePokemonFilters'
import type { Pokemon, Side } from '../../types'
import { ErrorPanel } from '../ui/ErrorPanel'
import { ImportBanner } from './ImportBanner'
import { PokemonGrid, PokemonList, PokemonSkeleton, type ViewMode } from './PokemonGrid'
import { Toolbar } from './Toolbar'

interface PokedexProps {
  selection: Record<Side, Set<number>>
  full: Record<Side, boolean>
  onToggle: (side: Side, pokemon: Pokemon) => void
  shortcutEnabled: boolean
}

const NO_POKEMON: Pokemon[] = []
const VIEWS = ['grid', 'list'] as const

export function Pokedex({ selection, full, onToggle, shortcutEnabled }: PokedexProps) {
  const { data, error, isPending, refetch } = usePokemons()
  const pokemons = data?.pokemons ?? NO_POKEMON
  const filters = usePokemonFilters(pokemons)
  const [view, setView] = usePersistentState<ViewMode>('pokebattle-view', 'grid', VIEWS)

  if (error && !data) {
    return <ErrorPanel title="The Pokédex is out of reach" message={error.message} onRetry={() => refetch()} />
  }

  const Collection = view === 'grid' ? PokemonGrid : PokemonList

  return (
    <section aria-label="Pokédex">
      <Toolbar
        search={filters.search}
        onSearch={filters.setSearch}
        types={filters.types}
        onToggleType={filters.toggleType}
        onClear={filters.clear}
        shown={filters.filtered.length}
        total={pokemons.length}
        view={view}
        onViewChange={setView}
        shortcutEnabled={shortcutEnabled}
      />

      {data && <ImportBanner status={data.import} />}

      {isPending || pokemons.length === 0 ? (
        <PokemonSkeleton view={view} />
      ) : filters.filtered.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-5xl">🔍</p>
          <p className="mt-3 font-display text-lg font-semibold">No Pokémon match these filters</p>
          <button onClick={filters.clear} className="mt-2 text-sm font-semibold text-indigo-500 hover:text-indigo-600">
            Reset filters
          </button>
        </div>
      ) : (
        <Collection pokemons={filters.filtered} selection={selection} full={full} onToggle={onToggle} />
      )}
    </section>
  )
}
