import type { Pokemon } from '../types'

export interface PokemonFilters {
  search: string
  /** Selected types: a Pokémon matches if it has at least one of them */
  types: string[]
}

/** Pure, so it is trivial to test: name or number search (case insensitive) + type filter */
export function filterPokemons(pokemons: Pokemon[], { search, types }: PokemonFilters): Pokemon[] {
  const query = search.trim().toLowerCase().replace(/^#/, '')

  return pokemons.filter((pokemon) => {
    const matchesSearch =
      !query ||
      pokemon.name.replace(/-/g, ' ').includes(query.replace(/-/g, ' ')) ||
      String(pokemon.id) === query.replace(/^0+/, '')
    const pokemonTypes = pokemon.apiTypes.map((type) => type.name)
    return matchesSearch && (types.length === 0 || types.some((type) => pokemonTypes.includes(type)))
  })
}
