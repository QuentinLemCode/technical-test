import { createServer } from 'node:http'
import { createApp } from './app'
import { config } from './config'
import { db, migrate } from './db/database'
import { chatbot } from './services/chatbot'
import { startImport } from './services/pokedexImport'

async function main() {
	await migrate()

	const server = createServer(createApp())
	server.listen(config.PORT, () => {
		console.log(`Server started on http://localhost:${config.PORT} (LLM: ${chatbot.mode})`)

		// Background job: not awaited, the API answers while the Pokédex fills up.
		// Off on Cloud Run, where a Cloud Run Job imports the Pokédex.
		if (config.IMPORT_ON_START) startImport().catch(error => console.error('[import] crashed', error))
	})

	// Cloud Run and docker stop containers with SIGTERM: finish the requests, then close the pool
	process.once('SIGTERM', () => {
		server.close(() => db().close().finally(() => process.exit(0)))
	})
}

main().catch(error => {
	console.error('[startup] failed', error)
	process.exit(1)
})
