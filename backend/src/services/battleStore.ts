import type { Battle, BattleEvent } from '../types'

/**
 * Turn-based battles in progress, kept in memory.
 * They are short-lived, so losing them on a restart is acceptable. With several server
 * instances this would move to Redis (same three functions).
 */

export interface StoredBattle {
	battle: Battle
	/** VirtualBrain session that remembers this battle's conversation */
	sessionId: string | null
	/** What happened in the last round, told to the LLM in the next prompt */
	lastEvents: BattleEvent[]
	/** A round is being played: refuse a second one at the same time */
	busy: boolean
	updatedAt: number
}

const TTL_MS = 30 * 60 * 1000
const MAX_BATTLES = 500

const battles = new Map<string, StoredBattle>()

/** Drop expired battles, and the oldest ones if there are too many (no timer needed) */
function cleanUp(now = Date.now()): void {
	for (const [id, stored] of battles) {
		if (now - stored.updatedAt > TTL_MS) battles.delete(id)
	}
	// A Map keeps insertion order, so the first keys are the oldest battles
	for (const id of battles.keys()) {
		if (battles.size <= MAX_BATTLES) break
		battles.delete(id)
	}
}

export const battleStore = {
	save(stored: StoredBattle): void {
		battles.delete(stored.battle.id)
		battles.set(stored.battle.id, { ...stored, updatedAt: Date.now() })
		cleanUp()
	},

	get(id: string): StoredBattle | null {
		const stored = battles.get(id)
		if (!stored || Date.now() - stored.updatedAt > TTL_MS) return null
		return stored
	}
}
