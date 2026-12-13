import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../api/client'

/**
 * Conversation with the Virtual game master.
 * The backend returns a session id with the first answer; sending it back with each
 * message lets VirtualBrain remember the conversation. "New chat" forgets it.
 */

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  text: string
  error?: string
  /** Pokémon whose Pokédex facts were sent with the question */
  facts?: string[]
}

export type ChatStatus = 'idle' | 'streaming'

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>('idle')
  const sessionId = useRef<string | null>(null)
  const controller = useRef<AbortController | null>(null)
  const lastId = useRef(0)

  // Leaving the page stops the current answer
  useEffect(() => () => controller.current?.abort(), [])

  const updateAnswer = (id: number, change: (message: ChatMessage) => ChatMessage) =>
    setMessages((current) => current.map((message) => (message.id === id ? change(message) : message)))

  const send = useCallback(async (text: string) => {
    const message = text.trim()
    if (!message || controller.current) return

    const answerId = (lastId.current += 2)
    setMessages((current) => [
      ...current,
      { id: answerId - 1, role: 'user', text: message },
      { id: answerId, role: 'assistant', text: '' },
    ])
    setStatus('streaming')
    controller.current = new AbortController()

    try {
      const result = await api.chat(
        message,
        sessionId.current,
        (chunk) => updateAnswer(answerId, (answer) => ({ ...answer, text: answer.text + chunk })),
        controller.current.signal,
      )
      sessionId.current = result.sessionId
      updateAnswer(answerId, (answer) => ({ ...answer, facts: result.facts }))
    } catch (error) {
      if (!controller.current?.signal.aborted) {
        const text = error instanceof Error ? error.message : 'The Virtual game master did not answer'
        updateAnswer(answerId, (answer) => ({ ...answer, error: text }))
      }
    } finally {
      controller.current = null
      setStatus('idle')
    }
  }, [])

  const stop = useCallback(() => controller.current?.abort(), [])

  const reset = useCallback(() => {
    controller.current?.abort()
    sessionId.current = null
    setMessages([])
  }, [])

  return { messages, status, send, stop, reset }
}
