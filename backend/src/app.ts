import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config'
import { BattleController } from './controllers/BattleController'
import { ChatController } from './controllers/ChatController'
import { ContentController } from './controllers/ContentsController'
import { PokemonController } from './controllers/PokemonController'
import { errorHandler } from './errors'
import { chatbot } from './services/chatbot'
import { getImportStatus } from './services/pokedexImport'
import type { HealthResponse } from './types'

export function createApp() {
	const app = express()

	app.disable('x-powered-by')
	// Gives the real client IP to the rate limiter
	app.set('trust proxy', config.TRUST_PROXY)
	app.use(helmet())
	// Chat headers read by the browser (see ChatController)
	app.use(cors({ origin: config.corsOrigins, exposedHeaders: ['X-Session-Id', 'X-Pokedex-Facts'] }))
	app.use(express.json({ limit: '100kb' }))

	// Compress JSON and Markdown (the full Pokédex is ~1 MB, ~100 KB gzipped).
	// Not on /battles and /chat: compression would buffer the LLM stream.
	app.use('/pokemons', compression(), PokemonController)
	app.use('/contents', compression(), ContentController)
	app.use('/battles', BattleController)
	app.use('/chat', ChatController)

	app.get('/ping', (_req, res) => {
		res.status(200).send('pong')
	})
	app.get('/health', async (_req, res) => {
		const body: HealthResponse = { status: 'ok', llm: chatbot.mode, import: await getImportStatus() }
		res.json(body)
	})

	app.use((_req, res) => {
		res.status(404).json({ error: 'Route not found' })
	})
	app.use(errorHandler)

	return app
}
