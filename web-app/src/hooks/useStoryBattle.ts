import { useCallback, useRef, useState } from 'react'
import { api } from '../api/client'
import type { Side, Teams } from '../types'

type Status = 'idle' | 'streaming' | 'done' | 'error'

/** Story mode: the Virtual game master narrates the whole battle, displayed as it is written */
export function useStoryBattle(teams: Teams) {
  const [text, setText] = useState('')
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const controller = useRef<AbortController | null>(null)

  const start = useCallback(async () => {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current

    setText('')
    setError(null)
    setStatus('streaming')
    try {
      await api.streamBattle(teams, (chunk) => setText((previous) => previous + chunk), current.signal)
      setStatus('done')
    } catch (e) {
      if (current.signal.aborted) return
      setError(e instanceof Error ? e.message : 'The battle stream failed')
      setStatus('error')
    }
  }, [teams])

  /** Leaving the arena stops the stream, and the backend then stops the VirtualBrain call */
  const stop = useCallback(() => controller.current?.abort(), [])

  // The prompt asks the Virtual game master to end with "Winner: Red team" or "Winner: Blue team"
  const match = status === 'done' ? text.match(/winner\W*(red|blue)/i) : null
  const winner = match ? (match[1].toLowerCase() as Side) : null

  return { text, status, error, winner, start, stop }
}
