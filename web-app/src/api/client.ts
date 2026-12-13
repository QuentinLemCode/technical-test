import { API_URL } from '../config'
import type { Battle, HealthResponse, ImportStatus, PokemonListResponse, RoundResult, SuggestionsResponse, Teams } from '../types'

/** Error with the message written by the backend, ready to show */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_URL}. Is the backend running, and does its CORS_ORIGINS include ${window.location.origin}?`)
  }
  if (!response.ok) throw await toApiError(response)
  return response.json() as Promise<T>
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  return new ApiError(response.status, body?.error ?? `Request failed (HTTP ${response.status})`)
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) })

/**
 * POST, then read the plain text answer as it is written by the Virtual game master.
 * `onText` is called with each new piece of text. Resolves with the response headers once the stream ends.
 */
async function streamText(path: string, body: unknown, onText: (text: string) => void, signal: AbortSignal): Promise<Headers> {
  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new ApiError(0, `Cannot reach the API at ${API_URL}. Is the backend running?`)
  }
  if (!response.ok || !response.body) throw await toApiError(response)

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return response.headers
    onText(value)
  }
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  listPokemons: () => request<PokemonListResponse>('/pokemons'),
  restartImport: () => post<ImportStatus>('/pokemons/import'),
  markdownUrl: (id: number) => `${API_URL}/contents/${id}`,

  createBattle: (teams: Teams) => post<Battle>('/battles', teams),
  playRound: (battleId: string) => post<RoundResult>(`/battles/${battleId}/rounds`),

  battleSuggestions: (fresh = false) => request<SuggestionsResponse>(`/battles/suggestions${fresh ? '?fresh=true' : ''}`),

  /** Story mode: the whole battle narrated by the Virtual game master, streamed */
  async streamBattle(teams: Teams, onText: (text: string) => void, signal: AbortSignal): Promise<void> {
    await streamText('/battles/stream', teams, onText, signal)
  },

  /**
   * Chat with the Virtual game master. Send back the returned session id with the
   * next message to continue the same conversation. `facts` lists the Pokémon whose
   * Pokédex facts the backend added to the question.
   */
  async chat(message: string, sessionId: string | null, onText: (text: string) => void, signal: AbortSignal) {
    const headers = await streamText('/chat', { message, sessionId }, onText, signal)
    return {
      sessionId: headers.get('X-Session-Id') ?? sessionId,
      facts: headers.get('X-Pokedex-Facts')?.split(',').filter(Boolean) ?? [],
    }
  },
}
