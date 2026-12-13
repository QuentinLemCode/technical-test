import { Router } from 'express'
import { exportAllToMarkdown } from '../services/exporter'
import { markdownFileName, toMarkdown } from '../services/markdown'
import { getMoves, getPokemon } from '../services/pokedex'
import { IdParam } from './PokemonController'

const ContentController = Router()

/**
 * Save all pokemon as markdown in the export folder, plus the type chart
 * (declared before `/:pokemonId`, otherwise `all` would be read as an id)
 * @route GET /contents/all
 * @group Contents
*/
ContentController.get('/all', async (_req, res) => {
	res.json(await exportAllToMarkdown())
})

/**
 * Return a pokemon as a markdown file
 * @route GET /contents/:pokemonId
 * @group Contents
 * @param {string} pokemonId.path.required - Pokemon ID
*/
ContentController.get('/:pokemonId', async (req, res) => {
	const id = IdParam.parse(req.params.pokemonId)
	const [pokemon, moves] = await Promise.all([getPokemon(id), getMoves(id)])

	res.attachment(markdownFileName(pokemon))
	res.type('text/markdown; charset=utf-8')
	res.send(toMarkdown(pokemon, moves))
})

export { ContentController }
