import type { ReactNode } from 'react'
import type { Effect } from '../../hooks/useTurnBattle'
import { displayName } from '../../lib/pokemon'
import type { Side } from '../../types'
import { TypeBadge } from '../ui/TypeBadge'
import { HpBar } from './HpBar'

/** What the stage needs to draw a fighter. HP is optional: story mode has none. */
export interface StageFighter {
  name: string
  image: string
  types: string[]
  hp?: number
  maxHp?: number
}

export interface StageTeam {
  fighters: StageFighter[]
  active: number
}

interface StageProps {
  red: StageTeam
  blue: StageTeam
  effect?: Effect | null
  /** Shown at the top centre, e.g. "Round 3" */
  label?: string
  children?: ReactNode
}

function Bench({ team }: { team: StageTeam }) {
  if (team.fighters.length < 2) return null
  return (
    <div className="mt-1.5 flex gap-1" aria-label="Team members">
      {team.fighters.map((fighter, i) => (
        <span
          key={i}
          title={displayName(fighter.name)}
          className={`h-2.5 w-2.5 rounded-full border ${
            fighter.hp === 0 ? 'border-slate-600 bg-slate-700' : 'border-white/70 bg-white'
          } ${i === team.active ? 'ring-2 ring-white/40 ring-offset-1 ring-offset-slate-900' : ''}`}
        />
      ))}
    </div>
  )
}

function Plate({ fighter, team, side }: { fighter: StageFighter, team: StageTeam, side: Side }) {
  return (
    <div
      className={`w-40 rounded-2xl border bg-slate-900/80 p-2.5 shadow-xl backdrop-blur sm:w-52 sm:p-3 ${
        side === 'red' ? 'border-rose-500/40' : 'border-sky-500/40'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="truncate font-display text-sm font-bold sm:text-base">{displayName(fighter.name)}</p>
        <span className={`text-[10px] font-bold uppercase ${side === 'red' ? 'text-rose-400' : 'text-sky-400'}`}>{side}</span>
      </div>
      <div className="mb-1.5 mt-1 flex gap-1">
        {fighter.types.map((type) => (
          <TypeBadge key={type} type={type} size="xs" />
        ))}
      </div>
      {fighter.hp !== undefined && fighter.maxHp !== undefined && <HpBar hp={fighter.hp} maxHp={fighter.maxHp} />}
      <Bench team={team} />
    </div>
  )
}

function FighterSpot({ side, team, effect }: { side: Side, team: StageTeam, effect?: Effect | null }) {
  const fighter = team.fighters[team.active]
  const attacking = effect?.kind === 'attack' && effect.attacker === side
  const hit = effect?.kind === 'attack' && effect.defender === side
  const fainted = fighter.hp === 0

  const animation = fainted ? 'animate-faint'
    : attacking ? (side === 'red' ? 'animate-lunge-right' : 'animate-lunge-left')
      : hit && effect.damage > 0 ? 'animate-shake' : ''

  return (
    <div className={`absolute flex items-end gap-2 sm:gap-4 ${side === 'red' ? 'bottom-[6%] left-[3%]' : 'right-[3%] top-[16%] flex-row-reverse items-start sm:top-[6%]'}`}>
      {/* key: a new fighter replays the entrance animation */}
      <div key={`${side}-${team.active}`} className="relative animate-enter">
        <div aria-hidden className={`absolute -bottom-1 left-1/2 h-6 w-[115%] -translate-x-1/2 rounded-[100%] blur-[2px] ${side === 'red' ? 'bg-rose-500/30' : 'bg-sky-500/30'}`} />
        <div className={animation}>
          <img
            src={fighter.image}
            alt={displayName(fighter.name)}
            className={`relative object-contain transition-[filter] duration-300 ${
              side === 'red' ? 'h-32 w-32 -scale-x-100 sm:h-52 sm:w-52' : 'h-28 w-28 sm:h-40 sm:w-40'
            } ${hit && effect.damage > 0 ? 'drop-shadow-[0_0_28px_rgba(244,63,94,0.95)]' : 'drop-shadow-[0_12px_20px_rgba(0,0,0,0.5)]'} ${
              fainted ? '' : 'animate-float'
            }`}
          />
        </div>
        {hit && (
          <span
            key={effect.id}
            className="pointer-events-none absolute left-1/2 top-1/4 -translate-x-1/2 animate-damage-pop font-display text-3xl font-black text-white [text-shadow:0_2px_12px_rgba(244,63,94,0.9)] sm:text-4xl"
          >
            {effect.missed ? 'Miss' : effect.damage === 0 ? '0' : `−${effect.damage}`}
          </span>
        )}
      </div>
      <Plate fighter={fighter} team={team} side={side} />
    </div>
  )
}

function Callout({ effect }: { effect?: Effect | null }) {
  if (effect?.kind !== 'attack') return null
  const text = effect.missed ? 'Missed!'
    : effect.effectiveness === 0 ? 'No effect!'
      : effect.effectiveness > 1 ? 'Super effective!'
        : effect.effectiveness < 1 ? 'Not very effective…' : null
  if (!text) return null

  const color = effect.effectiveness > 1 && !effect.missed ? 'from-amber-300 to-rose-400' : 'from-slate-200 to-slate-400'
  return (
    <div key={effect.id} className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <span className={`animate-callout bg-gradient-to-r bg-clip-text font-display text-3xl font-black uppercase italic text-transparent sm:text-5xl ${color}`}>
        {text}
      </span>
    </div>
  )
}

/** The battlefield: background, both active fighters with their plates, and hit effects */
export function Stage({ red, blue, effect, label, children }: StageProps) {
  return (
    <div className="relative h-[360px] overflow-hidden rounded-[2rem] bg-[radial-gradient(ellipse_at_top,_#312e81_0%,_#0f172a_55%,_#020617_100%)] shadow-2xl ring-1 ring-white/10 sm:h-[460px]">
      {/* Glowing floor grid in perspective */}
      <div
        aria-hidden
        className="absolute inset-x-[-50%] bottom-0 h-1/2 origin-bottom opacity-70 [background-image:linear-gradient(rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.12)_1px,transparent_1px)] [background-size:48px_48px] [transform:perspective(420px)_rotateX(62deg)]"
      />
      <div aria-hidden className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-rose-600/25 blur-3xl" />
      <div aria-hidden className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-500/25 blur-3xl" />

      {label && (
        <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full border border-white/10 bg-slate-950/60 px-4 py-1 font-display text-sm font-bold tracking-wide backdrop-blur">
          {label}
        </div>
      )}

      <FighterSpot side="blue" team={blue} effect={effect} />
      <FighterSpot side="red" team={red} effect={effect} />
      <Callout effect={effect} />
      {children}
    </div>
  )
}
