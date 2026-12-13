export function HpBar({ hp, maxHp }: { hp: number, maxHp: number }) {
  const percent = Math.max(0, (hp / maxHp) * 100)
  const color = percent > 50 ? 'bg-emerald-400' : percent > 20 ? 'bg-amber-400' : 'bg-rose-500'

  return (
    <div>
      <div
        className="h-2.5 overflow-hidden rounded-full bg-slate-700/80"
        role="meter"
        aria-label="HP"
        aria-valuemin={0}
        aria-valuemax={maxHp}
        aria-valuenow={hp}
      >
        <div className={`h-full rounded-full transition-[width,background-color] duration-700 ease-out ${color}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-0.5 text-right font-mono text-[11px] tabular-nums text-slate-300">
        {hp} / {maxHp} HP
      </p>
    </div>
  )
}
