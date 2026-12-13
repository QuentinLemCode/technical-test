const MAX_DISPLAYED = 160

function barColor(value: number): string {
  if (value < 60) return '#f97316'
  if (value < 90) return '#eab308'
  if (value < 120) return '#22c55e'
  return '#06b6d4'
}

export function StatBar({ label, value }: { label: string, value: number }) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-7 font-semibold text-slate-400 dark:text-slate-500">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
        <div
          className="h-full rounded-full"
          style={{ width: `${Math.min(100, (value / MAX_DISPLAYED) * 100)}%`, backgroundColor: barColor(value) }}
        />
      </div>
      <span className="w-7 text-right font-semibold tabular-nums">{value}</span>
    </div>
  )
}
