import type { LearnedMove, Move, Pokemon } from '../types'
import { getMoves } from './pokedex'

/**
 * Pick up to 4 damaging moves for a fighter, from the moves it learns by levelling up
 * (stored in the database by the import).
 */

/** Used by Pokémon without any damaging move (Magikarp, Ditto...) */
export const STRUGGLE: Move = { name: 'struggle', type: 'typeless', power: 50, accuracy: null, damageClass: 'physical' }

// Moves whose real effect our simple engine cannot model (the user faints, needs a sleeping target...)
const EXCLUDED_MOVES = new Set([
	'self-destruct', 'explosion', 'misty-explosion', 'memento', 'final-gambit', 'dream-eater', 'last-resort', 'belch', 'focus-punch'
])

/** Moves our engine can use: they deal direct damage with a fixed power */
export function damagingMoves(moves: LearnedMove[]): Move[] {
	return moves
		.filter(move => move.power && move.damageClass !== 'status' && !EXCLUDED_MOVES.has(move.name))
		.map(({ name, type, power, accuracy, damageClass }) => ({
			name,
			type,
			power: power ?? 0,
			accuracy,
			damageClass: damageClass === 'physical' ? 'physical' : 'special'
		}))
}

/**
 * Strongest moves first (power × same-type bonus × accuracy), one per type when possible
 * so the LLM has real choices against different opponents.
 */
export function pickMoves(moves: Move[], pokemonTypes: string[]): Move[] {
	const score = (move: Move) =>
		move.power * (pokemonTypes.includes(move.type) ? 1.5 : 1) * (move.accuracy ?? 100) / 100
	const sorted = [...new Map(moves.map(m => [m.name, m])).values()].sort((a, b) => score(b) - score(a))

	const picked: Move[] = []
	for (const move of sorted) {
		if (picked.length < 4 && !picked.some(p => p.type === move.type)) picked.push(move)
	}
	for (const move of sorted) {
		if (picked.length < 4 && !picked.includes(move)) picked.push(move)
	}
	return picked.length > 0 ? picked : [STRUGGLE]
}

export async function getBattleMoves(pokemon: Pokemon): Promise<Move[]> {
	return pickMoves(damagingMoves(await getMoves(pokemon.id)), pokemon.apiTypes.map(type => type.name))
}
