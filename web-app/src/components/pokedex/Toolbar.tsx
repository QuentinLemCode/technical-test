import { useEffect, useRef } from 'react'
import { HiListBullet, HiMagnifyingGlass, HiOutlineSquares2X2, HiXMark } from 'react-icons/hi2'
import { displayName, POKEMON_TYPES, readableTextColor, typeColor } from '../../lib/pokemon'
import type { ViewMode } from './PokemonGrid'

interface ToolbarProps {
  search: string
  onSearch: (value: string) => void
  types: string[]
  onToggleType: (type: string) => void
  onClear: () => void
  shown: number
  total: number
  view: ViewMode
  onViewChange: (view: ViewMode) => void
  /** Off while the arena is open */
  shortcutEnabled: boolean
}

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent)

const VIEWS = [
  { value: 'grid', label: 'Grid view', Icon: HiOutlineSquares2X2 },
  { value: 'list', label: 'List view', Icon: HiListBullet },
] as const

export function Toolbar(props: ToolbarProps) {
  const { search, onSearch, types, onToggleType, onClear, shown, total, view, onViewChange, shortcutEnabled } = props
  const input = useRef<HTMLInputElement>(null)
  const filtering = search !== '' || types.length > 0

  // ⌘K / Ctrl+K focuses the search from anywhere on the page
  useEffect(() => {
    if (!shortcutEnabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [shortcutEnabled])

  return (
    <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-slate-200/70 bg-slate-50/85 px-4 py-3 backdrop-blur-xl dark:border-slate-800/70 dark:bg-slate-950/85 sm:-mx-6 sm:px-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1 md:max-w-sm">
          <span className="sr-only">Search a Pokémon</span>
          <HiMagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            ref={input}
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            // Escape clears the search, a second Escape leaves the field
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              if (search) onSearch('')
              else event.currentTarget.blur()
            }}
            placeholder="Search by name or number…"
            aria-keyshortcuts="Meta+K Control+K"
            className="w-full rounded-full border border-slate-200 bg-white py-2.5 pl-11 pr-16 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-900 [&::-webkit-search-cancel-button]:hidden"
          />
          {search ? (
            <button
              onClick={() => onSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <HiXMark className="h-4 w-4" />
            </button>
          ) : (
            <kbd
              aria-hidden
              className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-slate-400 dark:border-slate-700 dark:bg-slate-800 sm:inline-flex"
            >
              {IS_MAC ? '⌘' : 'Ctrl'} K
            </kbd>
          )}
        </label>

        <div className="flex items-center justify-between gap-3 text-sm md:ml-auto">
          <span className="text-slate-500 dark:text-slate-400">
            <strong className="font-semibold text-slate-800 dark:text-slate-100">{shown}</strong> of {total} Pokémon
          </span>
          <div className="flex items-center gap-3">
            {filtering && (
              <button onClick={onClear} className="font-semibold text-indigo-500 hover:text-indigo-600">
                Reset filters
              </button>
            )}
            <div role="group" aria-label="Display" className="flex rounded-full border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              {VIEWS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  onClick={() => onViewChange(value)}
                  aria-pressed={view === value}
                  aria-label={label}
                  title={label}
                  className={`rounded-full p-1.5 transition ${
                    view === value ? 'bg-indigo-500 text-white shadow' : 'text-slate-500 hover:text-indigo-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible" role="group" aria-label="Filter by type">
        {POKEMON_TYPES.map((type) => {
          const active = types.includes(type)
          const color = typeColor(type)
          return (
            <button
              key={type}
              onClick={() => onToggleType(type)}
              aria-pressed={active}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition hover:-translate-y-px ${
                active ? 'border-transparent shadow-md' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
              style={active ? { backgroundColor: color, color: readableTextColor(color) } : undefined}
            >
              {!active && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />}
              {displayName(type)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
