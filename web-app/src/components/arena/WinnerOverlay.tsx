import { useMemo } from 'react'
import { displayName } from '../../lib/pokemon'
import type { Side } from '../../types'

interface WinnerOverlayProps {
  winner: Side
  fighters: { name: string, image: string }[]
  subtitle: string
  onRematch: () => void
  onExit: () => void
  onDismiss: () => void
}

const CONFETTI_COLORS = ['#f43f5e', '#f59e0b', '#22c55e', '#0ea5e9', '#a855f7', '#facc15']

function Confetti() {
  // Computed once per overlay: random but stable across re-renders
  const pieces = useMemo(
    () => Array.from({ length: 48 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 1.5,
      duration: 2.5 + Math.random() * 2,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    })),
    [],
  )
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {pieces.map((piece, i) => (
        <span
          key={i}
          className="absolute top-0 h-3 w-2 animate-confetti rounded-sm opacity-0"
          style={{
            left: `${piece.left}%`,
            backgroundColor: piece.color,
            animationDuration: `${piece.duration}s`,
            animationDelay: `${piece.delay}s`,
          }}
        />
      ))}
    </div>
  )
}

export function WinnerOverlay({ winner, fighters, subtitle, onRematch, onExit, onDismiss }: WinnerOverlayProps) {
  const red = winner === 'red'
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal aria-label={`${winner} team wins`}>
      <Confetti />
      <div className="relative w-full max-w-md animate-enter rounded-[2rem] border border-white/10 bg-slate-900 p-8 text-center shadow-2xl">
        <p className="text-6xl">🏆</p>
        <h2
          className={`mt-3 bg-gradient-to-r bg-clip-text font-display text-4xl font-black text-transparent ${
            red ? 'from-rose-400 to-orange-300' : 'from-sky-400 to-indigo-300'
          }`}
        >
          {red ? 'Red' : 'Blue'} team wins!
        </h2>
        <p className="mt-2 text-sm text-slate-400">{subtitle}</p>

        <div className="mt-5 flex justify-center gap-2">
          {fighters.map((fighter) => (
            <img key={fighter.name} src={fighter.image} alt={displayName(fighter.name)} title={displayName(fighter.name)} className="h-20 w-20 animate-float object-contain drop-shadow-xl" />
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button onClick={onRematch} className="rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-6 py-2.5 font-semibold text-white shadow-lg hover:scale-105">
            Rematch
          </button>
          <button onClick={onExit} className="rounded-full border border-white/15 px-6 py-2.5 font-semibold text-slate-200 hover:bg-white/5">
            New teams
          </button>
        </div>
        <button onClick={onDismiss} className="mt-4 text-sm font-semibold text-slate-400 hover:text-slate-200">
          Review the battle
        </button>
      </div>
    </div>
  )
}
