import { z } from 'zod'

/**
 * Environment variables, validated once at startup.
 * A missing or invalid value stops the server with a clear message instead of failing later.
 */
const EnvSchema = z.object({
	PORT: z.coerce.number().int().positive().default(3001),
	/** Proxies in front of the API (nginx: 1; on Cloud Run: Google front end → nginx → Google front end, so 3) */
	TRUST_PROXY: z.coerce.number().int().min(0).default(1),
	CORS_ORIGINS: z.string().default('http://localhost:5173,http://127.0.0.1:5173'),
	VIRTUALBRAIN_API_KEY: z.string().trim().default(''),
	VIRTUALBRAIN_API_URL: z.url().default('https://chatbot-api.getvirtualbrain.com'),
	/** Local default: the `db` service of docker-compose.yml */
	DATABASE_URL: z.string().default('postgres://pokebattle:pokebattle@localhost:5432/pokebattle'),
	/** Import the Pokédex in the background when the API starts. On Cloud Run, a job does it instead. */
	IMPORT_ON_START: z.stringbool().default(true),
	EXPORT_DIR: z.string().default('pokemons-markdown')
})

const parsed = EnvSchema.safeParse(process.env)
if (!parsed.success) {
	throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`)
}

export const config = {
	...parsed.data,
	corsOrigins: parsed.data.CORS_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean)
}

/** The brief limits the app to the first 8 generations */
export const POKEMON_COUNT = 898
