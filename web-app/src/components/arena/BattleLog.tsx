import { useEffect, useRef } from 'react'
import type { LogEntry } from '../../hooks/useTurnBattle'

const TONES: Record<LogEntry['tone'], string> = {
  red: 'border-rose-500 text-rose-100',
  blue: 'border-sky-500 text-sky-100',
  ai: 'border-violet-400 bg-violet-500/10 text-violet-100',
  warning: 'border-amber-400 bg-amber-500/10 text-amber-100',
  system: 'border-slate-500 text-slate-300',
}

export function BattleLog({ entries }: { entries: LogEntry[] }) {
  const list = useRef<HTMLOListElement>(null)

  // Keep the latest line in view
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' })
  }, [entries.length])

  return (
    <section className="rounded-3xl border border-white/10 bg-slate-900/70 p-4">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">Battle log</h2>
      <ol ref={list} aria-live="polite" className="max-h-64 space-y-1.5 overflow-y-auto pr-1 text-sm">
        {entries.map((entry) => (
          <li key={entry.id} className={`animate-enter rounded-r-lg border-l-4 px-3 py-1.5 ${TONES[entry.tone]}`}>
            {entry.tone === 'ai' && <span className="mr-1">🧠</span>}
            {entry.text}
          </li>
        ))}
      </ol>
    </section>
  )
}
