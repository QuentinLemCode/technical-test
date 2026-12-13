import { Router } from 'express'
import { z } from 'zod'
import { getPokemon, listPokemons } from '../services/pokedex'
import { getImportStatus, restartImport } from '../services/pokedexImport'
import type { PokemonListResponse } from '../types'

const PokemonController = Router()

export const IdParam = z.coerce.number({ error: 'The id must be a number' })

/**
 * Every Pokémon stored so far, with the import progress.
 * The web app polls this route while the import is running.
 * @route GET /pokemons
 */
PokemonController.get('/', async (_req, res) => {
	const [status, pokemons] = await Promise.all([getImportStatus(), listPokemons()])
	const body: PokemonListResponse = { import: status, pokemons }
	res.json(body)
})

/**
 * Restart a failed import
 * @route POST /pokemons/import
 */
PokemonController.post('/import', async (_req, res) => {
	restartImport()
	res.status(202).json(await getImportStatus())
})

/**
 * @route GET /pokemons/:id
 */
PokemonController.get('/:id', async (req, res) => {
	const pokemon = await getPokemon(IdParam.parse(req.params.id))
	res.json({ pokemon })
})

export { PokemonController }
