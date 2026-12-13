import { displayName } from '../lib/format'
import type { Pokemon } from '../types'

/**
 * Grounding for the chat: the Pokédex facts the question needs, computed by the code.
 *
 * The chatbot's knowledge base does not always retrieve the right documents, and the model
 * sometimes trusts its memory over them (e.g. "Corviknight is immune to Psychic", it only resists it).
 * So before sending a question, we find the Pokémon it names and append exact facts about them,
 * including the type multipliers between them. Same rule as the battles: the code computes,
 * the LLM explains.
 */

const MAX_POKEMONS = 4

/** "Mr. Mime" → "mr mime", "Farfetch'd" → "farfetchd", "Flabébé" → "flabebe" */
export function normalizeText(text: string): string {
	return text
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/['’.]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

/**
 * Finds the Pokémon named in a text, in order of appearance.
 * Pokémon stored with a form ("deoxys-normal", "mimikyu-disguised") also match their first word,
 * when that word is long enough and belongs to a single Pokémon ("tapu" or "nidoran" do not).
 */
export function createPokemonFinder(pokemons: Pokemon[]) {
	const firstWords = new Map<string, number>()
	for (const pokemon of pokemons) {
		const first = pokemon.name.split('-')[0]
		firstWords.set(first, (firstWords.get(first) ?? 0) + 1)
	}

	const aliases = pokemons.flatMap(pokemon => {
		const full = normalizeText(pokemon.name.replace(/-/g, ' '))
		const first = pokemon.name.split('-')[0]
		const short = pokemon.name.includes('-') && first.length >= 4 && firstWords.get(first) === 1 ? [first] : []
		return [full, ...short].map(alias => ({ alias, pokemon }))
	})

	return (text: string): Pokemon[] => {
		const padded = ` ${normalizeText(text)} `
		const found = aliases
			.map(({ alias, pokemon }) => ({ pokemon, index: padded.indexOf(` ${alias} `) }))
			.filter(match => match.index !== -1)
			.sort((a, b) => a.index - b.index)
		return [...new Map(found.map(match => [match.pokemon.id, match.pokemon])).values()].slice(0, MAX_POKEMONS)
	}
}

const MULTIPLIERS: [multiplier: number, label: string][] = [[4, '×4'], [2, '×2'], [0.5, '×½'], [0.25, '×¼'], [0, '×0']]

const formatMultiplier = (multiplier: number) => MULTIPLIERS.find(([m]) => m === multiplier)?.[1] ?? `×${multiplier}`

const names = (items: string[]) => items.map(displayName).join(', ')

function describePokemon(pokemon: Pokemon): string {
	const { HP, attack, defense, special_attack, special_defense, speed } = pokemon.stats
	const types = pokemon.apiTypes.map(type => displayName(type.name)).join('/')
	const damageTaken = MULTIPLIERS
		.map(([multiplier, label]) => {
			const attacking = pokemon.apiResistances.filter(r => r.damage_multiplier === multiplier).map(r => r.name)
			return attacking.length ? `${label} from ${names(attacking)}` : null
		})
		.filter(Boolean)
		.join('; ')
	return `- ${displayName(pokemon.name)}: ${types}. Base stats: HP ${HP}, Attack ${attack}, Defense ${defense}, ` +
		`Sp. Atk ${special_attack}, Sp. Def ${special_defense}, Speed ${speed}. ` +
		`Damage taken: ${damageTaken || 'normal (×1) from every type'}; ×1 from the other types.`
}

/** "Corviknight's Flying moves deal ×2 to Orbeetle, its Steel moves ×1." */
function describeMatchup(attacker: Pokemon, defender: Pokemon): string {
	const multipliers = attacker.apiTypes.map(type => {
		const multiplier = defender.apiResistances.find(r => r.name === type.name)?.damage_multiplier ?? 1
		return `${displayName(type.name)} moves ${formatMultiplier(multiplier)}`
	})
	return `- ${displayName(attacker.name)} attacking ${displayName(defender.name)}: ${multipliers.join(', ')}.`
}

/** The facts block appended to a question, or `null` when the question names no Pokémon */
export function factsFor(pokemons: Pokemon[]): string | null {
	if (pokemons.length === 0) return null

	const matchups = pokemons.flatMap(attacker =>
		pokemons.filter(defender => defender.id !== attacker.id).map(defender => describeMatchup(attacker, defender)))

	return [
		'---',
		'Facts from the PokeBattle Pokédex, computed by the app. They are exact: trust them over your memory.',
		...pokemons.map(describePokemon),
		...(matchups.length ? ['Damage multipliers of their own-type moves against each other:', ...matchups] : []),
		'Answer the question above. Do not mention this facts block.'
	].join('\n')
}

/** The question as sent to VirtualBrain, and the Pokémon it was grounded with */
export function groundQuestion(question: string, findPokemons: (text: string) => Pokemon[]) {
	const pokemons = findPokemons(question)
	const facts = factsFor(pokemons)
	return { query: facts ? `${question}\n\n${facts}` : question, pokemons }
}
