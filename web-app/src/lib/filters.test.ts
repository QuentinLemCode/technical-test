import { describe, expect, it } from 'vitest'
import type { Pokemon } from '../types'
import { filterPokemons } from './filters'

const pokemon = (id: number, name: string, types: string[]) =>
  ({ id, name, apiTypes: types.map((type) => ({ name: type, image: '' })) }) as Pokemon

const pokemons = [
  pokemon(6, 'charizard', ['fire', 'flying']),
  pokemon(9, 'blastoise', ['water']),
  pokemon(122, 'mr-mime', ['psychic', 'fairy']),
]

const names = (result: Pokemon[]) => result.map((p) => p.name)

describe('filterPokemons', () => {
  it('returns everything without filters', () => {
    expect(filterPokemons(pokemons, { search: '', types: [] })).toHaveLength(3)
  })

  it('searches names without caring about case or dashes', () => {
    expect(names(filterPokemons(pokemons, { search: 'CHAR', types: [] }))).toEqual(['charizard'])
    expect(names(filterPokemons(pokemons, { search: 'mr mime', types: [] }))).toEqual(['mr-mime'])
  })

  it('finds a Pokémon by its number', () => {
    expect(names(filterPokemons(pokemons, { search: '#009', types: [] }))).toEqual(['blastoise'])
  })

  it('keeps Pokémon having any of the selected types', () => {
    expect(names(filterPokemons(pokemons, { search: '', types: ['water', 'flying'] }))).toEqual(['charizard', 'blastoise'])
  })

  it('combines search and types', () => {
    expect(filterPokemons(pokemons, { search: 'blast', types: ['fire'] })).toEqual([])
  })
})
