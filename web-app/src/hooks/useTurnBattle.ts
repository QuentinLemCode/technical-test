import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import { prefersReducedMotion, sleep } from '../lib/motion'
import { displayName } from '../lib/pokemon'
import type { Battle, BattleEvent, FighterRef, MoveChoices, RoundResult, Side, Teams } from '../types'

/**
 * Turn-based mode. Each round:
 *   1. the backend asks the Virtual game master which moves to use and computes the round (`POST /battles/:id/rounds`)
 *   2. we replay the returned events one by one, so the user sees each hit, KO and switch
 *   3. we finally sync with the battle returned by the server, which is the source of truth
 */

export type Status = 'idle' | 'starting' | 'ready' | 'thinking' | 'animating' | 'finished'

/** The visual effect currently playing in the arena */
export type Effect =
  | { id: number, kind: 'attack', attacker: Side, defender: Side, damage: number, effectiveness: number, missed: boolean }
  | { id: number, kind: 'ko', side: Side }
  | { id: number, kind: 'switch', side: Side }

export interface LogEntry {
  id: number
  tone: Side | 'ai' | 'system' | 'warning'
  text: string
}

const name = (fighter: FighterRef) => displayName(fighter.name)

function effectivenessText(multiplier: number): string {
  if (multiplier === 0) return ' It has no effect…'
  if (multiplier > 1) return ' It’s super effective!'
  if (multiplier < 1) return ' It’s not very effective.'
  return ''
}

function describe(event: BattleEvent): Omit<LogEntry, 'id'> {
  switch (event.kind) {
    case 'attack': {
      const move = displayName(event.move.name)
      const text = event.missed
        ? `${name(event.attacker)} used ${move}… and missed!`
        : `${name(event.attacker)} used ${move}!${effectivenessText(event.effectiveness)} −${event.damage} HP`
      return { tone: event.attacker.side, text }
    }
    case 'ko':
      return { tone: event.fighter.side, text: `${name(event.fighter)} is knocked out!` }
    case 'switch':
      return { tone: event.fighter.side, text: `${name(event.fighter)} enters the arena!` }
    case 'end':
      return {
        tone: 'system',
        text: event.reason === 'ko'
          ? `The ${event.winner} team wins the battle!`
          : `Time is up! The ${event.winner} team wins with the most HP left.`,
      }
  }
}

/** Copy of the battle with one fighter's HP changed */
function withHp(battle: Battle, fighter: FighterRef, hp: number): Battle {
  const team = battle.teams[fighter.side]
  const fighters = team.fighters.map((f, i) => (i === fighter.index ? { ...f, hp } : f))
  return { ...battle, teams: { ...battle.teams, [fighter.side]: { ...team, fighters } } }
}

function withActive(battle: Battle, fighter: FighterRef): Battle {
  const team = battle.teams[fighter.side]
  return { ...battle, teams: { ...battle.teams, [fighter.side]: { ...team, active: fighter.index } } }
}

export function useTurnBattle(teams: Teams) {
  /** The battle as displayed: updated event by event during the animation */
  const [battle, setBattle] = useState<Battle | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [effect, setEffect] = useState<Effect | null>(null)
  const [log, setLog] = useState<LogEntry[]>([])
  const [error, setError] = useState<string | null>(null)
  /** Moves picked by the Virtual game master for the current round, highlighted in the UI */
  const [choices, setChoices] = useState<MoveChoices | null>(null)
  const [autoplay, setAutoplay] = useState(false)

  const mounted = useRef(true)
  const lastId = useRef(0)
  const nextId = () => ++lastId.current

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const addLog = useCallback((...entries: Omit<LogEntry, 'id'>[]) => {
    setLog((current) => [...current, ...entries.map((entry) => ({ ...entry, id: nextId() }))])
  }, [])

  const start = useCallback(async () => {
    setStatus('starting')
    setError(null)
    try {
      const created = await api.createBattle(teams)
      setBattle(created)
      addLog({ tone: 'system', text: 'The fighters enter the arena. The Virtual game master is ready to command both teams.' })
      setStatus('ready')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the battle')
      setStatus('idle')
    }
  }, [teams, addLog])

  const animate = useCallback(async ({ events }: RoundResult) => {
    const delay = prefersReducedMotion() ? 250 : 1100
    for (const event of events) {
      if (!mounted.current) return
      addLog(describe(event))

      if (event.kind === 'attack') {
        setBattle((current) => current && withHp(current, event.defender, event.defenderHp))
        setEffect({
          id: nextId(),
          kind: 'attack',
          attacker: event.attacker.side,
          defender: event.defender.side,
          damage: event.damage,
          effectiveness: event.effectiveness,
          missed: event.missed,
        })
      } else if (event.kind === 'ko') {
        setEffect({ id: nextId(), kind: 'ko', side: event.fighter.side })
      } else if (event.kind === 'switch') {
        setBattle((current) => current && withActive(current, event.fighter))
        setEffect({ id: nextId(), kind: 'switch', side: event.fighter.side })
      }
      await sleep(event.kind === 'end' ? 0 : delay)
    }
    setEffect(null)
  }, [addLog])

  const playRound = useCallback(async () => {
    if (!battle || status !== 'ready') return
    setStatus('thinking')
    setError(null)

    let result: RoundResult
    try {
      result = await api.playRound(battle.id)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The round failed')
      setAutoplay(false)
      setStatus('ready')
      return
    }

    const { choices } = result
    setChoices(choices)
    addLog({
      tone: 'ai',
      text: `Round ${result.battle.round}: red uses ${displayName(choices.red)}, blue uses ${displayName(choices.blue)}. “${choices.reason}”`,
    })
    if (choices.fallback.length > 0) {
      addLog({
        tone: 'warning',
        text: `The Virtual game master’s answer was not usable for the ${choices.fallback.join(' and ')} team, so the strongest move was used instead.`,
      })
    }

    setStatus('animating')
    await animate(result)
    if (!mounted.current) return
    setBattle(result.battle)
    setStatus(result.battle.finished ? 'finished' : 'ready')
  }, [battle, status, addLog, animate])

  // Autoplay: chain the rounds with a short pause between them
  useEffect(() => {
    if (!autoplay || status !== 'ready') return
    const timer = setTimeout(playRound, 700)
    return () => clearTimeout(timer)
  }, [autoplay, status, playRound])

  return { battle, status, effect, log, error, choices, autoplay, setAutoplay, start, playRound }
}
