import { useRestartImport } from '../../api/queries'
import type { ImportStatus } from '../../types'
import { Spinner } from '../ui/Spinner'

/** Progress of the backend import, shown until the 898 Pokémon are stored */
export function ImportBanner({ status }: { status: ImportStatus }) {
  const restart = useRestartImport()
  if (status.loaded >= status.total) return null

  const failed = status.state === 'failed'
  const percent = Math.round((status.loaded / status.total) * 100)

  return (
    <div
      role="status"
      className={`mb-6 rounded-3xl border p-4 shadow-sm backdrop-blur sm:p-5 ${
        failed
          ? 'border-amber-300 bg-amber-50/80 dark:border-amber-400/30 dark:bg-amber-400/10'
          : 'border-indigo-200 bg-white/70 dark:border-indigo-400/20 dark:bg-slate-900/70'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {failed ? <span className="text-2xl">⚠️</span> : <Spinner className="h-5 w-5 text-indigo-500" />}
          <div>
            <p className="font-display font-semibold">
              {failed ? `${status.failedIds.length} Pokémon could not be loaded` : 'Catching Pokémon from PokeAPI…'}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {failed
                ? 'PokeAPI did not answer for some of them. The others are ready to battle.'
                : 'Runs in the background on the server: you can already search and battle with the ones loaded.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm font-semibold tabular-nums">
            {status.loaded} / {status.total}
          </span>
          {failed && (
            <button
              onClick={() => restart.mutate()}
              disabled={restart.isPending}
              className="rounded-full bg-amber-500 px-4 py-1.5 text-sm font-semibold text-white shadow hover:bg-amber-600 disabled:opacity-60"
            >
              Retry
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-indigo-500 transition-[width] duration-700"
          style={{ width: `${percent}%` }}
        >
          <div className="absolute inset-0 animate-shimmer bg-gradient-to-r from-transparent via-white/50 to-transparent" />
        </div>
      </div>
    </div>
  )
}
