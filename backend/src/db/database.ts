import { Pool } from 'pg'
import { config } from '../config'

/**
 * PostgreSQL access. The rest of the code only sees this small interface, so the tests can plug in
 * PGlite (the real Postgres engine, running inside Node) instead of a server.
 */

export interface Queryable {
	query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>
}

export interface Database extends Queryable {
	/** Runs `work` in a transaction: committed if it resolves, rolled back if it throws */
	transaction<T>(work: (tx: Queryable) => Promise<T>): Promise<T>
	close(): Promise<void>
}

export function createPostgresDatabase(connectionString: string): Database {
	// Small pool: Cloud SQL's smallest instance accepts about 25 connections in total
	const pool = new Pool({ connectionString, max: 5 })
	pool.on('error', error => console.error('[db] idle client error', error))

	return {
		query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await pool.query(sql, params)).rows as T[] }),

		async transaction(work) {
			const client = await pool.connect()
			try {
				await client.query('BEGIN')
				const result = await work({ query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await client.query(sql, params)).rows as T[] }) })
				await client.query('COMMIT')
				return result
			} catch (error) {
				await client.query('ROLLBACK')
				throw error
			} finally {
				client.release()
			}
		},

		close: () => pool.end()
	}
}

let current: Database | null = null

/** The database, connected on first use from DATABASE_URL */
export function db(): Database {
	current ??= createPostgresDatabase(config.DATABASE_URL)
	return current
}

/** Replace the database (tests) */
export function useDatabase(database: Database): void {
	current = database
}

/**
 * Creates the tables if needed. Run by the API and by the import job at startup:
 * the advisory lock stops two of them from creating the tables at the same time.
 */
export async function migrate(database: Database = db()): Promise<void> {
	await database.transaction(async tx => {
		await tx.query('SELECT pg_advisory_xact_lock(4242)')
		await tx.query(`
			CREATE TABLE IF NOT EXISTS pokemons (
				id          INTEGER PRIMARY KEY,
				name        TEXT NOT NULL,
				data        JSONB NOT NULL,
				imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
			)
		`)
		// Moves are kept apart: the Pokédex list sent to the browser does not need them
		await tx.query(`
			CREATE TABLE IF NOT EXISTS pokemon_moves (
				pokemon_id INTEGER PRIMARY KEY REFERENCES pokemons (id) ON DELETE CASCADE,
				data       JSONB NOT NULL
			)
		`)
	})
}
