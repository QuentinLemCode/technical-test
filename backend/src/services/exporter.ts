import { mkdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { config } from '../config'
import { pokemonRepository } from '../db/pokemonRepository'
import { markdownFileName, toMarkdown, TYPE_CHART_FILE, typeChartMarkdown } from './markdown'
import { waitForImport } from './pokedexImport'

export interface ExportResult {
	count: number
	folder: string
}

let running: Promise<ExportResult> | null = null

/**
 * Write one Markdown file per Pokémon, plus the type chart, into the export folder (ready to import into a brain).
 * Reuses exactly the same `toMarkdown` as `GET /contents/:id`.
 * Two simultaneous calls share the same run instead of writing the same files twice.
 */
export function exportAllToMarkdown(): Promise<ExportResult> {
	running ??= runExport().finally(() => {
		running = null
	})
	return running
}

async function runExport(): Promise<ExportResult> {
	await waitForImport()

	const folder = resolve(config.EXPORT_DIR)
	await mkdir(folder, { recursive: true })

	const pokemons = await pokemonRepository.findAll()
	await Promise.all([
		...pokemons.map(async pokemon => {
			const moves = (await pokemonRepository.findMoves(pokemon.id)) ?? []
			await writeFile(join(folder, markdownFileName(pokemon)), toMarkdown(pokemon, moves))
		}),
		writeFile(join(folder, TYPE_CHART_FILE), typeChartMarkdown(pokemons))
	])

	// The Pokémon files, plus the type chart
	return { count: pokemons.length + 1, folder: config.EXPORT_DIR }
}
