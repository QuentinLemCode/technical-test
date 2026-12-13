import { defineConfig } from 'vitest/config'

export default defineConfig({
	test: {
		env: {
			// Tests that need a database create their own (test/database.ts): this URL must never be used
			DATABASE_URL: 'postgres://nobody@127.0.0.1:1/none',
			IMPORT_ON_START: 'false',
			// Never call the real LLM
			VIRTUALBRAIN_API_KEY: ''
		}
	}
})
