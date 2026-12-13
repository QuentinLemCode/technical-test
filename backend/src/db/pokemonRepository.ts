import type { PokedexEntry } from '../services/pokeapi'
import type { LearnedMove, Pokemon } from '../types'
import { db } from './database'

/**
 * The only place that knows about SQL.
 * Each Pokémon is stored as a JSONB document: we always read it whole, so no need for more columns.
 */
export const pokemonRepository = {
	/** Store a Pokémon and its moves together (a transaction: never one without the other) */
	async save({ pokemon, moves }: PokedexEntry): Promise<void> {
		await db().transaction(async tx => {
			await tx.query(
				`INSERT INTO pokemons (id, name, data, imported_at) VALUES ($1, $2, $3, now())
				 ON CONFLICT (id) DO UPDATE SET name = excluded.name, data = excluded.data, imported_at = excluded.imported_at`,
				[pokemon.id, pokemon.name, JSON.stringify(pokemon)]
			)
			await tx.query(
				`INSERT INTO pokemon_moves (pokemon_id, data) VALUES ($1, $2)
				 ON CONFLICT (pokemon_id) DO UPDATE SET data = excluded.data`,
				[pokemon.id, JSON.stringify(moves)]
			)
		})
	},

	async findById(id: number): Promise<Pokemon | null> {
		const { rows } = await db().query<{ data: Pokemon }>('SELECT data FROM pokemons WHERE id = $1', [id])
		return rows[0]?.data ?? null
	},

	async findMoves(pokemonId: number): Promise<LearnedMove[] | null> {
		const { rows } = await db().query<{ data: LearnedMove[] }>('SELECT data FROM pokemon_moves WHERE pokemon_id = $1', [pokemonId])
		return rows[0]?.data ?? null
	},

	async findAll(): Promise<Pokemon[]> {
		const { rows } = await db().query<{ data: Pokemon }>('SELECT data FROM pokemons ORDER BY id')
		return rows.map(row => row.data)
	},

	async count(): Promise<number> {
		const { rows } = await db().query<{ count: number }>('SELECT count(*)::int AS count FROM pokemons')
		return rows[0].count
	},

	/** Id and name of every stored Pokémon, without the documents */
	async names(): Promise<{ id: number, name: string }[]> {
		const { rows } = await db().query<{ id: number, name: string }>('SELECT id, name FROM pokemons ORDER BY id')
		return rows
	},

	/** Ids between 1 and `total` that are not stored yet */
	async missingIds(total: number): Promise<number[]> {
		const { rows } = await db().query<{ id: number }>(
			`SELECT ids.id FROM generate_series(1, $1::int) AS ids (id)
			 WHERE NOT EXISTS (SELECT 1 FROM pokemons WHERE pokemons.id = ids.id)
			 ORDER BY ids.id`,
			[total]
		)
		return rows.map(row => row.id)
	}
}
