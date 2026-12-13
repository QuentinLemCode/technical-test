/** The Virtual game master's face, used in the chat and the battle ideas */
export function GameMasterAvatar({ className = 'h-10 w-10 text-xl' }: { className?: string }) {
  return (
    <span aria-hidden className={`flex items-center justify-center rounded-full bg-gradient-to-br from-rose-500 via-fuchsia-500 to-indigo-500 shadow-lg shadow-fuchsia-500/30 ${className}`}>
      🎲
    </span>
  )
}
