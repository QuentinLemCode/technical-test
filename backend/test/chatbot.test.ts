import { describe, expect, it, vi } from 'vitest'
import { readAll, VirtualBrainChatbot } from '../src/services/chatbot'

const tokenResponse = (accessToken: string) =>
	Response.json({ accessToken, refreshToken: 'r', expiresIn: 3600, chatbotId: 'bot-1' })

const streamResponse = (text: string, sessionId = 'session-1') =>
	new Response(text, { headers: { 'x-session-id': sessionId } })

function setup(...responses: Response[]) {
	const fetchMock = vi.fn<typeof fetch>()
	responses.forEach(response => fetchMock.mockResolvedValueOnce(response))
	let now = 0
	const chatbot = new VirtualBrainChatbot({ apiKey: 'vb_ak_test', baseUrl: 'https://api.test', fetch: fetchMock, now: () => now })
	return { chatbot, fetchMock, advance: (ms: number) => { now += ms } }
}

const calledPaths = (fetchMock: ReturnType<typeof vi.fn>) =>
	fetchMock.mock.calls.map(([url]) => String(url).replace('https://api.test', ''))

describe('VirtualBrainChatbot', () => {
	it('exchanges the API key, streams the answer and returns the session id', async () => {
		const { chatbot, fetchMock } = setup(tokenResponse('t1'), streamResponse('Hello trainer'))

		const answer = await chatbot.ask('Who wins?')

		expect(await readAll(answer.stream)).toBe('Hello trainer')
		expect(answer.sessionId).toBe('session-1')
		expect(calledPaths(fetchMock)).toEqual(['/v1/auth/api-key/token', '/v1/open-completion/bot-1/query'])
		const [, init] = fetchMock.mock.calls[1]
		expect(new Headers(init?.headers).get('authorization')).toBe('Bearer t1')
		expect(new Headers(init?.headers).has('x-session-id')).toBe(false)
	})

	it('reuses the token and sends the session id back', async () => {
		const { chatbot, fetchMock } = setup(tokenResponse('t1'), streamResponse('a'), streamResponse('b'))

		await chatbot.ask('round 1')
		await chatbot.ask('round 2', { sessionId: 'session-1' })

		expect(calledPaths(fetchMock).filter(path => path.includes('auth'))).toHaveLength(1)
		expect(new Headers(fetchMock.mock.calls[2][1]?.headers).get('x-session-id')).toBe('session-1')
	})

	it('renews the token shortly before it expires', async () => {
		const { chatbot, fetchMock, advance } = setup(tokenResponse('t1'), streamResponse('a'), tokenResponse('t2'), streamResponse('b'))

		await chatbot.ask('first')
		advance(3600_000 - 30_000)
		await chatbot.ask('second')

		expect(new Headers(fetchMock.mock.calls[3][1]?.headers).get('authorization')).toBe('Bearer t2')
	})

	it('gets a new token and retries once on 401', async () => {
		const { chatbot, fetchMock } = setup(tokenResponse('t1'), new Response(null, { status: 401 }), tokenResponse('t2'), streamResponse('ok'))

		const answer = await chatbot.ask('hello')

		expect(await readAll(answer.stream)).toBe('ok')
		expect(fetchMock).toHaveBeenCalledTimes(4)
	})

	it('turns a rate limit into a clear 429', async () => {
		const { chatbot } = setup(tokenResponse('t1'), new Response(null, { status: 429 }))
		await expect(chatbot.ask('hello')).rejects.toMatchObject({ status: 429, message: expect.stringContaining('too many requests') })
	})
})
