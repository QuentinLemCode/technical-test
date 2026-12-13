import { describe, expect, it } from 'vitest'
import { computeDamage, createBattle, MAX_ROUNDS, playRound, strongestMove } from '../src/services/battleEngine'
import { makeFighter, move } from './fixtures'

const ember = move('ember', 'fire', 40)
const surf = move('surf', 'water', 90)
const alwaysMid = () => 0.5

describe('computeDamage', () => {
	const attacker = makeFighter('charmander', { types: ['fire'], moves: [ember] })

	it('doubles the damage against a weak defender', () => {
		const neutral = makeFighter('a', { types: ['normal'] })
		const weak = makeFighter('b', { types: ['grass'], weaknesses: { fire: 2 } })
		const normal = computeDamage(attacker, neutral, ember, alwaysMid)
		expect(computeDamage(attacker, weak, ember, alwaysMid)).toBeGreaterThanOrEqual(normal * 2 - 1)
	})

	it('does nothing against an immune defender', () => {
		const immune = makeFighter('c', { weaknesses: { fire: 0 } })
		expect(computeDamage(attacker, immune, ember, alwaysMid)).toBe(0)
	})

	it('adds the same-type bonus (STAB)', () => {
		const defender = makeFighter('d', { types: ['normal'] })
		const waterAttacker = makeFighter('e', { types: ['normal'] })
		const fireMove = move('flame', 'fire', 90)
		expect(computeDamage(attacker, defender, fireMove, alwaysMid))
			.toBeGreaterThan(computeDamage(waterAttacker, defender, fireMove, alwaysMid))
	})
})

describe('strongestMove', () => {
	it('prefers the move the defender is weak to', () => {
		const attacker = makeFighter('starmie', { types: ['water'], moves: [move('tackle', 'normal', 100), surf] })
		const defender = makeFighter('charizard', { weaknesses: { water: 2 } })
		expect(strongestMove(attacker, defender).name).toBe('surf')
	})
})

describe('playRound', () => {
	it('lets the faster Pokémon attack first and does not modify the input', () => {
		const battle = createBattle('b1', [makeFighter('slow', { speed: 10 })], [makeFighter('fast', { speed: 200 })])
		const { battle: next, events } = playRound(battle, { red: 'tackle', blue: 'tackle' }, alwaysMid)

		expect(events[0]).toMatchObject({ kind: 'attack', attacker: { side: 'blue' } })
		expect(next.round).toBe(1)
		expect(battle.round).toBe(0)
		expect(battle.teams.red.fighters[0].hp).toBe(battle.teams.red.fighters[0].maxHp)
	})

	it('knocks out, sends in the next Pokémon, and ends when a team has nobody left', () => {
		const nuke = move('nuke', 'normal', 5000)
		const red = [makeFighter('a', { speed: 200, moves: [nuke] })]
		const blue = [makeFighter('b', { speed: 10 }), makeFighter('c', { speed: 10 })]

		const first = playRound(createBattle('b2', red, blue), { red: 'nuke', blue: 'tackle' }, alwaysMid)
		expect(first.events.map(e => e.kind)).toEqual(['attack', 'ko', 'switch'])
		expect(first.battle.teams.blue.active).toBe(1)
		expect(first.battle.finished).toBe(false)

		const second = playRound(first.battle, { red: 'nuke', blue: 'tackle' }, alwaysMid)
		expect(second.events.map(e => e.kind)).toEqual(['attack', 'ko', 'end'])
		expect(second.battle).toMatchObject({ finished: true, winner: 'red' })
		expect(() => playRound(second.battle, { red: 'nuke', blue: 'tackle' })).toThrow()
	})

	it('misses when the accuracy roll fails', () => {
		const shaky = move('shaky', 'normal', 80, 50)
		const battle = createBattle('b3', [makeFighter('a', { speed: 200, moves: [shaky] })], [makeFighter('b', { speed: 10 })])
		const { events } = playRound(battle, { red: 'shaky', blue: 'tackle' }, () => 0.9)
		expect(events[0]).toMatchObject({ kind: 'attack', missed: true, damage: 0 })
	})

	it('decides the winner on remaining HP after the last round', () => {
		const battle = createBattle('b4', [makeFighter('a')], [makeFighter('b')])
		battle.round = MAX_ROUNDS - 1
		battle.teams.blue.fighters[0].hp = 120
		const { battle: next, events } = playRound(battle, { red: 'tackle', blue: 'tackle' }, alwaysMid)
		expect(next).toMatchObject({ finished: true, winner: 'red' })
		expect(events.at(-1)).toMatchObject({ kind: 'end', reason: 'max_rounds' })
	})
})
