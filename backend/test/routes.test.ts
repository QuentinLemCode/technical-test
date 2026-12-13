import request from 'supertest'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../src/app'
import { pokemonRepository } from '../src/db/pokemonRepository'
import { useTestDatabase } from './database'
import { makePokemon } from './fixtures'

const app = createApp()

beforeAll(async () => {
	await useTestDatabase()
	await pokemonRepository.save({ pokemon: makePokemon(), moves: [] })
})

/** The Pokémon of the demo chatbot's battle ideas */
const DEMO_POKEMONS = ['orbeetle', 'corviknight', 'venusaur', 'blastoise', 'pikachu', 'gengar', 'alakazam', 'mr-mime', 'mimikyu-disguised', 'lucario', 'dragonite', 'garchomp']

describe('routes', () => {
	it('GET /pokemons returns the stored Pokémon and the import progress', async () => {
		const response = await request(app).get('/pokemons').expect(200)
		expect(response.body.pokemons).toHaveLength(1)
		expect(response.body.import).toMatchObject({ state: 'idle', loaded: 1, total: 898 })
	})

	it('GET /pokemons/:id reads from the database', async () => {
		const response = await request(app).get('/pokemons/6').expect(200)
		expect(response.body.pokemon.name).toBe('charizard')
	})

	it.each(['abc', '0', '899', '1.5'])('GET /pokemons/%s is a 400', async id => {
		const response = await request(app).get(`/pokemons/${id}`).expect(400)
		expect(response.body.error).toBeTypeOf('string')
	})

	it('GET /contents/:id downloads a Markdown file', async () => {
		const response = await request(app).get('/contents/6').expect(200)
		expect(response.headers['content-type']).toContain('text/markdown')
		expect(response.headers['content-disposition']).toBe('attachment; filename=0006-charizard.md')
		expect(response.text).toContain('# Charizard')
	})

	it('validates battle teams', async () => {
		const response = await request(app).post('/battles').send({ red: [], blue: [6, 6, 6, 6] }).expect(400)
		expect(response.body.error).toContain('red')
	})

	it('POST /chat streams the answer and returns the session id', async () => {
		const response = await request(app).post('/chat').send({ message: 'Who wins, Orbeetle or Corviknight?' }).expect(200)
		expect(response.headers['content-type']).toContain('text/plain')
		expect(response.headers['x-session-id']).toMatch(/^demo-/)
		expect(response.text).toContain('Demo mode')
	})

	it('POST /chat validates the message and the session id', async () => {
		await request(app).post('/chat').send({ message: '   ' }).expect(400)
		await request(app).post('/chat').send({ message: 'hi', sessionId: 'bad\nheader' }).expect(400)
	})

	it('GET /battles/suggestions returns battle ideas with Pokémon ids', async () => {
		for (const [i, name] of DEMO_POKEMONS.entries()) {
			await pokemonRepository.save({ pokemon: makePokemon({ id: 100 + i, name, slug: name }), moves: [] })
		}
		const response = await request(app).get('/battles/suggestions').expect(200)
		expect(response.body.suggestions).toHaveLength(4)
		for (const suggestion of response.body.suggestions) {
			expect(suggestion.title).toBeTypeOf('string')
			expect(suggestion.red.length).toBeGreaterThan(0)
			expect(suggestion.blue.length).toBeGreaterThan(0)
		}
	})

	it('GET /health reports the demo LLM when no key is configured', async () => {
		const response = await request(app).get('/health').expect(200)
		expect(response.body).toMatchObject({ status: 'ok', llm: 'demo' })
	})
})
