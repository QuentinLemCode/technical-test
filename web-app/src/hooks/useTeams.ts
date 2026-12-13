import { useCallback, useMemo, useReducer } from 'react'
import type { Pokemon, Side } from '../types'

export const TEAM_SIZE = 3

export type TeamsState = Record<Side, Pokemon[]>

type Action =
  | { type: 'toggle', side: Side, pokemon: Pokemon }
  | { type: 'remove', side: Side, id: number }
  | { type: 'clear' }
  | { type: 'set', teams: TeamsState }

/**
 * Each team is managed on its own: the same Pokémon can be in both teams (a mirror match),
 * but only once per team. A full team refuses new members.
 */
export function teamsReducer(state: TeamsState, action: Action): TeamsState {
  switch (action.type) {
    case 'toggle': {
      const { side, pokemon } = action
      const team = state[side]
      if (team.some((p) => p.id === pokemon.id)) {
        return { ...state, [side]: team.filter((p) => p.id !== pokemon.id) }
      }
      if (team.length >= TEAM_SIZE) return state
      return { ...state, [side]: [...team, pokemon] }
    }
    case 'remove':
      return { ...state, [action.side]: state[action.side].filter((p) => p.id !== action.id) }
    case 'clear':
      return { red: [], blue: [] }
    case 'set':
      return { red: action.teams.red.slice(0, TEAM_SIZE), blue: action.teams.blue.slice(0, TEAM_SIZE) }
  }
}

export function useTeams() {
  const [teams, dispatch] = useReducer(teamsReducer, { red: [], blue: [] })

  // Ids in each team, for quick lookups in the cards
  const selection = useMemo<Record<Side, Set<number>>>(
    () => ({ red: new Set(teams.red.map((p) => p.id)), blue: new Set(teams.blue.map((p) => p.id)) }),
    [teams],
  )
  const full = useMemo<Record<Side, boolean>>(
    () => ({ red: teams.red.length >= TEAM_SIZE, blue: teams.blue.length >= TEAM_SIZE }),
    [teams],
  )

  const toggle = useCallback((side: Side, pokemon: Pokemon) => dispatch({ type: 'toggle', side, pokemon }), [])
  const remove = useCallback((side: Side, id: number) => dispatch({ type: 'remove', side, id }), [])
  const clear = useCallback(() => dispatch({ type: 'clear' }), [])
  /** Replace both teams at once, e.g. with a battle idea */
  const set = useCallback((teams: TeamsState) => dispatch({ type: 'set', teams }), [])

  return {
    teams,
    selection,
    full,
    toggle,
    remove,
    clear,
    set,
    canFight: teams.red.length > 0 && teams.blue.length > 0,
  }
}
