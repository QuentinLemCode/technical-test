import { describe, expect, it } from 'vitest'
import { pickMoves, STRUGGLE } from '../src/services/moves'
import { move } from './fixtures'

describe('pickMoves', () => {
	it('keeps 4 strong moves of different types first', () => {
		const picked = pickMoves([
			move('ember', 'fire', 40),
			move('flamethrower', 'fire', 90),
			move('fire-blast', 'fire', 110, 85),
			move('air-slash', 'flying', 75, 95),
			move('dragon-claw', 'dragon', 80),
			move('slash', 'normal', 70),
			move('scratch', 'normal', 40)
		], ['fire', 'flying'])

		expect(picked.map(m => m.name)).toEqual(['fire-blast', 'air-slash', 'dragon-claw', 'slash'])
	})

	it('falls back to Struggle when nothing can deal damage', () => {
		expect(pickMoves([], ['water'])).toEqual([STRUGGLE])
	})
})
