import { describe, expect, it } from 'vitest'
import { createNameResolver, parseSuggestions, pickPool } from '../src/services/suggestions'
import { makePokemon } from './fixtures'

const resolve = createNameResolver([
	{ id: 6, name: 'charizard' },
	{ id: 9, name: 'blastoise' },
	{ id: 122, name: 'mr-mime' },
	{ id: 386, name: 'deoxys-normal' },
	{ id: 29, name: 'nidoran-f' },
	{ id: 32, name: 'nidoran-m' },
	{ id: 669, name: 'flabebe' }
])

describe('createNameResolver', () => {
	it.each([
		['Charizard', 6],
		['Mr. Mime', 122],
		['Flabébé', 669],
		['Deoxys', 386] // stored with its form, a unique prefix is enough
	])('finds %s', (name, id) => {
		expect(resolve(name)).toBe(id)
	})

	it('refuses unknown and ambiguous names', () => {
		expect(resolve('Agumon')).toBeNull()
		expect(resolve('Nidoran')).toBeNull() // male or female?
		expect(resolve('')).toBeNull()
	})
})

describe('parseSuggestions', () => {
	it('reads the battles and turns names into ids, even with text around the JSON', () => {
		const answer = 'Here you go:\n{"battles": [{"title": "Fire vs water", "red": ["Charizard"], "blue": ["Blastoise", "Mr. Mime"], "why": "A classic."}]}'
		expect(parseSuggestions(answer, resolve)).toEqual([
			{ title: 'Fire vs water', why: 'A classic.', red: [6], blue: [9, 122] }
		])
	})

	it('drops battles with an unknown Pokémon or too many fighters', () => {
		const answer = JSON.stringify({
			battles: [
				{ title: 'Invented', red: ['Charizard'], blue: ['Agumon'], why: 'x' },
				{ title: 'Too many', red: ['Charizard', 'Blastoise', 'Mr. Mime', 'Deoxys'], blue: ['Blastoise'], why: 'x' },
				{ title: 'Empty team', red: [], blue: ['Blastoise'], why: 'x' },
				{ title: 'Valid', red: ['Deoxys'], blue: ['Charizard'], why: 'x' }
			]
		})
		expect(parseSuggestions(answer, resolve).map(s => s.title)).toEqual(['Valid'])
	})

	it('returns nothing when the answer is not the expected JSON', () => {
		expect(parseSuggestions('I would suggest Charizard against Blastoise!', resolve)).toEqual([])
		expect(parseSuggestions('{"ideas": []}', resolve)).toEqual([])
	})
})

describe('pickPool', () => {
	const strong = { HP: 100, attack: 100, defense: 100, special_attack: 100, special_defense: 100, speed: 100 }
	const weak = { HP: 40, attack: 40, defense: 40, special_attack: 40, special_defense: 40, speed: 40 }

	it('keeps only strong, fully evolved Pokémon, up to the requested size', () => {
		const pokemons = [
			makePokemon({ id: 1, name: 'final-strong', apiEvolutions: [], stats: strong }),
			makePokemon({ id: 2, name: 'final-weak', apiEvolutions: [], stats: weak }),
			makePokemon({ id: 3, name: 'not-final', apiEvolutions: [{ name: 'next', pokedexId: 4 }], stats: strong }),
			makePokemon({ id: 5, name: 'final-strong-2', apiEvolutions: [], stats: strong })
		]
		expect(pickPool(pokemons, 10).map(p => p.id).sort()).toEqual([1, 5])
		expect(pickPool(pokemons, 1)).toHaveLength(1)
	})
})
