import { describe, expect, it } from 'vitest'
import type { Pokemon } from '../types'
import { teamsReducer, type TeamsState } from './useTeams'

const pokemon = (id: number) => ({ id, name: `p${id}` }) as Pokemon
const empty: TeamsState = { red: [], blue: [] }
const ids = (state: TeamsState) => ({ red: state.red.map((p) => p.id), blue: state.blue.map((p) => p.id) })

describe('teamsReducer', () => {
  it('adds a Pokémon to the chosen team, and removes it on a second toggle', () => {
    const added = teamsReducer(empty, { type: 'toggle', side: 'blue', pokemon: pokemon(6) })
    expect(ids(added)).toEqual({ red: [], blue: [6] })
    expect(ids(teamsReducer(added, { type: 'toggle', side: 'blue', pokemon: pokemon(6) }))).toEqual({ red: [], blue: [] })
  })

  it('allows the same Pokémon in both teams', () => {
    const red = teamsReducer(empty, { type: 'toggle', side: 'red', pokemon: pokemon(25) })
    const both = teamsReducer(red, { type: 'toggle', side: 'blue', pokemon: pokemon(25) })
    expect(ids(both)).toEqual({ red: [25], blue: [25] })
  })

  it('refuses a fourth member', () => {
    const full = [1, 2, 3].reduce((state, id) => teamsReducer(state, { type: 'toggle', side: 'red', pokemon: pokemon(id) }), empty)
    expect(teamsReducer(full, { type: 'toggle', side: 'red', pokemon: pokemon(4) })).toBe(full)
  })

  it('replaces both teams at once, capped at three each', () => {
    const teams = teamsReducer(empty, { type: 'set', teams: { red: [pokemon(1)], blue: [1, 2, 3, 4].map(pokemon) } })
    expect(teams.red.map((p) => p.id)).toEqual([1])
    expect(teams.blue.map((p) => p.id)).toEqual([1, 2, 3])
  })
})
