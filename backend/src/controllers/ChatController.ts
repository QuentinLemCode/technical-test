import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { chatbot } from '../services/chatbot'
import { createPokemonFinder, groundQuestion } from '../services/chatFacts'
import { listPokemons } from '../services/pokedex'
import { abortOnClose, writeTextStream } from './textStream'

const ChatController = Router()

// Every message costs LLM tokens
ChatController.use(rateLimit({
	windowMs: 60_000,
	limit: 20,
	standardHeaders: 'draft-8',
	legacyHeaders: false,
	message: { error: 'Too many questions, the Virtual game master needs a minute' }
}))

const ChatSchema = z.object({
	message: z.string().trim().min(1).max(1000),
	/** Returned by the previous answer, to continue the same conversation */
	sessionId: z.string().regex(/^[\w-]{1,100}$/).nullish()
})

/**
 * Free chat with the Virtual game master (the VirtualBrain chatbot and its Pokédex knowledge base).
 * The question is sent with exact facts about the Pokémon it names (see `chatFacts.ts`).
 * The answer is streamed as plain text. Response headers:
 * - `X-Session-Id`: the session to send back with the next message
 * - `X-Pokedex-Facts`: the Pokémon whose facts were added, shown in the UI
 * @route POST /chat
 */
ChatController.post('/', async (req, res) => {
	const { message, sessionId } = ChatSchema.parse(req.body)
	const controller = abortOnClose(res)

	const { query, pokemons } = groundQuestion(message, createPokemonFinder(await listPokemons()))
	const answer = await chatbot.ask(query, { sessionId, signal: controller.signal })

	if (answer.sessionId) res.set('X-Session-Id', answer.sessionId)
	if (pokemons.length) res.set('X-Pokedex-Facts', pokemons.map(pokemon => pokemon.name).join(','))
	await writeTextStream(res, answer.stream, controller.signal)
})

export { ChatController }
