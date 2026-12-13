import { z } from 'zod'
import { HttpError } from '../errors'
import type { BattleSuggestion, Pokemon, SuggestionsResponse } from '../types'
import { chatbot, readAll } from './chatbot'
import { listPokemons } from './pokedex'
import { extractJson, suggestionsPrompt } from './prompts'

/**
 * Battle ideas shown at the top of the Pokédex, written by the Virtual game master.
 *
 * The answer is untrusted, like every LLM answer: the JSON is validated, and each Pokémon name
 * must match a Pokémon of the Pokédex. Battles that do not are dropped.
 * The result is cached for a while, so reloading the page does not cost an LLM call.
 */

const COUNT = 4
const POOL_SIZE = 14
const CACHE_TTL_MS = 15 * 60_000

/** A random theme for each generation, so "new ideas" really gives new ideas */
const THEMES = [
	'classic rivalries',
	'type advantage traps',
	'legendary clashes',
	'underdogs that could win',
	'starter Pokémon showdowns',
	'speed against bulk',
	'fan favourites from every generation',
	'unusual type combinations'
]

const SuggestionsSchema = z.object({
	battles: z.array(z.object({
		title: z.string(),
		why: z.string(),
		red: z.array(z.string()),
		blue: z.array(z.string())
	}))
})

/** "Mr. Mime" / "mr-mime" → "mrmime", "Flabébé" → "flabebe" */
const normalize = (name: string) => name.normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g, '')

/**
 * Finds a Pokémon id from a name written by the LLM.
 * Some Pokémon are stored with their form ("deoxys-normal"), so a unique prefix match is accepted too.
 */
export function createNameResolver(pokemons: { id: number, name: string }[]) {
	const entries = pokemons.map(pokemon => ({ id: pokemon.id, key: normalize(pokemon.name) }))
	const exact = new Map(entries.map(entry => [entry.key, entry.id]))

	return (name: string): number | null => {
		const key = normalize(name)
		if (!key) return null
		if (exact.has(key)) return exact.get(key)!
		const candidates = entries.filter(entry => entry.key.startsWith(key))
		return candidates.length === 1 ? candidates[0].id : null
	}
}

/** Validates the answer and keeps only the battles whose Pokémon all exist */
export function parseSuggestions(answer: string, resolve: (name: string) => number | null): BattleSuggestion[] {
	const parsed = SuggestionsSchema.safeParse(extractJson(answer))
	if (!parsed.success) return []

	const toTeam = (names: string[]) => {
		const ids = names.map(resolve)
		if (ids.length < 1 || ids.length > 3 || ids.includes(null)) return null
		return [...new Set(ids as number[])]
	}

	return parsed.data.battles
		.map(battle => ({
			title: battle.title.trim().slice(0, 60),
			why: battle.why.trim().slice(0, 240),
			red: toTeam(battle.red),
			blue: toTeam(battle.blue)
		}))
		.filter((battle): battle is BattleSuggestion => battle.red !== null && battle.blue !== null && battle.title !== '')
		.slice(0, COUNT)
}

const baseStatTotal = (pokemon: Pokemon) => Object.values(pokemon.stats).reduce((sum, value) => sum + value, 0)

/**
 * A random pool of strong, fully evolved Pokémon (no evolution left, base stat total of 450 or more),
 * so each generation brings different and battle-worthy fighters.
 */
export function pickPool(pokemons: Pokemon[], size: number, random = Math.random): Pokemon[] {
	const candidates = pokemons.filter(p => p.apiEvolutions.length === 0 && baseStatTotal(p) >= 450)
	for (let i = candidates.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1))
		;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
	}
	return candidates.slice(0, size)
}

let cache: SuggestionsResponse | null = null
let cachedAt = 0
let pending: Promise<SuggestionsResponse> | null = null

async function generate(): Promise<SuggestionsResponse> {
	const theme = THEMES[Math.floor(Math.random() * THEMES.length)]
	const pokemons = await listPokemons()
	const pool = pickPool(pokemons, POOL_SIZE)
	const answer = await chatbot.ask(suggestionsPrompt(theme, COUNT, pool))
	const suggestions = parseSuggestions(await readAll(answer.stream), createNameResolver(pokemons))
	if (suggestions.length === 0) {
		throw new HttpError(502, 'The Virtual game master did not suggest any usable battle, try again')
	}
	return { suggestions, generatedAt: new Date().toISOString() }
}

/** Cached suggestions, or new ones when `fresh` is set. Concurrent callers share one generation. */
export async function getBattleSuggestions({ fresh = false } = {}): Promise<SuggestionsResponse> {
	if (!fresh && cache && Date.now() - cachedAt < CACHE_TTL_MS) return cache

	pending ??= generate()
		.then(result => {
			cache = result
			cachedAt = Date.now()
			return result
		})
		.finally(() => {
			pending = null
		})
	return pending
}
