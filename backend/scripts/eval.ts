/**
 * Accuracy check of the Virtual game master: questions whose answer we know from the Pokédex.
 *
 *   npm run eval                    10 questions, asked twice: raw, then with the Pokédex facts
 *   npm run eval -- --count 20 --seed 7
 *
 * Each question is asked in a new session and requires a short answer (a multiplier or a number),
 * so it can be checked automatically. Uses the configured chatbot: the live one when
 * VIRTUALBRAIN_API_KEY is set (each question costs a call), the demo otherwise.
 */
import { parseArgs } from 'node:util'
import { db } from '../src/db/database'
import { displayName } from '../src/lib/format'
import { chatbot, readAll } from '../src/services/chatbot'
import { createPokemonFinder, groundQuestion } from '../src/services/chatFacts'
import { listPokemons } from '../src/services/pokedex'
import type { Pokemon, StatBlock } from '../src/types'

interface Question {
	text: string
	expected: number
}

const STATS: [keyof StatBlock, string][] = [
	['HP', 'HP'], ['attack', 'Attack'], ['defense', 'Defense'],
	['special_attack', 'Special Attack'], ['special_defense', 'Special Defense'], ['speed', 'Speed']
]

/** Small seeded random generator (mulberry32), so two runs ask the same questions */
function seededRandom(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}

function makeQuestions(pokemons: Pokemon[], count: number, random: () => number): Question[] {
	const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)]

	return Array.from({ length: count }, (_, i) => {
		const pokemon = pick(pokemons)
		const name = displayName(pokemon.name)

		if (i % 2 === 0) {
			// Mostly interesting multipliers: ×1 is the easy guess
			const special = pokemon.apiResistances.filter(r => r.damage_multiplier !== 1)
			const resistance = special.length && random() < 0.75 ? pick(special) : pick(pokemon.apiResistances)
			return {
				text: `What is the damage multiplier of a ${displayName(resistance.name)}-type move against ${name}? ` +
					'Answer with only the multiplier, for example ×2 or ×0.5.',
				expected: resistance.damage_multiplier
			}
		}
		const [stat, label] = pick(STATS)
		return { text: `What is the base ${label} stat of ${name}? Answer with only the number.`, expected: pokemon.stats[stat] }
	})
}

/** "×½", "x0.5", "1/2", "**0.5**", "It takes ×2 damage" → the first number */
export function readNumber(answer: string): number | null {
	const text = answer.replace(/½/g, '0.5').replace(/¼/g, '0.25').replace(/(\d+)\s*\/\s*(\d+)/g, (_, a, b) => String(Number(a) / Number(b)))
	const match = text.match(/\d+(\.\d+)?/)
	return match ? Number(match[0]) : null
}

async function main() {
	const { values } = parseArgs({ options: { count: { type: 'string', default: '10' }, seed: { type: 'string', default: '42' } } })
	const pokemons = await listPokemons()
	if (pokemons.length === 0) throw new Error('The Pokédex is empty: start the backend once to import it')

	const questions = makeQuestions(pokemons, Number(values.count), seededRandom(Number(values.seed)))
	const findPokemons = createPokemonFinder(pokemons)
	console.log(`Chatbot: ${chatbot.mode}, ${questions.length} questions, seed ${values.seed}\n`)

	for (const mode of ['raw', 'grounded'] as const) {
		let correct = 0
		for (const question of questions) {
			const query = mode === 'grounded' ? groundQuestion(question.text, findPokemons).query : question.text
			const answer = (await readAll((await chatbot.ask(query)).stream)).trim()
			const ok = readNumber(answer) === question.expected
			if (ok) correct++
			else console.log(`  ✗ [${mode}] ${question.text.split('?')[0]}? expected ${question.expected}, got "${answer.slice(0, 80)}"`)
		}
		console.log(`${mode.padEnd(8)} ${correct}/${questions.length} correct (${Math.round(100 * correct / questions.length)}%)\n`)
	}
	await db().close()
}

if (require.main === module) {
	main().catch(error => {
		console.error(error)
		process.exit(1)
	})
}
