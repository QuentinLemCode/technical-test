import { useCallback, useDeferredValue, useMemo, useState } from 'react'
import { filterPokemons } from '../lib/filters'
import type { Pokemon } from '../types'

export function usePokemonFilters(pokemons: Pokemon[]) {
  const [search, setSearch] = useState('')
  const [types, setTypes] = useState<string[]>([])

  // Typing stays instant: React filters the 898 cards in the background with the deferred value
  const deferredSearch = useDeferredValue(search)

  const filtered = useMemo(
    () => filterPokemons(pokemons, { search: deferredSearch, types }),
    [pokemons, deferredSearch, types],
  )

  const toggleType = useCallback((type: string) => {
    setTypes((current) => (current.includes(type) ? current.filter((t) => t !== type) : [...current, type]))
  }, [])

  const clear = useCallback(() => {
    setSearch('')
    setTypes([])
  }, [])

  return { search, setSearch, types, toggleType, clear, filtered, isFiltering: search !== '' || types.length > 0 }
}
