import { memo, type PointerEvent } from 'react'
import { HiOutlineArrowDownTray } from 'react-icons/hi2'
import { api } from '../../api/client'
import { prefersReducedMotion } from '../../lib/motion'
import { displayName, pokedexNumber, typeColor } from '../../lib/pokemon'
import { TypeBadge } from '../ui/TypeBadge'
import { StatBar } from './StatBar'
import { TeamButtons, type TeamButtonsProps } from './TeamButtons'

type PokemonCardProps = Omit<TeamButtonsProps, 'layout'>

/** Ring showing which team(s) the Pokémon belongs to */
function selectionRing(inRed: boolean, inBlue: boolean): string {
  if (inRed && inBlue) return 'ring-4 ring-fuchsia-500 shadow-fuchsia-500/40'
  if (inRed) return 'ring-4 ring-rose-500 shadow-rose-500/40'
  if (inBlue) return 'ring-4 ring-sky-500 shadow-sky-500/40'
  return ''
}

/** 3D tilt following the pointer, applied directly on the element (no re-render) */
function tilt(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || prefersReducedMotion()) return
  const card = event.currentTarget
  const box = card.getBoundingClientRect()
  const rotateX = ((event.clientY - box.top) / box.height - 0.5) * -8
  const rotateY = ((event.clientX - box.left) / box.width - 0.5) * 8
  card.style.transform = `perspective(900px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`
}

function resetTilt(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.transform = ''
}

function PokemonCardComponent(props: PokemonCardProps) {
  const { pokemon, inRed, inBlue } = props
  const name = displayName(pokemon.name)
  const types = pokemon.apiTypes.map((type) => type.name)
  const [main, second = main] = types.map(typeColor)

  return (
    <article
      onPointerMove={tilt}
      onPointerLeave={resetTilt}
      className={`content-auto group relative rounded-3xl p-[2px] shadow-lg transition-[transform,box-shadow] duration-300 ease-out hover:shadow-2xl ${selectionRing(inRed, inBlue)}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${main}, ${second})` }}
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[22px] bg-white p-3 dark:bg-slate-900">
        {/* Type-coloured glow behind the artwork */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60 transition-opacity group-hover:opacity-90"
          style={{ background: `radial-gradient(circle at 50% 45%, ${main}66, transparent 70%)` }}
        />

        <div className="relative flex items-center justify-between">
          <span className="font-mono text-xs font-semibold text-slate-400">{pokedexNumber(pokemon.id)}</span>
          <a
            href={api.markdownUrl(pokemon.id)}
            download
            title={`Download ${name} as Markdown`}
            aria-label={`Download ${name} as Markdown`}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-indigo-500 dark:hover:bg-slate-800"
          >
            <HiOutlineArrowDownTray className="h-4 w-4" />
          </a>
        </div>

        <img
          src={pokemon.image || pokemon.sprite}
          alt=""
          loading="lazy"
          decoding="async"
          width={128}
          height={128}
          className="relative mx-auto h-28 w-28 object-contain drop-shadow-xl transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110 sm:h-32 sm:w-32"
        />

        <h3 className="relative mt-1 truncate text-center font-display text-base font-semibold sm:text-lg">{name}</h3>
        <div className="relative mt-1 flex justify-center gap-1">
          {types.map((type) => (
            <TypeBadge key={type} type={type} size="xs" />
          ))}
        </div>

        <div className="relative mb-3 mt-3 space-y-1">
          <StatBar label="HP" value={pokemon.stats.HP} />
          <StatBar label="ATK" value={pokemon.stats.attack} />
          <StatBar label="DEF" value={pokemon.stats.defense} />
          <StatBar label="SPD" value={pokemon.stats.speed} />
        </div>

        <div className="relative mt-auto">
          <TeamButtons {...props} />
        </div>
      </div>
    </article>
  )
}

/** Memoised: typing in the search bar does not re-render the hundreds of unchanged cards */
export const PokemonCard = memo(PokemonCardComponent)
