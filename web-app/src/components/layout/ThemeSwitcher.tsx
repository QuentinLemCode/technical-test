import type { IconType } from 'react-icons'
import { HiOutlineComputerDesktop, HiOutlineMoon, HiOutlineSun } from 'react-icons/hi2'
import { useTheme, type ThemePreference } from '../../hooks/useTheme'

const OPTIONS: { value: ThemePreference, label: string, title: string, Icon: IconType }[] = [
  { value: 'light', label: 'Light', title: 'Light theme', Icon: HiOutlineSun },
  { value: 'dark', label: 'Dark', title: 'Dark theme', Icon: HiOutlineMoon },
  { value: 'system', label: 'Auto', title: 'Follow the system setting', Icon: HiOutlineComputerDesktop },
]

/** Light / Dark / Auto (follows the OS setting, live) */
export function ThemeSwitcher() {
  const { preference, setPreference } = useTheme()

  return (
    <div
      role="group"
      aria-label="Colour theme"
      className="flex rounded-full border border-slate-200 bg-white/70 p-1 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/70"
    >
      {OPTIONS.map(({ value, label, title, Icon }) => {
        const active = preference === value
        return (
          <button
            key={value}
            onClick={() => setPreference(value)}
            aria-pressed={active}
            title={title}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold transition ${
              active
                ? 'bg-indigo-500 text-white shadow'
                : 'text-slate-500 hover:text-indigo-500 dark:text-slate-400 dark:hover:text-indigo-300'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden />
            <span className={value === 'system' ? '' : 'sr-only sm:not-sr-only'}>{label}</span>
          </button>
        )
      })}
    </div>
  )
}
