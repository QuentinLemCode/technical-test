import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { playNextRound, startTurnBattle, streamStoryBattle } from '../services/battles'
import { getBattleSuggestions } from '../services/suggestions'
import type { Teams } from '../types'
import { abortOnClose, writeTextStream } from './textStream'

const BattleController = Router()

// Every battle costs LLM calls: limit them per client
BattleController.use(rateLimit({
	windowMs: 60_000,
	limit: 60,
	standardHeaders: 'draft-8',
	legacyHeaders: false,
	message: { error: 'Too many battles, take a breath and retry in a minute' }
}))

const TeamSchema = z.array(z.number().int().min(1).max(898)).min(1).max(3)
const TeamsSchema: z.ZodType<Teams> = z.object({ red: TeamSchema, blue: TeamSchema })

/**
 * Story mode: the whole battle narrated by the Virtual game master, streamed as plain text
 * @route POST /battles/stream
 */
BattleController.post('/stream', async (req, res) => {
	const teams = TeamsSchema.parse(req.body)
	const controller = abortOnClose(res)
	const stream = await streamStoryBattle(teams, controller.signal)
	await writeTextStream(res, stream, controller.signal)
})

/**
 * Battle ideas from the Virtual game master, cached on the server. `?fresh=true` asks for new ones.
 * @route GET /battles/suggestions
 */
BattleController.get('/suggestions', async (req, res) => {
	res.json(await getBattleSuggestions({ fresh: req.query.fresh === 'true' }))
})

/**
 * Turn-based mode: create the battle
 * @route POST /battles
 */
BattleController.post('/', async (req, res) => {
	res.status(201).json(await startTurnBattle(TeamsSchema.parse(req.body)))
})

/**
 * Turn-based mode: play the next round
 * @route POST /battles/:id/rounds
 */
BattleController.post('/:id/rounds', async (req, res) => {
	res.json(await playNextRound(z.uuid().parse(req.params.id)))
})

export { BattleController }
