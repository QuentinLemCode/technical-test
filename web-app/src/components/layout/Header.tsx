import { HiOutlineChatBubbleLeftRight } from 'react-icons/hi2'
import { GameMasterBadge } from './GameMasterBadge'
import { ThemeSwitcher } from './ThemeSwitcher'

export function Header({ onOpenChat }: { onOpenChat: () => void }) {
  return (
    <header className="relative overflow-hidden">
      {/* Decorative glows */}
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-rose-500/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -top-16 right-0 h-72 w-96 rounded-full bg-indigo-500/20 blur-3xl" />

      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 pb-6 pt-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] sm:text-xs sm:tracking-[0.3em] text-indigo-500 dark:text-indigo-400">
            AI arena · powered by VirtualBrain
          </p>
          <h1 className="mt-1 font-display text-5xl font-bold tracking-tight sm:text-6xl">
            <span className="bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 bg-clip-text text-transparent">
              PokeBattle
            </span>
          </h1>
          <p className="mt-2 max-w-xl text-slate-500 dark:text-slate-400">
            Pick up to three Pokémon per team, then let the Virtual game master command the battle move by move, or narrate it live. Or just ask it anything about Pokémon.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenChat}
            className="flex items-center gap-2 whitespace-nowrap rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-fuchsia-500/30 transition hover:scale-105"
          >
            <HiOutlineChatBubbleLeftRight className="h-4 w-4" /> Ask the game master
          </button>
          <GameMasterBadge />
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  )
}
