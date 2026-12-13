import { HiCheck, HiPlus } from 'react-icons/hi2'
import { displayName } from '../../lib/pokemon'
import type { Pokemon, Side } from '../../types'

export interface TeamButtonsProps {
  pokemon: Pokemon
  inRed: boolean
  inBlue: boolean
  redFull: boolean
  blueFull: boolean
  onToggle: (side: Side, pokemon: Pokemon) => void
  /** `stretch`: the buttons share the full width (cards) */
  layout?: 'stretch' | 'compact'
}

const STYLES: Record<Side, { on: string, off: string, label: string }> = {
  red: {
    on: 'border-rose-500 bg-rose-500 text-white shadow-md shadow-rose-500/30',
    off: 'border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-300 dark:hover:bg-rose-500/10',
    label: 'Red',
  },
  blue: {
    on: 'border-sky-500 bg-sky-500 text-white shadow-md shadow-sky-500/30',
    off: 'border-sky-300 text-sky-600 hover:bg-sky-50 dark:border-sky-500/40 dark:text-sky-300 dark:hover:bg-sky-500/10',
    label: 'Blue',
  },
}

/** "Red" and "Blue" toggles: the same Pokémon can join one team, the other, or both */
export function TeamButtons({ pokemon, inRed, inBlue, redFull, blueFull, onToggle, layout = 'stretch' }: TeamButtonsProps) {
  const name = displayName(pokemon.name)
  const state: Record<Side, { selected: boolean, full: boolean }> = {
    red: { selected: inRed, full: redFull },
    blue: { selected: inBlue, full: blueFull },
  }

  return (
    <div className={`flex gap-1.5 ${layout === 'stretch' ? 'w-full' : 'flex-col sm:flex-row'}`}>
      {(['red', 'blue'] as const).map((side) => {
        const { selected, full } = state[side]
        const style = STYLES[side]
        const disabled = full && !selected
        return (
          <button
            key={side}
            type="button"
            onClick={() => onToggle(side, pokemon)}
            disabled={disabled}
            aria-pressed={selected}
            aria-label={selected ? `Remove ${name} from the ${side} team` : `Add ${name} to the ${side} team`}
            title={disabled ? `The ${side} team is full (3 Pokémon)` : undefined}
            className={`flex items-center justify-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${
              layout === 'stretch' ? 'flex-1' : ''
            } ${selected ? style.on : style.off}`}
          >
            {selected ? <HiCheck className="h-3.5 w-3.5" aria-hidden /> : <HiPlus className="h-3.5 w-3.5" aria-hidden />}
            {style.label}
          </button>
        )
      })}
    </div>
  )
}
