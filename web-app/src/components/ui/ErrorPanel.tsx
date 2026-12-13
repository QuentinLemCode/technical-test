import { HiOutlineExclamationTriangle } from 'react-icons/hi2'

export function ErrorPanel({ title, message, onRetry }: { title: string, message: string, onRetry?: () => void }) {
  return (
    <div role="alert" className="mx-auto max-w-lg rounded-3xl border border-rose-200 bg-rose-50 p-6 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
      <HiOutlineExclamationTriangle className="mx-auto h-8 w-8 text-rose-500" />
      <h2 className="mt-2 font-display text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 rounded-full bg-rose-500 px-5 py-2 text-sm font-semibold text-white shadow hover:bg-rose-600"
        >
          Try again
        </button>
      )}
    </div>
  )
}
