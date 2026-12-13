import { displayName, readableTextColor, typeColor } from '../../lib/pokemon'

export function TypeBadge({ type, size = 'sm' }: { type: string, size?: 'sm' | 'xs' }) {
  const color = typeColor(type)
  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold uppercase tracking-wide shadow-sm ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-2 py-px text-[10px]'
      }`}
      style={{ backgroundColor: color, color: readableTextColor(color) }}
    >
      {displayName(type)}
    </span>
  )
}
