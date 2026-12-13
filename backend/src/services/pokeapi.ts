import { HttpError } from '../errors'
import { createLimiter } from '../lib/async'
import type { DamageRelation, Evolution, LearnedMove, Pokemon, Resistance, TypeOffense } from '../types'

const POKEAPI_URL = 'https://pokeapi.co/api/v2'
const REQUEST_TIMEOUT_MS = 15_000

export interface NamedResource {
	name: string
	url: string
}

export interface ApiPokemon {
	id: number
	name: string
	sprites: {
		front_default: string | null
		other: { 'official-artwork': { front_default: string | null } }
	}
	stats: { base_stat: number, stat: NamedResource }[]
	types: { slot: number, type: NamedResource }[]
	abilities: { ability: NamedResource, is_hidden: boolean }[]
	species: NamedResource
	/** Decimetres */
	height: number
	/** Hectograms */
	weight: number
	moves: {
		move: NamedResource
		version_group_details: { move_learn_method: NamedResource, level_learned_at: number }[]
	}[]
}

interface ApiType {
	name: string
	damage_relations: {
		double_damage_from: NamedResource[]
		half_damage_from: NamedResource[]
		no_damage_from: NamedResource[]
		double_damage_to: NamedResource[]
		half_damage_to: NamedResource[]
		no_damage_to: NamedResource[]
	}
	sprites: { 'generation-viii': { 'sword-shield': { name_icon: string | null } } }
}

interface ApiSpecies {
	name: string
	generation: NamedResource
	evolves_from_species: NamedResource | null
	evolution_chain: { url: string } | null
	is_legendary: boolean
	is_mythical: boolean
	genera: { genus: string, language: NamedResource }[]
	flavor_text_entries: { flavor_text: string, language: NamedResource }[]
}

interface ApiMove {
	name: string
	power: number | null
	accuracy: number | null
	type: NamedResource
	damage_class: NamedResource
}

/** Everything the import stores for one Pokémon. Moves are kept apart, so the Pokédex list stays light. */
export interface PokedexEntry {
	pokemon: Pokemon
	moves: LearnedMove[]
}

interface ApiChainLink {
	species: NamedResource
	evolves_to: ApiChainLink[]
}

interface ApiEvolutionChain {
	chain: ApiChainLink
}

/** Error from PokeAPI itself, kept apart so the import job knows what is worth retrying */
export class PokeApiError extends Error {
	constructor(public readonly status: number, url: string) {
		super(`PokeAPI answered ${status} for ${url}`)
	}
}

/* ------------------------------- HTTP access ------------------------------ */

// Never more than 16 requests in flight towards PokeAPI, whoever asks
const limit = createLimiter(16)

export function getJson<T>(url: string): Promise<T> {
	return limit(async () => {
		const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
		if (!response.ok) throw new PokeApiError(response.status, url)
		return response.json() as Promise<T>
	})
}

/**
 * Cached version of `getJson` for small resources shared by many Pokémon (types, evolution chains, moves).
 * The promise is cached, so 50 Pokémon asking for the `water` type at once trigger a single request.
 */
const sharedCache = new Map<string, Promise<unknown>>()

export function getShared<T>(url: string): Promise<T> {
	let cached = sharedCache.get(url)
	if (!cached) {
		cached = getJson<T>(url)
		// Do not keep failures: the next call tries again
		cached.catch(() => sharedCache.delete(url))
		sharedCache.set(url, cached)
	}
	return cached as Promise<T>
}

/* --------------------------------- Mapping -------------------------------- */

const ATTACKING_TYPES = [
	'normal', 'fire', 'water', 'electric', 'grass', 'ice',
	'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug',
	'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'
]

const DAMAGE_RELATIONS: Record<number, DamageRelation> = {
	0: 'immune',
	0.25: 'twice_resistant',
	0.5: 'resistant',
	1: 'neutral',
	2: 'vulnerable',
	4: 'twice_vulnerable'
}

/** Extract the trailing id from a PokeAPI resource url (e.g. .../generation/1/) */
const idFromUrl = (url: string): number => Number(url.split('/').filter(Boolean).pop())

const baseStat = (pokemon: ApiPokemon, name: string): number =>
	pokemon.stats.find(s => s.stat.name === name)?.base_stat ?? 0

const computeResistances = (types: ApiType[]): Resistance[] =>
	ATTACKING_TYPES.map(attacker => {
		const damage_multiplier = types.reduce((multiplier, { damage_relations: relations }) => {
			if (relations.no_damage_from.some(t => t.name === attacker)) return 0
			if (relations.double_damage_from.some(t => t.name === attacker)) return multiplier * 2
			if (relations.half_damage_from.some(t => t.name === attacker)) return multiplier * 0.5
			return multiplier
		}, 1)

		return { name: attacker, damage_multiplier, damage_relation: DAMAGE_RELATIONS[damage_multiplier] }
	})

const names = (resources: NamedResource[]) => resources.map(resource => resource.name)

const toTypeOffense = (type: ApiType): TypeOffense => ({
	type: type.name,
	superEffective: names(type.damage_relations.double_damage_to),
	notVeryEffective: names(type.damage_relations.half_damage_to),
	noEffect: names(type.damage_relations.no_damage_to)
})

/** Pokédex texts keep the line breaks of the original games, and soft hyphens where a word was split */
const cleanText = (text: string) => text.replace(/\u00ad\s*/g, '').replace(/\s+/g, ' ').trim()

const english = <T extends { language: NamedResource }>(entries: T[]): T | undefined =>
	entries.filter(entry => entry.language.name === 'en').at(-1)

/** Moves learned by levelling up, with their details (shared and cached: many Pokémon learn the same moves) */
async function fetchLevelUpMoves(pokemon: ApiPokemon): Promise<LearnedMove[]> {
	const levelUp = pokemon.moves
		.map(({ move, version_group_details: details }) => ({
			url: move.url,
			// Details are ordered by game version: the last one is the most recent
			level: details.filter(d => d.move_learn_method.name === 'level-up').at(-1)?.level_learned_at
		}))
		.filter((move): move is { url: string, level: number } => move.level !== undefined)

	const moves = await Promise.all(levelUp.map(async ({ url, level }): Promise<LearnedMove> => {
		const move = await getShared<ApiMove>(url)
		const damageClass = move.damage_class.name
		return {
			name: move.name,
			type: move.type.name,
			power: move.power,
			accuracy: move.accuracy,
			damageClass: damageClass === 'physical' || damageClass === 'special' ? damageClass : 'status',
			level
		}
	}))
	return moves.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
}

const findChainLink = (link: ApiChainLink, speciesName: string): ApiChainLink | undefined =>
	link.species.name === speciesName
		? link
		: link.evolves_to.map(child => findChainLink(child, speciesName)).find(Boolean)

/** Raw PokeAPI Pokémon (large payload, never cached) */
export async function fetchApiPokemon(id: number): Promise<ApiPokemon> {
	try {
		return await getJson<ApiPokemon>(`${POKEAPI_URL}/pokemon/${id}`)
	} catch (error) {
		if (error instanceof PokeApiError && error.status === 404) throw new HttpError(404, `Pokémon ${id} not found`)
		throw error
	}
}

/**
 * Fetch a pokemon from PokeAPI and adapt it to the legacy pokebuildapi `Pokemon` shape,
 * plus a few more fields (description, abilities...) and its level-up moves
 */
export async function fetchPokemon(id: number): Promise<PokedexEntry> {
	const pokemon = await fetchApiPokemon(id)

	const [types, species, moves] = await Promise.all([
		Promise.all(
			[...pokemon.types]
				.sort((a, b) => a.slot - b.slot)
				.map(({ type }) => getShared<ApiType>(type.url))
		),
		getJson<ApiSpecies>(pokemon.species.url),
		fetchLevelUpMoves(pokemon)
	])

	const evolutionChain = species.evolution_chain
		? await getShared<ApiEvolutionChain>(species.evolution_chain.url)
		: null

	const apiEvolutions: Evolution[] = (evolutionChain ? findChainLink(evolutionChain.chain, species.name)?.evolves_to ?? [] : [])
		.map(({ species: evolution }) => ({ name: evolution.name, pokedexId: idFromUrl(evolution.url) }))

	const apiResistances = computeResistances(types)
	const firstAbility = pokemon.abilities[0]?.ability

	const entry: Pokemon = {
		id: pokemon.id,
		pokedexId: pokemon.id,
		name: pokemon.name,
		image: pokemon.sprites.other['official-artwork'].front_default ?? '',
		sprite: pokemon.sprites.front_default ?? '',
		slug: pokemon.name,
		stats: {
			HP: baseStat(pokemon, 'hp'),
			attack: baseStat(pokemon, 'attack'),
			defense: baseStat(pokemon, 'defense'),
			special_attack: baseStat(pokemon, 'special-attack'),
			special_defense: baseStat(pokemon, 'special-defense'),
			speed: baseStat(pokemon, 'speed')
		},
		apiTypes: types.map(type => ({
			name: type.name,
			image: type.sprites['generation-viii']['sword-shield'].name_icon ?? ''
		})),
		apiGeneration: idFromUrl(species.generation.url),
		apiResistances,
		// PokeAPI has no equivalent: best effort with the first ability
		resistanceModifyingAbilitiesForApi: { name: firstAbility?.name ?? '', slug: firstAbility?.name ?? '' },
		apiEvolutions,
		apiPreEvolution: species.evolves_from_species?.name ?? 'none',
		// PokeAPI does not compute ability effects on resistances
		apiResistancesWithAbilities: apiResistances,
		genus: english(species.genera)?.genus ?? '',
		description: cleanText(english(species.flavor_text_entries)?.flavor_text ?? ''),
		height: pokemon.height / 10,
		weight: pokemon.weight / 10,
		abilities: pokemon.abilities.map(({ ability, is_hidden }) => ({ name: ability.name, hidden: is_hidden })),
		legendary: species.is_legendary,
		mythical: species.is_mythical,
		typeOffense: types.map(toTypeOffense)
	}
	return { pokemon: entry, moves }
}
