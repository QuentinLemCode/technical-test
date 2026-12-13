import { beforeAll, describe, expect, it, vi } from 'vitest'
import { pokemonRepository } from '../src/db/pokemonRepository'
import { HttpError } from '../src/errors'
import { fetchPokemon } from '../src/services/pokeapi'
import { getImportStatus, restartImport, startImport } from '../src/services/pokedexImport'
import { useTestDatabase } from './database'
import { makePokemon } from './fixtures'

vi.mock('../src/services/pokeapi', async importOriginal => ({
	...(await importOriginal<typeof import('../src/services/pokeapi')>()),
	fetchPokemon: vi.fn()
}))

const fakeFetch = vi.mocked(fetchPokemon)
const pokemon = (id: number) => ({ pokemon: makePokemon({ id, pokedexId: id, name: `pokemon-${id}`, slug: `pokemon-${id}` }), moves: [] })

beforeAll(async () => {
	await useTestDatabase()
})

describe('Pokédex import', () => {
	it('stores every Pokémon, reports failures, and only fetches the missing ones on retry', async () => {
		// First run: Pokémon 2 fails (a 404 is not retried, so the test stays fast)
		fakeFetch.mockImplementation(async id => {
			if (id === 2) throw new HttpError(404, 'not found')
			return pokemon(id)
		})
		await startImport()

		expect(await getImportStatus()).toMatchObject({ state: 'failed', loaded: 897, total: 898, failedIds: [2] })

		// Retry: only the missing Pokémon is fetched again
		fakeFetch.mockClear()
		fakeFetch.mockImplementation(async id => pokemon(id))
		restartImport()
		await startImport()

		expect(fakeFetch).toHaveBeenCalledTimes(1)
		expect(fakeFetch).toHaveBeenCalledWith(2)
		expect(await getImportStatus()).toMatchObject({ state: 'done', loaded: 898, failedIds: [] })
		expect((await pokemonRepository.findById(2))?.name).toBe('pokemon-2')
		expect(await pokemonRepository.findMoves(2)).toEqual([])
	})

	it('fetches every Pokémon again on refresh', async () => {
		fakeFetch.mockClear()
		await startImport({ refresh: true })
		expect(fakeFetch).toHaveBeenCalledTimes(898)
	})

	it('runs a single import at a time', () => {
		expect(startImport()).toBe(startImport())
	})
})
