import { POKEMON_COUNT } from '../config'
import { pokemonRepository } from '../db/pokemonRepository'
import { HttpError } from '../errors'
import type { LearnedMove, Pokemon } from '../types'
import { fetchPokemon, type PokedexEntry } from './pokeapi'

export function assertPokemonId(id: number): void {
	if (!Number.isInteger(id) || id < 1 || id > POKEMON_COUNT) {
		throw new HttpError(400, `Pokémon id must be an integer between 1 and ${POKEMON_COUNT}`)
	}
}

/**
 * Read a Pokémon from the database, or fetch and store it if the import has not reached it yet.
 * This is why nothing has to wait for the full import.
 */
export async function getPokemon(id: number): Promise<Pokemon> {
	assertPokemonId(id)

	const stored = await pokemonRepository.findById(id)
	if (stored) return stored
	return (await fetchAndStore(id)).pokemon
}

/** Moves the Pokémon learns by levelling up, same principle as `getPokemon` */
export async function getMoves(id: number): Promise<LearnedMove[]> {
	assertPokemonId(id)
	return (await pokemonRepository.findMoves(id)) ?? (await fetchAndStore(id)).moves
}

async function fetchAndStore(id: number): Promise<PokedexEntry> {
	const entry = await fetchPokemon(id)
	await pokemonRepository.save(entry)
	return entry
}

const LIST_CACHE_MS = 10 * 60_000
let listCache: { pokemons: Pokemon[], at: number } | null = null

/**
 * Every stored Pokémon. Once the Pokédex is complete, the list is kept in memory for a while:
 * it only changes when the import runs again, and the chat needs it for every message.
 */
export async function listPokemons(): Promise<Pokemon[]> {
	if (listCache && Date.now() - listCache.at < LIST_CACHE_MS) return listCache.pokemons

	const pokemons = await pokemonRepository.findAll()
	listCache = pokemons.length === POKEMON_COUNT ? { pokemons, at: Date.now() } : null
	return pokemons
}
