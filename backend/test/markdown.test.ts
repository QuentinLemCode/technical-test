import { describe, expect, it } from 'vitest'
import { markdownFileName, toMarkdown, typeChartMarkdown } from '../src/services/markdown'
import type { LearnedMove } from '../src/types'
import { makePokemon } from './fixtures'

const MOVES: LearnedMove[] = [
	{ name: 'confusion', type: 'psychic', power: 50, accuracy: 100, damageClass: 'special', level: 1 },
	{ name: 'barrier', type: 'psychic', power: null, accuracy: null, damageClass: 'status', level: 0 }
]

describe('toMarkdown', () => {
	const pokemon = makePokemon({ name: 'mr-mime', slug: 'mr-mime', id: 122, pokedexId: 122, types: ['psychic', 'fairy'], weaknesses: { rock: 2, water: 2, ground: 0 } })
	const markdown = toMarkdown(pokemon, MOVES)

	it('has a title, the identity and a readable summary', () => {
		expect(markdown).toMatch(/^# Mr Mime\n/)
		expect(markdown).toContain('- **Pokédex number:** #122')
		expect(markdown).toContain('- **Types:** Psychic, Fairy')
		expect(markdown).toContain('It is weak to Water and Rock attacks. It is immune to Ground attacks.')
	})

	it('lists the stats with their total and the type matchups', () => {
		expect(markdown).toContain('| Special Attack | 80 |')
		expect(markdown).toContain('| **Total** | **480** |')
		expect(markdown).toContain('- **Weak to (×2):** Water, Rock')
		expect(markdown).toContain('- **Immune to (×0):** Ground')
	})

	it('has the Pokédex details: category, abilities, description', () => {
		expect(markdown).toContain('Mr Mime, the Flame Pokémon, is a Psychic/Fairy Pokémon from generation 1.')
		expect(markdown).toContain('- **Abilities:** Blaze, Solar Power (hidden ability)')
		expect(markdown).toContain('Pokédex entry: "It spits fire that is hot enough to melt boulders."')
		expect(markdown).not.toContain('**Status:**')
	})

	it('spells out the damage taken from every type, and dealt with its own types', () => {
		expect(markdown).toContain('## Damage taken by Mr Mime (Psychic, Fairy)')
		expect(markdown).toContain('- **Normal damage (×1) from:** Normal, Fire, Grass, Electric')
		expect(markdown).toContain('- **Psychic moves** used by Mr Mime: super effective (×2) against Grass and Ice; not very effective (×½) against Water and Rock.')
	})

	it('lists the moves learned by levelling up', () => {
		expect(markdown).toContain('| 1 | Confusion | Psychic | Special | 50 | 100% |')
		expect(markdown).toContain('| Evolution | Barrier | Psychic | Status | — | — |')
	})

	it('builds sortable file names', () => {
		expect(markdownFileName(pokemon)).toBe('0122-mr-mime.md')
	})
})

describe('toMarkdown best and weakest stats', () => {
	it('names a single best and weakest stat', () => {
		const blastoise = makePokemon({ stats: { HP: 79, attack: 83, defense: 100, special_attack: 85, special_defense: 105, speed: 78 } })
		expect(toMarkdown(blastoise, [])).toContain('Its best stat is Special Defense (105) and its weakest is Speed (78).')
	})

	it('names every stat sharing the best or weakest value (Ivysaur)', () => {
		const ivysaur = makePokemon({ stats: { HP: 60, attack: 62, defense: 63, special_attack: 80, special_defense: 80, speed: 60 } })
		expect(toMarkdown(ivysaur, [])).toContain(
			'Its best stats are Special Attack and Special Defense (80) and its weakest are HP and Speed (60).'
		)
	})

	it('handles a Pokémon whose stats are all equal (Mew)', () => {
		const mew = makePokemon({ stats: { HP: 100, attack: 100, defense: 100, special_attack: 100, special_defense: 100, speed: 100 } })
		expect(toMarkdown(mew, [])).toContain('All its stats are equal (100).')
	})
})

describe('typeChartMarkdown', () => {
	it('lists each attacking type once, from the stored Pokémon', () => {
		const chart = typeChartMarkdown([makePokemon({ types: ['fire'] }), makePokemon({ types: ['fire', 'flying'] })])
		expect(chart.match(/## Fire moves/g)).toHaveLength(1)
		expect(chart).toContain('## Flying moves')
		expect(chart).toContain('- **Super effective (×2) against:** Grass, Ice')
		expect(chart).toContain('- **No effect (×0) on:** None')
	})
})
