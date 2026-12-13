import { POKEMON_COUNT } from './config'
import { db, migrate } from './db/database'
import { pokemonRepository } from './db/pokemonRepository'
import { startImport } from './services/pokedexImport'

/**
 * Imports the Pokédex into PostgreSQL, then exits. On GCP it runs as a Cloud Run Job
 * (the API only reads): `node dist/importJob.js`, or `--refresh` to fetch every Pokémon again.
 * Only the missing Pokémon are fetched otherwise, so running it again is cheap and safe.
 */
async function run() {
	await migrate()
	await startImport({ refresh: process.argv.includes('--refresh') })

	const count = await pokemonRepository.count()
	if (count < POKEMON_COUNT) throw new Error(`Only ${count} of ${POKEMON_COUNT} Pokémon imported`)
	console.log(`[import job] ${count} Pokémon stored`)
}

run()
	.catch(error => {
		console.error('[import job] failed', error)
		process.exitCode = 1
	})
	.finally(() => db().close())
