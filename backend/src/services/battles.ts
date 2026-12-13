import { randomUUID } from 'node:crypto'
import { HttpError } from '../errors'
import type { Battle, Fighter, RoundResult, Teams } from '../types'
import { createBattle, createFighter, playRound } from './battleEngine'
import { battleStore } from './battleStore'
import { chatbot, readAll } from './chatbot'
import { getBattleMoves } from './moves'
import { getPokemon } from './pokedex'
import { parseMoveChoices, storyPrompt, turnPrompt } from './prompts'

/**
 * Battle use cases: glue between the Pokédex, the LLM and the engine.
 */

/** Story mode: the LLM narrates the whole battle, streamed as it writes */
export async function streamStoryBattle(teams: Teams, signal: AbortSignal): Promise<AsyncIterable<string>> {
	const [red, blue] = await Promise.all([
		Promise.all(teams.red.map(getPokemon)),
		Promise.all(teams.blue.map(getPokemon))
	])
	const { stream } = await chatbot.ask(storyPrompt(red, blue), { signal })
	return stream
}

async function toFighter(id: number): Promise<Fighter> {
	const pokemon = await getPokemon(id)
	return createFighter(pokemon, await getBattleMoves(pokemon))
}

/** Turn-based mode, step 1: build the fighters and store the battle */
export async function startTurnBattle(teams: Teams): Promise<Battle> {
	const [red, blue] = await Promise.all([
		Promise.all(teams.red.map(toFighter)),
		Promise.all(teams.blue.map(toFighter))
	])

	const battle = createBattle(randomUUID(), red, blue)
	battleStore.save({ battle, sessionId: null, lastEvents: [], busy: false, updatedAt: Date.now() })
	return battle
}

/**
 * Turn-based mode, step 2 (repeated): the LLM picks the moves, the engine applies them.
 * The same VirtualBrain session is reused, so the LLM remembers the previous rounds.
 */
export async function playNextRound(battleId: string): Promise<RoundResult> {
	const stored = battleStore.get(battleId)
	if (!stored) throw new HttpError(404, 'Battle not found (battles expire after 30 minutes)')
	if (stored.battle.finished) throw new HttpError(409, 'This battle is already finished')
	if (stored.busy) throw new HttpError(409, 'A round is already being played')

	stored.busy = true
	try {
		const answer = await chatbot.ask(turnPrompt(stored.battle, stored.lastEvents), { sessionId: stored.sessionId })
		const choices = parseMoveChoices(await readAll(answer.stream), stored.battle)
		const { battle, events } = playRound(stored.battle, choices)

		battleStore.save({ battle, sessionId: answer.sessionId, lastEvents: events, busy: false, updatedAt: Date.now() })
		return { battle, choices, events }
	} finally {
		stored.busy = false
	}
}
