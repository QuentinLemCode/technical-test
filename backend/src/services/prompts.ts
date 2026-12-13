import { z } from 'zod'
import { displayName } from '../lib/format'
import type { Battle, BattleEvent, Fighter, MoveChoices, Pokemon, Side } from '../types'
import { activeFighter, opponent, strongestMove } from './battleEngine'

/**
 * Everything we say to the LLM, and how we read its answers.
 *
 * Each prompt ends with a fenced JSON "battle data" block. It gives the LLM unambiguous data,
 * and the offline demo chatbot reads it too.
 */

export interface StoryContext {
	kind: 'story'
	red: string[]
	blue: string[]
}

export interface TurnContext {
	kind: 'turn'
	red: { name: string, moves: string[] }
	blue: { name: string, moves: string[] }
}

export interface SuggestionsContext {
	kind: 'suggestions'
	count: number
}

export type PromptContext = StoryContext | TurnContext | SuggestionsContext

const dataBlock = (data: PromptContext) => `Battle data:\n\`\`\`json\n${JSON.stringify(data)}\n\`\`\``

const types = (names: string[]) => names.map(displayName).join('/')

/* ------------------------------ Story battle ------------------------------ */

function describePokemon(pokemon: Pokemon): string {
	const { HP, attack, defense, special_attack, special_defense, speed } = pokemon.stats
	return `${displayName(pokemon.name)} (${types(pokemon.apiTypes.map(t => t.name))}; HP ${HP}, Atk ${attack}, Def ${defense}, SpA ${special_attack}, SpD ${special_defense}, Spe ${speed})`
}

export function storyPrompt(red: Pokemon[], blue: Pokemon[]): string {
	return [
		'You are the commentator of a Pokémon arena. Narrate a battle between two teams.',
		'',
		`Red team: ${red.map(describePokemon).join(', ')}.`,
		`Blue team: ${blue.map(describePokemon).join(', ')}.`,
		'',
		'Rules:',
		'- Use what you know about each Pokémon (types, stats, weaknesses) from your knowledge base.',
		'- One Pokémon per team fights at a time, in the order given. When one is knocked out, the next of its team comes in.',
		'- Type advantages and speed must matter. Each Pokémon uses moves it can really learn.',
		'- Write between 4 and 8 short rounds, one paragraph each, starting with "Round N:".',
		'- Stay under 350 words, in English, lively but easy to follow.',
		'- End with a last line exactly like "Winner: Red team" or "Winner: Blue team".',
		'',
		dataBlock({ kind: 'story', red: red.map(p => p.name), blue: blue.map(p => p.name) })
	].join('\n')
}

/* --------------------------- Turn-based battle ---------------------------- */

const JSON_INSTRUCTION =
	'Answer with ONLY this JSON object, no other text: ' +
	'{"red": "<move of the red Pokémon>", "blue": "<move of the blue Pokémon>", "reason": "<one short sentence explaining both choices>"}'

function describeFighter(side: Side, fighter: Fighter): string {
	const moves = fighter.moves.map(move => `${move.name} (${move.type}, power ${move.power})`).join(', ')
	return `- ${side === 'red' ? 'Red' : 'Blue'}: ${displayName(fighter.name)} (${types(fighter.types)}), HP ${fighter.hp}/${fighter.maxHp}. Moves: ${moves}.`
}

export function describeEvent(event: BattleEvent): string {
	switch (event.kind) {
		case 'attack': {
			const attacker = displayName(event.attacker.name)
			const defender = displayName(event.defender.name)
			if (event.missed) return `${attacker} used ${event.move.name} but missed.`
			const effect = event.effectiveness === 0 ? ', no effect'
				: event.effectiveness > 1 ? ', super effective'
					: event.effectiveness < 1 ? ', not very effective' : ''
			return `${attacker} used ${event.move.name} on ${defender}${effect}: ${event.damage} damage, ${defender} has ${event.defenderHp} HP left.`
		}
		case 'ko': return `${displayName(event.fighter.name)} is knocked out!`
		case 'switch': return `${displayName(event.fighter.name)} enters the arena for the ${event.fighter.side} team.`
		case 'end': return `The ${event.winner} team wins.`
	}
}

/** One prompt per round, all in the same session, so the LLM remembers the battle so far */
export function turnPrompt(battle: Battle, lastEvents: BattleEvent[]): string {
	const red = activeFighter(battle, 'red')
	const blue = activeFighter(battle, 'blue')

	const intro = battle.round === 0
		? [
			'You are the battle AI of a turn-based Pokémon arena.',
			'Each round you choose ONE move for the active Pokémon of each team, playing both sides as well as you can (use type advantages, finish weak opponents).',
			'My application computes damage, HP and knock-outs, then sends you the result of the round.',
			'Use the move names exactly as written.',
			''
		]
		: ['Result of the last round:', ...lastEvents.map(event => `- ${describeEvent(event)}`), '']

	return [
		...intro,
		`Round ${battle.round + 1}. Current state:`,
		describeFighter('red', red),
		describeFighter('blue', blue),
		'',
		JSON_INSTRUCTION,
		'',
		dataBlock({
			kind: 'turn',
			red: { name: red.name, moves: red.moves.map(m => m.name) },
			blue: { name: blue.name, moves: blue.moves.map(m => m.name) }
		})
	].join('\n')
}

/* ---------------------------- Battle suggestions --------------------------- */

/**
 * The code picks the pool of Pokémon (variety, all in the Pokédex), the LLM picks the matchups.
 * Naming them also helps the knowledge base retrieve the right documents.
 */
export function suggestionsPrompt(theme: string, count: number, pool: Pokemon[]): string {
	return [
		`Suggest ${count} exciting Pokémon battles for my arena app. Theme: ${theme}.`,
		'',
		`Build them only from these Pokémon: ${pool.map(p => displayName(p.name)).join(', ')}.`,
		'',
		'Rules:',
		'- Each team has 1 to 3 Pokémon. Use your knowledge base for their types, stats and weaknesses.',
		'- Mix the formats: at least one 1 vs 1 and at least one 3 vs 3 battle.',
		'- Avoid using the same Pokémon in two battles.',
		'- Prefer close or surprising battles, where type matchups, speed or stats make it interesting.',
		'- Use the official English names of the Pokémon.',
		'',
		'Answer with ONLY this JSON object, no other text: ' +
		'{"battles": [{"title": "<catchy title, 6 words max>", "red": ["<Pokémon>"], "blue": ["<Pokémon>"], "why": "<one sentence on the key matchup>"}]}',
		'',
		dataBlock({ kind: 'suggestions', count })
	].join('\n')
}

/* ------------------------- Reading the LLM answer ------------------------- */

const ChoicesSchema = z.object({
	red: z.string(),
	blue: z.string(),
	reason: z.string().optional()
})

/** The LLM may wrap the JSON in text or markdown: take the outermost {...} */
export function extractJson(text: string): unknown {
	const start = text.indexOf('{')
	const end = text.lastIndexOf('}')
	if (start === -1 || end <= start) return null
	try {
		return JSON.parse(text.slice(start, end + 1))
	} catch {
		return null
	}
}

const normalizeMoveName = (name: string) => name.trim().toLowerCase().replace(/[\s_]+/g, '-')

/**
 * LLM output is untrusted input: it must be valid JSON, with moves the active Pokémon really has.
 * Anything else is replaced by the strongest move, and reported in `fallback` so the UI can show it.
 */
export function parseMoveChoices(answer: string, battle: Battle): MoveChoices {
	const parsed = ChoicesSchema.safeParse(extractJson(answer))
	const fallback: Side[] = []

	const choose = (side: Side): string => {
		const fighter = activeFighter(battle, side)
		const wanted = parsed.success ? normalizeMoveName(parsed.data[side]) : null
		const move = fighter.moves.find(m => m.name === wanted)
		if (move) return move.name

		fallback.push(side)
		return strongestMove(fighter, activeFighter(battle, opponent(side))).name
	}

	const red = choose('red')
	const blue = choose('blue')
	const reason = parsed.success && parsed.data.reason
		? parsed.data.reason.slice(0, 300)
		: 'The Virtual game master’s answer could not be used, so each Pokémon used its strongest move.'

	return { red, blue, reason, fallback }
}
