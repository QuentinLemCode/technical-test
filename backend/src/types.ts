/**
 * Domain types shared by the backend and the web app.
 * The web app imports this file with `import type`, so it must stay free of runtime code and imports.
 */

/* --------------------------------- Pokémon -------------------------------- */

export interface PokemonType {
	name: string
	image: string
}

export interface StatBlock {
	HP: number
	attack: number
	defense: number
	special_attack: number
	special_defense: number
	speed: number
}

export type DamageRelation =
	| 'neutral'
	| 'resistant'
	| 'twice_resistant'
	| 'vulnerable'
	| 'twice_vulnerable'
	| 'immune'

export interface Resistance {
	name: string
	damage_multiplier: number
	damage_relation: DamageRelation
}

export interface Ability {
	name: string
	slug: string
}

export interface Evolution {
	name: string
	pokedexId: number
}

export interface PokemonAbility {
	name: string
	/** Hidden abilities are rare in the games */
	hidden: boolean
}

/** What one of the Pokémon's own types does when it attacks */
export interface TypeOffense {
	type: string
	/** Defending types taking ×2 */
	superEffective: string[]
	/** Defending types taking ×½ */
	notVeryEffective: string[]
	/** Defending types taking ×0 */
	noEffect: string[]
}

/** A move the Pokémon learns by levelling up */
export interface LearnedMove {
	name: string
	type: string
	/** `null` for status moves and moves with a variable power */
	power: number | null
	accuracy: number | null
	damageClass: 'physical' | 'special' | 'status'
	level: number
}

export interface Pokemon {
	id: number
	pokedexId: number
	name: string
	image: string
	sprite: string
	slug: string
	stats: StatBlock
	apiTypes: PokemonType[]
	apiGeneration: number
	apiResistances: Resistance[]
	resistanceModifyingAbilitiesForApi: Ability
	apiEvolutions: Evolution[]
	apiPreEvolution: string | 'none'
	apiResistancesWithAbilities: Resistance[]
	/** Category from the Pokédex, e.g. "Flame Pokémon" */
	genus: string
	/** Latest English Pokédex entry */
	description: string
	/** Meters */
	height: number
	/** Kilograms */
	weight: number
	abilities: PokemonAbility[]
	legendary: boolean
	mythical: boolean
	typeOffense: TypeOffense[]
}

/* ------------------------------ Pokédex import ----------------------------- */

export type ImportState = 'idle' | 'running' | 'done' | 'failed'

export interface ImportStatus {
	state: ImportState
	/** Pokémon stored in the database */
	loaded: number
	total: number
	failedIds: number[]
	startedAt: string | null
	finishedAt: string | null
}

export interface PokemonListResponse {
	import: ImportStatus
	pokemons: Pokemon[]
}

export interface HealthResponse {
	status: 'ok'
	/** `demo` when no VirtualBrain API key is configured */
	llm: 'live' | 'demo'
	import: ImportStatus
}

/* --------------------------------- Battles -------------------------------- */

export type Side = 'red' | 'blue'

export interface Teams {
	red: number[]
	blue: number[]
}

export interface Move {
	name: string
	type: string
	power: number
	/** Percentage, `null` means the move never misses */
	accuracy: number | null
	damageClass: 'physical' | 'special'
}

export interface Fighter {
	pokemonId: number
	name: string
	image: string
	types: string[]
	stats: StatBlock
	/** Damage multiplier taken from each attacking type, e.g. { water: 2, fire: 0.5 } */
	weaknesses: Record<string, number>
	maxHp: number
	hp: number
	moves: Move[]
}

export interface Team {
	fighters: Fighter[]
	/** Index of the fighter currently on the field */
	active: number
}

export interface Battle {
	id: string
	/** Number of rounds already played */
	round: number
	teams: Record<Side, Team>
	winner: Side | null
	finished: boolean
}

export interface FighterRef {
	side: Side
	index: number
	name: string
}

export type BattleEvent =
	| {
		kind: 'attack'
		attacker: FighterRef
		defender: FighterRef
		move: Move
		missed: boolean
		damage: number
		/** Type multiplier: 0, 0.25, 0.5, 1, 2 or 4 */
		effectiveness: number
		defenderHp: number
	}
	| { kind: 'ko', fighter: FighterRef }
	| { kind: 'switch', fighter: FighterRef }
	| { kind: 'end', winner: Side, reason: 'ko' | 'max_rounds' }

export interface MoveChoices {
	red: string
	blue: string
	/** Short explanation written by the LLM */
	reason: string
	/** Sides whose LLM choice was unusable and replaced by the strongest move */
	fallback: Side[]
}

export interface RoundResult {
	battle: Battle
	choices: MoveChoices
	events: BattleEvent[]
}

/* ---------------------------- Battle suggestions --------------------------- */

export interface BattleSuggestion {
	title: string
	/** Why this battle is worth watching, written by the Virtual game master */
	why: string
	red: number[]
	blue: number[]
}

export interface SuggestionsResponse {
	suggestions: BattleSuggestion[]
	generatedAt: string
}
