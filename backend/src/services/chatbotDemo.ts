import { randomUUID } from 'node:crypto'
import { sleep } from '../lib/async'
import { displayName } from '../lib/format'
import type { AskOptions, Chatbot, ChatbotAnswer } from './chatbot'
import type { PromptContext, StoryContext, TurnContext } from './prompts'

/**
 * Offline stand-in for the Virtual game master, used when no API key is configured.
 * It reads the JSON "battle data" block every prompt ends with, and answers with
 * a canned story, random moves or a few battle ideas, streamed word by word like the real API.
 * Free chat questions get a short explanation.
 * The UI clearly says when this mode is on.
 */
export class DemoChatbot implements Chatbot {
	readonly mode = 'demo'

	async ask(query: string, { sessionId, signal }: AskOptions = {}): Promise<ChatbotAnswer> {
		const context = readContext(query)
		const text = context?.kind === 'turn' ? chooseMoves(context)
			: context?.kind === 'story' ? tellStory(context)
				: context?.kind === 'suggestions' ? suggestBattles(context.count)
					: CHAT_ANSWER

		return { sessionId: sessionId ?? `demo-${randomUUID()}`, stream: streamWords(text, signal) }
	}
}

const CHAT_ANSWER = [
	'**Demo mode:** I am the offline stand-in of the Virtual game master, so I cannot answer real questions.',
	'',
	'Add a `VIRTUALBRAIN_API_KEY` to `backend/.env` and restart the backend to chat with the real one, which knows the 898 Pokémon of its knowledge base.'
].join('\n')

const DEMO_BATTLES = [
	{ title: 'Bug versus steel bird', red: ['Orbeetle'], blue: ['Corviknight'], why: 'Psychic power against a Flying/Steel wall that resists most of it.' },
	{ title: 'The original starters', red: ['Charizard', 'Venusaur'], blue: ['Blastoise', 'Pikachu'], why: 'Fire, Grass, Water and Electric: every type advantage is covered.' },
	{ title: 'Ghost in the mind', red: ['Gengar'], blue: ['Alakazam'], why: 'Two fast special attackers, and each can hit the other super effectively.' },
	{ title: 'Mime time', red: ['Mr. Mime', 'Mimikyu'], blue: ['Lucario'], why: 'Fairy tricksters against a Steel fighter that hits back hard.' },
	{ title: 'Dragons collide', red: ['Dragonite'], blue: ['Garchomp'], why: 'Dragon moves are super effective on both sides: whoever strikes first wins.' }
]

function suggestBattles(count: number): string {
	const battles = [...DEMO_BATTLES].sort(() => Math.random() - 0.5).slice(0, count)
	return JSON.stringify({ battles })
}

function readContext(query: string): PromptContext | null {
	const match = query.match(/```json\n([\s\S]*?)\n```/)
	try {
		return match ? JSON.parse(match[1]) : null
	} catch {
		return null
	}
}

const randomItem = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)]

function chooseMoves({ red, blue }: TurnContext): string {
	return JSON.stringify({
		red: randomItem(red.moves),
		blue: randomItem(blue.moves),
		reason: `(Demo mode) ${displayName(red.name)} and ${displayName(blue.name)} pick their moves at random.`
	})
}

function tellStory({ red, blue }: StoryContext): string {
	const winner = randomItem(['Red', 'Blue'])
	const [champion, challenger] = winner === 'Red' ? [red[0], blue[0]] : [blue[0], red[0]]
	return [
		'(Demo mode: add a VirtualBrain API key to get a real LLM story.)',
		'',
		`Round 1: The crowd roars as ${displayName(red[0])} and ${displayName(blue[0])} step into the arena. Both size each other up before the first blow.`,
		'',
		`Round 2: ${displayName(challenger)} strikes first with a fast attack, but ${displayName(champion)} holds its ground.`,
		'',
		`Round 3: ${displayName(champion)} finds an opening and lands a powerful hit. The arena shakes!`,
		'',
		`Round 4: Exhausted, ${displayName(challenger)} tries one last move, but it is not enough.`,
		'',
		`Winner: ${winner} team`
	].join('\n')
}

async function* streamWords(text: string, signal?: AbortSignal): AsyncIterable<string> {
	for (const word of text.split(/(?<= )/)) {
		if (signal?.aborted) return
		await sleep(25)
		yield word
	}
}
