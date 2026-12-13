import { displayName, pokedexNumber } from '../lib/format'
import type { LearnedMove, Pokemon, StatBlock, TypeOffense } from '../types'

/**
 * Pokémon → Markdown, written by hand: the format is small and fully under control.
 * The document is meant to be indexed by the VirtualBrain RAG, so it starts with a plain
 * sentence summary (good for retrieval) followed by structured tables and lists.
 *
 * Facts are spelled out rather than left to deduce (type matchups in both directions,
 * the Pokémon's name in each heading): the less the LLM has to infer, the less it invents.
 */

const STAT_LABELS: Record<keyof StatBlock, string> = {
	HP: 'HP',
	attack: 'Attack',
	defense: 'Defense',
	special_attack: 'Special Attack',
	special_defense: 'Special Defense',
	speed: 'Speed'
}

const MULTIPLIER_LABELS: [multiplier: number, label: string][] = [
	[4, 'Very weak to (×4)'],
	[2, 'Weak to (×2)'],
	[1, 'Normal damage (×1) from'],
	[0.5, 'Resists (×½)'],
	[0.25, 'Strongly resists (×¼)'],
	[0, 'Immune to (×0)']
]

const list = (names: string[]) => names.map(displayName).join(', ')

/** ['Water', 'Electric', 'Rock'] → `Water, Electric and Rock` */
const joinWords = (words: string[]) =>
	words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words.join('')

/** ['water', 'rock'] → `Water and Rock` */
const sentenceList = (names: string[]) => joinWords(names.map(displayName))

export function markdownFileName(pokemon: Pokemon): string {
	return `${String(pokemon.id).padStart(4, '0')}-${pokemon.slug}.md`
}

/**
 * Best and weakest stats. Ties are all named:
 * "Its best stats are Special Attack and Special Defense (80) and its weakest are HP and Speed (60)."
 */
function statsSentence(pokemon: Pokemon): string {
	const stats = (Object.keys(STAT_LABELS) as (keyof StatBlock)[]).map(key => ({ label: STAT_LABELS[key], value: pokemon.stats[key] }))
	const values = stats.map(stat => stat.value)
	const max = Math.max(...values)
	const min = Math.min(...values)
	if (max === min) return `All its stats are equal (${max}).`

	const best = stats.filter(stat => stat.value === max).map(stat => stat.label)
	const worst = stats.filter(stat => stat.value === min).map(stat => stat.label)
	return `Its best ${best.length > 1 ? 'stats are' : 'stat is'} ${joinWords(best)} (${max})` +
		` and its weakest ${worst.length > 1 ? 'are' : 'is'} ${joinWords(worst)} (${min}).`
}

function summary(pokemon: Pokemon, name: string): string {
	const types = pokemon.apiTypes.map(type => displayName(type.name)).join('/')
	const weaknesses = pokemon.apiResistances.filter(r => r.damage_multiplier > 1).map(r => r.name)
	const immunities = pokemon.apiResistances.filter(r => r.damage_multiplier === 0).map(r => r.name)
	const rarity = pokemon.mythical ? 'a Mythical' : pokemon.legendary ? 'a Legendary' : 'a'

	return [
		`${name}${pokemon.genus ? `, the ${pokemon.genus},` : ''} is ${rarity} ${types} Pokémon from generation ${pokemon.apiGeneration}.`,
		statsSentence(pokemon),
		weaknesses.length ? `It is weak to ${sentenceList(weaknesses)} attacks.` : 'It has no type weakness.',
		immunities.length ? `It is immune to ${sentenceList(immunities)} attacks.` : ''
	].filter(Boolean).join(' ')
}

const abilityList = (pokemon: Pokemon) =>
	pokemon.abilities.map(ability => `${displayName(ability.name)}${ability.hidden ? ' (hidden ability)' : ''}`).join(', ')

/** "- **Fire moves** used by Charizard are super effective (×2) against Grass and Ice; …" */
function offenseLine(offense: TypeOffense, name: string): string {
	const parts = [
		offense.superEffective.length ? `super effective (×2) against ${sentenceList(offense.superEffective)}` : '',
		offense.notVeryEffective.length ? `not very effective (×½) against ${sentenceList(offense.notVeryEffective)}` : '',
		offense.noEffect.length ? `no effect (×0) on ${sentenceList(offense.noEffect)}` : ''
	].filter(Boolean)
	const effects = parts.length ? parts.join('; ') : 'normal damage (×1) against every type'
	return `- **${displayName(offense.type)} moves** used by ${name}: ${effects}. Normal damage (×1) against the other types.`
}

const MOVE_CLASSES: Record<LearnedMove['damageClass'], string> = { physical: 'Physical', special: 'Special', status: 'Status' }

function movesTable(moves: LearnedMove[]): string[] {
	if (moves.length === 0) return ['It learns no move by levelling up.']
	return [
		'| Level | Move | Type | Category | Power | Accuracy |',
		'| ---: | --- | --- | --- | ---: | ---: |',
		...moves.map(move => [
			move.level === 0 ? 'Evolution' : move.level,
			displayName(move.name),
			displayName(move.type),
			MOVE_CLASSES[move.damageClass],
			move.power ?? '—',
			move.accuracy === null ? '—' : `${move.accuracy}%`
		].join(' | ')).map(row => `| ${row} |`)
	]
}

export function toMarkdown(pokemon: Pokemon, moves: LearnedMove[]): string {
	const name = displayName(pokemon.name)
	const total = Object.values(pokemon.stats).reduce((sum, value) => sum + value, 0)
	const evolutions = pokemon.apiEvolutions.map(evolution => evolution.name)
	const types = list(pokemon.apiTypes.map(type => type.name))

	const matchups = MULTIPLIER_LABELS
		.map(([multiplier, label]) => {
			const attacking = pokemon.apiResistances.filter(r => r.damage_multiplier === multiplier).map(r => r.name)
			return attacking.length ? `- **${label}:** ${list(attacking)}` : null
		})
		.filter(Boolean)

	return [
		`# ${name}`,
		'',
		`- **Pokédex number:** ${pokedexNumber(pokemon.pokedexId)}`,
		...(pokemon.genus ? [`- **Category:** ${pokemon.genus}`] : []),
		`- **Types:** ${types}`,
		`- **Generation:** ${pokemon.apiGeneration}`,
		...(pokemon.legendary || pokemon.mythical ? [`- **Status:** ${pokemon.mythical ? 'Mythical' : 'Legendary'} Pokémon`] : []),
		`- **Height:** ${pokemon.height} m`,
		`- **Weight:** ${pokemon.weight} kg`,
		`- **Abilities:** ${abilityList(pokemon) || 'Unknown'}`,
		`- **Evolves from:** ${pokemon.apiPreEvolution === 'none' ? 'None' : displayName(pokemon.apiPreEvolution)}`,
		`- **Evolves into:** ${evolutions.length ? list(evolutions) : 'None'}`,
		'',
		...(pokemon.image ? [`![${name}](${pokemon.image})`, ''] : []),
		'## Summary',
		'',
		summary(pokemon, name),
		...(pokemon.description ? ['', `Pokédex entry: "${pokemon.description}"`] : []),
		'',
		`## Base stats of ${name}`,
		'',
		'| Stat | Value |',
		'| --- | ---: |',
		...(Object.keys(STAT_LABELS) as (keyof StatBlock)[]).map(key => `| ${STAT_LABELS[key]} | ${pokemon.stats[key]} |`),
		`| **Total** | **${total}** |`,
		'',
		`## Damage taken by ${name} (${types})`,
		'',
		`Multiplier applied to the damage of a move of each type when it hits ${name}.`,
		'',
		...matchups,
		'',
		`## Damage dealt by ${name}'s own types`,
		'',
		`Multiplier applied when ${name} uses a move of its own type. Moves of other types follow the type chart.`,
		'',
		...pokemon.typeOffense.map(offense => offenseLine(offense, name)),
		'',
		`## Moves ${name} learns by levelling up`,
		'',
		...movesTable(moves),
		''
	].join('\n')
}

/**
 * The full type chart, built from the attacking types stored with the Pokémon.
 * One extra document for the brain, so the LLM never has to remember the chart.
 */
export function typeChartMarkdown(pokemons: Pokemon[]): string {
	const offenses = new Map(pokemons.flatMap(pokemon => pokemon.typeOffense).map(offense => [offense.type, offense]))
	const sorted = [...offenses.values()].sort((a, b) => a.type.localeCompare(b.type))

	return [
		'# Pokémon type chart',
		'',
		'Damage multiplier of a move, depending on the type of the move and the type of the defending Pokémon.',
		'When the defender has two types, both multipliers are multiplied (for example ×2 and ×2 give ×4, ×2 and ×½ give ×1).',
		'Every combination not listed here deals normal damage (×1).',
		'',
		...sorted.flatMap(offense => [
			`## ${displayName(offense.type)} moves`,
			'',
			`- **Super effective (×2) against:** ${offense.superEffective.length ? list(offense.superEffective) : 'None'}`,
			`- **Not very effective (×½) against:** ${offense.notVeryEffective.length ? list(offense.notVeryEffective) : 'None'}`,
			`- **No effect (×0) on:** ${offense.noEffect.length ? list(offense.noEffect) : 'None'}`,
			''
		])
	].join('\n')
}

export const TYPE_CHART_FILE = 'type-chart.md'
