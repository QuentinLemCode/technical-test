import { z } from 'zod'
import { config } from '../config'
import { HttpError } from '../errors'
import { DemoChatbot } from './chatbotDemo'

/**
 * Client for the VirtualBrain chatbot API (see the OpenAPI contract).
 *
 *   1. POST /v1/auth/api-key/token          API key → access token (valid 1 hour)
 *   2. POST /v1/open-completion/{id}/query  Bearer token → answer streamed as chunked text/plain
 *
 * Sessions: without `x-session-id` the API creates a session and returns its id in the
 * `X-Session-Id` response header. Sending it back keeps the conversation (used for turn-based battles).
 */

export interface ChatbotAnswer {
	/** Session to send back to continue the same conversation */
	sessionId: string | null
	/** The answer, chunk by chunk, as the LLM writes it */
	stream: AsyncIterable<string>
}

export interface AskOptions {
	sessionId?: string | null
	/** Aborts the upstream request, e.g. when the browser disconnects */
	signal?: AbortSignal
}

export interface Chatbot {
	readonly mode: 'live' | 'demo'
	ask(query: string, options?: AskOptions): Promise<ChatbotAnswer>
}

/** Concatenate a whole streamed answer */
export async function readAll(stream: AsyncIterable<string>): Promise<string> {
	let text = ''
	for await (const chunk of stream) text += chunk
	return text
}

const TokenResponse = z.object({
	accessToken: z.string(),
	expiresIn: z.number(),
	chatbotId: z.string()
})

interface AccessToken {
	value: string
	chatbotId: string
	expiresAt: number
}

const AUTH_TIMEOUT_MS = 10_000
const ANSWER_TIMEOUT_MS = 120_000
/** Renew the token a minute before it expires, so it never expires mid-request */
const TOKEN_MARGIN_MS = 60_000

export interface VirtualBrainOptions {
	apiKey: string
	baseUrl: string
	/** Injected in tests */
	fetch?: typeof fetch
	now?: () => number
}

export class VirtualBrainChatbot implements Chatbot {
	readonly mode = 'live'
	private token: AccessToken | null = null
	private pendingToken: Promise<AccessToken> | null = null
	private readonly fetch: typeof fetch
	private readonly now: () => number

	constructor(private readonly options: VirtualBrainOptions) {
		this.fetch = options.fetch ?? fetch
		this.now = options.now ?? Date.now
	}

	async ask(query: string, { sessionId = null, signal }: AskOptions = {}): Promise<ChatbotAnswer> {
		let response = await this.query(await this.getToken(), query, sessionId, signal)

		// The token may have been revoked or expired early: get a new one and retry once
		if (response.status === 401) {
			await response.body?.cancel()
			this.token = null
			response = await this.query(await this.getToken(), query, sessionId, signal)
		}

		if (!response.ok || !response.body) {
			await response.body?.cancel()
			throw toHttpError(response.status)
		}

		return {
			sessionId: response.headers.get('x-session-id') ?? sessionId,
			stream: decodeText(response.body)
		}
	}

	/** Reuse the current token; concurrent callers share a single exchange */
	private getToken(): Promise<AccessToken> {
		if (this.token && this.token.expiresAt - TOKEN_MARGIN_MS > this.now()) {
			return Promise.resolve(this.token)
		}
		this.pendingToken ??= this.exchangeApiKey().finally(() => {
			this.pendingToken = null
		})
		return this.pendingToken
	}

	/**
	 * We keep the API key, so when the token expires we simply exchange the key again.
	 * Using the refresh token would add state (rotation) without any benefit here.
	 */
	private async exchangeApiKey(): Promise<AccessToken> {
		const response = await this.request('/v1/auth/api-key/token', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ apiKey: this.options.apiKey }),
			signal: AbortSignal.timeout(AUTH_TIMEOUT_MS)
		})
		if (!response.ok) {
			await response.body?.cancel()
			throw toHttpError(response.status)
		}

		const body = TokenResponse.parse(await response.json())
		this.token = { value: body.accessToken, chatbotId: body.chatbotId, expiresAt: this.now() + body.expiresIn * 1000 }
		return this.token
	}

	private query(token: AccessToken, query: string, sessionId: string | null, signal?: AbortSignal) {
		const timeout = AbortSignal.timeout(ANSWER_TIMEOUT_MS)
		return this.request(`/v1/open-completion/${token.chatbotId}/query`, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				Authorization: `Bearer ${token.value}`,
				...(sessionId ? { 'x-session-id': sessionId } : {})
			},
			body: JSON.stringify({ query }),
			signal: signal ? AbortSignal.any([signal, timeout]) : timeout
		})
	}

	/** fetch, with network failures and timeouts turned into clear HTTP errors */
	private async request(path: string, init: RequestInit): Promise<Response> {
		try {
			return await this.fetch(`${this.options.baseUrl}${path}`, init)
		} catch (error) {
			if (error instanceof Error && error.name === 'TimeoutError') {
				throw new HttpError(504, 'The VirtualBrain API did not answer in time')
			}
			if (error instanceof Error && error.name === 'AbortError') throw error
			throw new HttpError(502, 'Could not reach the VirtualBrain API')
		}
	}
}

function toHttpError(status: number): HttpError {
	if (status === 429) return new HttpError(429, 'The Virtual game master is receiving too many requests, try again in a few seconds')
	if (status === 401 || status === 403) return new HttpError(502, 'The VirtualBrain API rejected our credentials (check VIRTUALBRAIN_API_KEY)')
	if (status === 404) return new HttpError(502, 'Chatbot not found on VirtualBrain')
	return new HttpError(502, `The VirtualBrain API failed (HTTP ${status})`)
}

/** Bytes → text, chunk by chunk (a character can be split across two chunks, the decoder handles it) */
async function* decodeText(body: ReadableStream<Uint8Array>): AsyncIterable<string> {
	const decoder = new TextDecoder()
	for await (const chunk of body) {
		const text = decoder.decode(chunk, { stream: true })
		if (text) yield text
	}
	const rest = decoder.decode()
	if (rest) yield rest
}

/** Without an API key the app still works end to end, with an offline LLM stand-in */
export const chatbot: Chatbot = config.VIRTUALBRAIN_API_KEY
	? new VirtualBrainChatbot({ apiKey: config.VIRTUALBRAIN_API_KEY, baseUrl: config.VIRTUALBRAIN_API_URL })
	: new DemoChatbot()
