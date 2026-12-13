import { createFighter } from '../src/services/battleEngine'
import type { Fighter, Move, Pokemon, Resistance, StatBlock } from '../src/types'

const neutral = (overrides: Record<string, number> = {}): Resistance[] =>
	['normal', 'fire', 'water', 'grass', 'electric', 'ground', 'rock'].map(name => {
		const damage_multiplier = overrides[name] ?? 1
		return { name, damage_multiplier, damage_relation: damage_multiplier > 1 ? 'vulnerable' : 'neutral' }
	})

export function makePokemon(overrides: Partial<Pokemon> & { types?: string[], weaknesses?: Record<string, number> } = {}): Pokemon {
	const { types = ['fire'], weaknesses = {}, ...rest } = overrides
	const stats: StatBlock = { HP: 80, attack: 80, defense: 80, special_attack: 80, special_defense: 80, speed: 80 }
	return {
		id: 6,
		pokedexId: 6,
		name: 'charizard',
		image: 'https://img/6.png',
		sprite: 'https://sprite/6.png',
		slug: 'charizard',
		stats,
		apiTypes: types.map(name => ({ name, image: '' })),
		apiGeneration: 1,
		apiResistances: neutral(weaknesses),
		resistanceModifyingAbilitiesForApi: { name: 'blaze', slug: 'blaze' },
		apiEvolutions: [],
		apiPreEvolution: 'charmeleon',
		apiResistancesWithAbilities: neutral(weaknesses),
		genus: 'Flame Pokémon',
		description: 'It spits fire that is hot enough to melt boulders.',
		height: 1.7,
		weight: 90.5,
		abilities: [{ name: 'blaze', hidden: false }, { name: 'solar-power', hidden: true }],
		legendary: false,
		mythical: false,
		typeOffense: types.map(type => ({ type, superEffective: ['grass', 'ice'], notVeryEffective: ['water', 'rock'], noEffect: [] })),
		...rest
	}
}

export const move = (name: string, type: string, power = 80, accuracy: number | null = 100): Move =>
	({ name, type, power, accuracy, damageClass: 'special' })

export function makeFighter(name: string, options: { types?: string[], weaknesses?: Record<string, number>, speed?: number, moves?: Move[] } = {}): Fighter {
	const pokemon = makePokemon({ name, slug: name, types: options.types, weaknesses: options.weaknesses })
	pokemon.stats = { ...pokemon.stats, speed: options.speed ?? 80 }
	return createFighter(pokemon, options.moves ?? [move('tackle', 'normal', 40)])
}
