import { describe, expect, it } from 'vitest'
import { createPokemonFinder, factsFor, groundQuestion } from '../src/services/chatFacts'
import { makePokemon } from './fixtures'

const corviknight = makePokemon({ id: 823, name: 'corviknight', types: ['flying', 'steel'], weaknesses: { fire: 2, electric: 2, grass: 0.25, ground: 0 } })
const orbeetle = makePokemon({ id: 826, name: 'orbeetle', types: ['bug', 'psychic'], weaknesses: { fire: 2, rock: 2 } })
// The fixture only lists a few attacking types: add Flying
orbeetle.apiResistances.push({ name: 'flying', damage_multiplier: 2, damage_relation: 'vulnerable' })
const pokemons = [
	corviknight,
	orbeetle,
	makePokemon({ id: 122, name: 'mr-mime' }),
	makePokemon({ id: 83, name: 'farfetchd' }),
	makePokemon({ id: 778, name: 'mimikyu-disguised' }),
	makePokemon({ id: 785, name: 'tapu-koko' }),
	makePokemon({ id: 786, name: 'tapu-lele' })
]
const find = createPokemonFinder(pokemons)

describe('createPokemonFinder', () => {
	it('finds the Pokémon named in a question, in order', () => {
		expect(find('What happens if Orbeetle fights CORVIKNIGHT?').map(p => p.name)).toEqual(['orbeetle', 'corviknight'])
	})

	it('handles punctuation, apostrophes and forms', () => {
		expect(find("Is Mr. Mime faster than Farfetch'd or Mimikyu?").map(p => p.name)).toEqual(['mr-mime', 'farfetchd', 'mimikyu-disguised'])
		expect(find('Tapu Koko vs Tapu Lele').map(p => p.name)).toEqual(['tapu-koko', 'tapu-lele'])
	})

	it('ignores partial words and ambiguous first words', () => {
		expect(find('Orbeetles are cool, and what about Tapu?')).toEqual([])
	})
})

describe('factsFor', () => {
	it('gives the exact multipliers between the Pokémon', () => {
		const facts = factsFor([orbeetle, corviknight])!
		expect(facts).toContain('- Corviknight: Flying/Steel.')
		expect(facts).toContain('×¼ from Grass')
		expect(facts).toContain('- Orbeetle attacking Corviknight: Bug moves ×1, Psychic moves ×1.')
		expect(facts).toContain('- Corviknight attacking Orbeetle: Flying moves ×2, Steel moves ×1.')
	})

	it('leaves a question without Pokémon untouched', () => {
		expect(groundQuestion('Which type is the best?', find)).toEqual({ query: 'Which type is the best?', pokemons: [] })
	})
})

describe('eval readNumber', async () => {
	const { readNumber } = await import('../scripts/eval')
	it.each([['×½', 0.5], ['x0.25', 0.25], ['**×2**', 2], ['1/4', 0.25], ['It is 105.', 105], ['×0', 0], ['no idea', null]])('%s → %s', (answer, expected) => {
		expect(readNumber(answer)).toBe(expected)
	})
})
