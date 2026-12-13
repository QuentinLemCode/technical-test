import { PGlite } from '@electric-sql/pglite'
import { type Database, migrate, useDatabase, type Queryable } from '../src/db/database'

/**
 * A fresh database for a test file: PGlite is the real Postgres engine compiled to WebAssembly,
 * running inside Node. Same SQL as production, and `npm test` needs no server.
 */
export async function useTestDatabase(): Promise<Database> {
	const pg = new PGlite()
	const wrap = (client: Pick<PGlite, 'query'>): Queryable => ({
		query: async <T>(sql: string, params?: unknown[]) => ({ rows: (await client.query<T>(sql, params)).rows })
	})

	const database: Database = {
		...wrap(pg),
		transaction: work => pg.transaction(tx => work(wrap(tx))),
		close: () => pg.close()
	}
	useDatabase(database)
	await migrate(database)
	return database
}
