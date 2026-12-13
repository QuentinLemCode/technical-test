import type { Battle, BattleEvent, Fighter, FighterRef, Move, Pokemon, Side } from '../types'

/**
 * Battle rules. Pure functions only: no network, no storage, and randomness is injected,
 * so every rule is easy to test with a fixed random value.
 *
 * Simplified formula, inspired by the games but not identical:
 *   damage = (22 × power × attack / defense / 50 + 2) × STAB × type multiplier × random(0.85..1)
 * Every Pokémon fights at level 50 with twice its normal HP (longer, more tactical battles). The faster one attacks first, and a knocked out Pokémon
 * does not attack. When one falls, the next of its team enters at the end of the round.
 */

export const LEVEL = 50
export const MAX_ROUNDS = 30
export const HP_MULTIPLIER = 2

export type Random = () => number

const hpAtLevel = (base: number) => (Math.floor((2 * base * LEVEL) / 100) + LEVEL + 10) * HP_MULTIPLIER
const statAtLevel = (base: number) => Math.floor((2 * base * LEVEL) / 100) + 5

export const opponent = (side: Side): Side => (side === 'red' ? 'blue' : 'red')

export function createFighter(pokemon: Pokemon, moves: Move[]): Fighter {
	const maxHp = hpAtLevel(pokemon.stats.HP)
	return {
		pokemonId: pokemon.id,
		name: pokemon.name,
		image: pokemon.image,
		types: pokemon.apiTypes.map(type => type.name),
		stats: pokemon.stats,
		weaknesses: Object.fromEntries(pokemon.apiResistances.map(r => [r.name, r.damage_multiplier])),
		maxHp,
		hp: maxHp,
		moves
	}
}

export function createBattle(id: string, red: Fighter[], blue: Fighter[]): Battle {
	return {
		id,
		round: 0,
		teams: { red: { fighters: red, active: 0 }, blue: { fighters: blue, active: 0 } },
		winner: null,
		finished: false
	}
}

export const activeFighter = (battle: Battle, side: Side): Fighter =>
	battle.teams[side].fighters[battle.teams[side].active]

const fighterRef = (battle: Battle, side: Side): FighterRef =>
	({ side, index: battle.teams[side].active, name: activeFighter(battle, side).name })

/** 0, 0.25, 0.5, 1, 2 or 4. Moves without a known type (Struggle) are neutral. */
export const typeMultiplier = (move: Move, defender: Fighter): number => defender.weaknesses[move.type] ?? 1

/** Same Type Attack Bonus: a Fire Pokémon hits harder with Fire moves */
const stab = (move: Move, attacker: Fighter) => (attacker.types.includes(move.type) ? 1.5 : 1)

export function computeDamage(attacker: Fighter, defender: Fighter, move: Move, random: Random): number {
	const effectiveness = typeMultiplier(move, defender)
	if (effectiveness === 0) return 0

	const physical = move.damageClass === 'physical'
	const attack = statAtLevel(physical ? attacker.stats.attack : attacker.stats.special_attack)
	const defense = statAtLevel(physical ? defender.stats.defense : defender.stats.special_defense)

	const base = Math.floor(((2 * LEVEL / 5 + 2) * move.power * attack / defense) / 50) + 2
	const roll = 0.85 + random() * 0.15
	return Math.max(1, Math.floor(base * stab(move, attacker) * effectiveness * roll))
}

/** Best expected damage against this defender. Used when the LLM answer is unusable. */
export function strongestMove(attacker: Fighter, defender: Fighter): Move {
	const score = (move: Move) =>
		move.power * stab(move, attacker) * typeMultiplier(move, defender) * (move.accuracy ?? 100) / 100
	return attacker.moves.reduce((best, move) => (score(move) > score(best) ? move : best))
}

const isAlive = (fighter: Fighter) => fighter.hp > 0
const hpRatio = (fighters: Fighter[]) =>
	fighters.reduce((sum, f) => sum + f.hp, 0) / fighters.reduce((sum, f) => sum + f.maxHp, 0)

/**
 * Play one round with the moves chosen for each side.
 * Returns a new battle (the input is not modified) and what happened, in order.
 */
export function playRound(
	current: Battle,
	choices: Record<Side, string>,
	random: Random = Math.random
): { battle: Battle, events: BattleEvent[] } {
	if (current.finished) throw new Error('The battle is already finished')

	const battle = structuredClone(current)
	const events: BattleEvent[] = []
	battle.round++

	// The faster Pokémon attacks first, a speed tie is decided at random
	const redSpeed = activeFighter(battle, 'red').stats.speed
	const blueSpeed = activeFighter(battle, 'blue').stats.speed
	const redFirst = redSpeed === blueSpeed ? random() < 0.5 : redSpeed > blueSpeed
	const order: Side[] = redFirst ? ['red', 'blue'] : ['blue', 'red']

	for (const side of order) {
		const attacker = activeFighter(battle, side)
		const defender = activeFighter(battle, opponent(side))
		// Knocked out by the first attack of the round: no counter-attack
		if (!isAlive(attacker)) continue

		const move = attacker.moves.find(m => m.name === choices[side]) ?? strongestMove(attacker, defender)
		const missed = move.accuracy !== null && random() * 100 >= move.accuracy
		const damage = missed ? 0 : computeDamage(attacker, defender, move, random)
		defender.hp = Math.max(0, defender.hp - damage)

		events.push({
			kind: 'attack',
			attacker: fighterRef(battle, side),
			defender: fighterRef(battle, opponent(side)),
			move,
			missed,
			damage,
			effectiveness: typeMultiplier(move, defender),
			defenderHp: defender.hp
		})
		if (!isAlive(defender)) events.push({ kind: 'ko', fighter: fighterRef(battle, opponent(side)) })
	}

	// Replace knocked out Pokémon by the next one still standing
	for (const side of ['red', 'blue'] as const) {
		const team = battle.teams[side]
		if (isAlive(activeFighter(battle, side))) continue
		const next = team.fighters.findIndex(isAlive)
		if (next !== -1) {
			team.active = next
			events.push({ kind: 'switch', fighter: fighterRef(battle, side) })
		}
	}

	const redAlive = battle.teams.red.fighters.some(isAlive)
	const blueAlive = battle.teams.blue.fighters.some(isAlive)

	if (!redAlive || !blueAlive) {
		battle.winner = redAlive ? 'red' : 'blue'
	} else if (battle.round >= MAX_ROUNDS) {
		// Nobody fell in time: the team with the most HP left (in %) wins
		battle.winner = hpRatio(battle.teams.red.fighters) >= hpRatio(battle.teams.blue.fighters) ? 'red' : 'blue'
	}

	if (battle.winner) {
		battle.finished = true
		events.push({ kind: 'end', winner: battle.winner, reason: !redAlive || !blueAlive ? 'ko' : 'max_rounds' })
	}

	return { battle, events }
}
