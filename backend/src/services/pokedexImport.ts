import { POKEMON_COUNT } from '../config'
import { pokemonRepository } from '../db/pokemonRepository'
import { HttpError } from '../errors'
import { mapWithConcurrency, retry } from '../lib/async'
import type { ImportStatus } from '../types'
import { fetchPokemon, PokeApiError } from './pokeapi'

/**
 * Import of the Pokédex into PostgreSQL.
 *
 * - Locally, started in the background right after the server listens: the API answers meanwhile.
 *   On Cloud Run, the same code runs in a Cloud Run Job (`importJob.ts`).
 * - Only fetches the Pokémon missing from the database, so a restart resumes where it stopped.
 * - Progress (`loaded`) is read from the database, so the API sees the progress of a job running elsewhere.
 *   The rest of the status lives in the memory of the process running the import.
 */

const CONCURRENCY = 10

let status: Omit<ImportStatus, 'loaded' | 'total'> = {
	state: 'idle',
	failedIds: [],
	startedAt: null,
	finishedAt: null
}

/** The running import, if any. Guarantees a single import at a time. */
let running: Promise<void> | null = null

export async function getImportStatus(): Promise<ImportStatus> {
	return { ...status, loaded: await pokemonRepository.count(), total: POKEMON_COUNT }
}

/**
 * Start the import, or return the one already running.
 * `refresh` fetches every Pokémon again, e.g. after adding a field to the stored data.
 */
export function startImport({ refresh = false } = {}): Promise<void> {
	running ??= runImport(refresh).finally(() => {
		running = null
	})
	return running
}

/** Restart a failed import from the API. Refused while one is running. */
export function restartImport(): void {
	if (running) throw new HttpError(409, 'An import is already running')
	startImport().catch(error => console.error('[import] crashed', error))
}

/** Wait for the import to finish. Throws if some Pokémon are still missing afterwards. */
export async function waitForImport(): Promise<void> {
	if (await pokemonRepository.count() < POKEMON_COUNT) await startImport()

	const { loaded, failedIds } = await getImportStatus()
	if (loaded < POKEMON_COUNT) {
		throw new HttpError(503, `Pokédex import incomplete (${failedIds.length} Pokémon failed), retry the import first`)
	}
}

// Network errors, rate limits and server errors are worth a retry, a 404 is not
const isTransient = (error: unknown) => {
	if (error instanceof HttpError) return false
	if (error instanceof PokeApiError) return error.status === 429 || error.status >= 500
	return true
}

async function runImport(refresh: boolean): Promise<void> {
	const missing = refresh
		? Array.from({ length: POKEMON_COUNT }, (_, i) => i + 1)
		: await pokemonRepository.missingIds(POKEMON_COUNT)
	const failedIds: number[] = []
	status = { state: 'running', failedIds, startedAt: new Date().toISOString(), finishedAt: null }

	if (missing.length > 0) {
		console.log(`[import] fetching ${missing.length} Pokémon from PokeAPI`)
	}

	await mapWithConcurrency(missing, CONCURRENCY, async id => {
		try {
			const entry = await retry(() => fetchPokemon(id), { attempts: 3, shouldRetry: isTransient })
			await pokemonRepository.save(entry)
		} catch (error) {
			failedIds.push(id)
			console.warn(`[import] Pokémon ${id} failed:`, error instanceof Error ? error.message : error)
		}
	})

	status = {
		state: failedIds.length > 0 ? 'failed' : 'done',
		failedIds: failedIds.sort((a, b) => a - b),
		startedAt: status.startedAt,
		finishedAt: new Date().toISOString()
	}
	if (missing.length > 0) {
		console.log(`[import] ${status.state}: ${await pokemonRepository.count()}/${POKEMON_COUNT} stored`)
	}
}
