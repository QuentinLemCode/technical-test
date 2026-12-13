import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { HiArrowPath, HiOutlineBookOpen, HiOutlinePaperAirplane, HiStop, HiXMark } from 'react-icons/hi2'
import { useHealth } from '../../api/queries'
import type { ChatMessage, ChatStatus } from '../../hooks/useChat'
import { displayName } from '../../lib/pokemon'
import { MarkdownText } from '../ui/MarkdownText'
import { GameMasterAvatar } from './GameMasterAvatar'

interface ChatPanelProps {
  messages: ChatMessage[]
  status: ChatStatus
  onSend: (message: string) => void
  onStop: () => void
  onReset: () => void
  onClose: () => void
}

const STARTERS = [
  'What happens if Orbeetle fights Corviknight?',
  'Which Pokémon would beat Charizard, and why?',
  'Build me a team of 3 Pokémon to beat a Water team',
  'What are Gengar’s strengths and weaknesses?',
]

const MAX_LENGTH = 1000

function Message({ message, streaming }: { message: ChatMessage, streaming: boolean }) {
  if (message.role === 'user') {
    return (
      <li className="ml-10 flex animate-enter justify-end">
        <p className="whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-br from-fuchsia-500 to-indigo-500 px-4 py-2.5 text-[15px] text-white shadow-md shadow-fuchsia-500/20">
          {message.text}
        </p>
      </li>
    )
  }
  return (
    <li className="mr-6 flex animate-enter gap-2.5">
      <GameMasterAvatar className="mt-1 h-8 w-8 shrink-0 text-base" />
      <div className="min-w-0 rounded-2xl rounded-tl-md border border-slate-200 bg-white px-4 py-2.5 shadow-sm dark:border-slate-700/70 dark:bg-slate-800/70">
        {message.text ? (
          <MarkdownText text={message.text} className="prose-sm text-[15px] dark:prose-invert prose-p:my-1.5" />
        ) : streaming ? (
          <span className="flex gap-1 py-2" aria-label="The Virtual game master is thinking">
            {[0, 150, 300].map((delay) => (
              <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-fuchsia-400" style={{ animationDelay: `${delay}ms` }} />
            ))}
          </span>
        ) : !message.error && (
          <span className="text-sm italic text-slate-400">Stopped.</span>
        )}
        {message.error && <p role="alert" className="text-sm text-rose-500">{message.error}</p>}
        {message.facts && message.facts.length > 0 && (
          <p
            title="Exact facts from the Pokédex (types, stats, multipliers) were sent with your question"
            className="mt-2 flex items-center gap-1.5 border-t border-slate-200 pt-2 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400"
          >
            <HiOutlineBookOpen className="h-3.5 w-3.5 shrink-0" />
            Checked in the Pokédex: {message.facts.map(displayName).join(', ')}
          </p>
        )}
      </div>
    </li>
  )
}

/** Side panel to chat freely with the Virtual game master (the VirtualBrain chatbot) */
export function ChatPanel({ messages, status, onSend, onStop, onReset, onClose }: ChatPanelProps) {
  const [draft, setDraft] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const { data: health } = useHealth()
  const streaming = status === 'streaming'

  // Focus the input on open; Escape closes; the page behind does not scroll
  useEffect(() => {
    input.current?.focus()
    const onKey = (event: globalThis.KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  // Follow the answer as it is written
  const lastText = messages.at(-1)?.text
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [messages.length, lastText])

  const submit = (event?: FormEvent) => {
    event?.preventDefault()
    if (streaming || !draft.trim()) return
    onSend(draft)
    setDraft('')
  }

  // Enter sends, Shift+Enter adds a new line
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) submit(event)
  }

  return (
    <>
      <div aria-hidden onClick={onClose} className="fixed inset-0 z-40 animate-enter bg-slate-950/30 backdrop-blur-sm" />
      <aside
        role="dialog"
        aria-modal
        aria-label="Chat with the Virtual game master"
        className="fixed inset-y-0 right-0 z-40 flex w-full animate-enter flex-col border-l border-slate-200 bg-slate-50 shadow-2xl dark:border-slate-800 dark:bg-slate-950 sm:w-[440px]"
      >
        <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <GameMasterAvatar className="h-10 w-10 text-xl" />
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg font-bold leading-tight">Virtual game master</h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {health?.llm === 'demo' ? 'Demo mode: no API key on the server' : 'Knows all 898 Pokémon · powered by VirtualBrain'}
            </p>
          </div>
          {messages.length > 0 && (
            <button onClick={onReset} title="New chat" aria-label="New chat" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200 dark:hover:bg-slate-800">
              <HiArrowPath className="h-5 w-5" />
            </button>
          )}
          <button onClick={onClose} title="Close (Esc)" aria-label="Close the chat" className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200 dark:hover:bg-slate-800">
            <HiXMark className="h-5 w-5" />
          </button>
        </header>

        <div ref={list} className="flex-1 overflow-y-auto px-4 py-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center pt-6 text-center">
              <GameMasterAvatar className="h-16 w-16 animate-float text-3xl" />
              <p className="mt-4 max-w-xs text-[15px] text-slate-600 dark:text-slate-300">
                Welcome to the PokeBattle arena! ⚔️ Ask me who would win a battle, which Pokémon counters another, or how to build a strong team.
              </p>
              <ul className="mt-6 w-full space-y-2">
                {STARTERS.map((question) => (
                  <li key={question}>
                    <button
                      onClick={() => onSend(question)}
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-left text-sm font-medium transition hover:-translate-y-0.5 hover:border-fuchsia-400 hover:shadow-md dark:border-slate-700/70 dark:bg-slate-900 dark:hover:border-fuchsia-400/60"
                    >
                      {question}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ol aria-live="polite" className="space-y-4">
              {messages.map((message, i) => (
                <Message key={message.id} message={message} streaming={streaming && i === messages.length - 1} />
              ))}
            </ol>
          )}
        </div>

        <form onSubmit={submit} className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="flex items-end gap-2 rounded-3xl border border-slate-200 bg-white p-1.5 pl-4 focus-within:border-fuchsia-400 focus-within:ring-4 focus-within:ring-fuchsia-500/15 dark:border-slate-700 dark:bg-slate-900">
            <textarea
              ref={input}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={MAX_LENGTH}
              placeholder="Ask about any Pokémon…"
              aria-label="Your question"
              className="max-h-32 min-h-[2.5rem] flex-1 resize-none bg-transparent py-2 text-[15px] outline-none focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-slate-400 [field-sizing:content]"
            />
            {streaming ? (
              <button type="button" onClick={onStop} title="Stop" aria-label="Stop the answer" className="rounded-full bg-slate-800 p-2.5 text-white dark:bg-slate-200 dark:text-slate-900">
                <HiStop className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send"
                className="rounded-full bg-gradient-to-br from-fuchsia-500 to-indigo-500 p-2.5 text-white transition enabled:hover:scale-105 disabled:opacity-40"
              >
                <HiOutlinePaperAirplane className="h-5 w-5" />
              </button>
            )}
          </div>
          <p className="mt-1.5 text-center text-[11px] text-slate-400">Enter to send · Shift+Enter for a new line</p>
        </form>
      </aside>
    </>
  )
}
