import { useHealth } from '../../api/queries'

/** Tells the user whether the Virtual game master is the real VirtualBrain chatbot or the offline demo */
export function GameMasterBadge() {
  const { data } = useHealth()
  if (!data) return null

  const live = data.llm === 'live'
  return (
    <span
      title={live ? 'The Virtual game master is the VirtualBrain chatbot' : 'No API key configured on the backend: the Virtual game master runs as an offline demo'}
      className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur ${
        live
          ? 'border-emerald-300/60 bg-emerald-50/80 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300'
          : 'border-amber-300/60 bg-amber-50/80 text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300'
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${live ? 'animate-pulse bg-emerald-500' : 'bg-amber-500'}`} />
      {live ? 'Virtual game master live' : 'Virtual game master (demo)'}
    </span>
  )
}
