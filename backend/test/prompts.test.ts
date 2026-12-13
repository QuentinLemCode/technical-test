import { describe, expect, it } from 'vitest'
import { createBattle } from '../src/services/battleEngine'
import { parseMoveChoices, turnPrompt } from '../src/services/prompts'
import { makeFighter, move } from './fixtures'

const battle = createBattle(
	'b1',
	[makeFighter('charizard', { types: ['fire'], moves: [move('flamethrower', 'fire'), move('air-slash', 'flying')] })],
	[makeFighter('venusaur', { types: ['grass'], weaknesses: { fire: 2 }, moves: [move('razor-leaf', 'grass'), move('take-down', 'normal', 90)] })]
)

describe('parseMoveChoices', () => {
	it('reads valid JSON, even surrounded by text and with loose move names', () => {
		const answer = 'Sure! ```json\n{"red": "Flamethrower", "blue": "take down", "reason": "Fire beats grass."}\n```'
		expect(parseMoveChoices(answer, battle)).toEqual({ red: 'flamethrower', blue: 'take-down', reason: 'Fire beats grass.', fallback: [] })
	})

	it('replaces an invented move by the strongest one, only for that side', () => {
		const choices = parseMoveChoices('{"red": "hyper-beam", "blue": "razor-leaf", "reason": "x"}', battle)
		expect(choices).toMatchObject({ red: 'flamethrower', blue: 'razor-leaf', fallback: ['red'] })
	})

	it('survives an answer that is not JSON at all', () => {
		const choices = parseMoveChoices('I think Charizard should attack!', battle)
		expect(choices.fallback).toEqual(['red', 'blue'])
		expect(choices.reason).toMatch(/could not be used/)
	})
})

describe('turnPrompt', () => {
	it('describes both fighters with their moves and asks for JSON only', () => {
		const prompt = turnPrompt(battle, [])
		expect(prompt).toContain('Red: Charizard (Fire)')
		expect(prompt).toContain('flamethrower (fire, power 80)')
		expect(prompt).toContain('Answer with ONLY this JSON object')
	})
})
