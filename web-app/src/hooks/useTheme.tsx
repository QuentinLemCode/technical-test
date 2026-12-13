import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { usePersistentState } from './usePersistentState'

export type ThemePreference = 'light' | 'dark' | 'system'
type Theme = 'light' | 'dark'

interface ThemeContextValue {
  /** What the user picked */
  preference: ThemePreference
  setPreference: (preference: ThemePreference) => void
  /** What is actually displayed (`system` resolved to light or dark) */
  theme: Theme
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const PREFERENCES = ['light', 'dark', 'system'] as const

/* The OS colour scheme, kept up to date when the user changes it in their system settings */
const DARK_QUERY = '(prefers-color-scheme: dark)'
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(DARK_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const getSystemTheme = (): Theme => (window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light')

/**
 * The theme is a `dark` class on <html>: Tailwind `dark:` variants do the rest,
 * so components never need to read the theme themselves.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = usePersistentState<ThemePreference>('pokebattle-theme', 'system', PREFERENCES)
  const systemTheme = useSyncExternalStore(subscribe, getSystemTheme)
  const theme = preference === 'system' ? systemTheme : preference

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const value = useMemo(() => ({ preference, setPreference, theme }), [preference, setPreference, theme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used within a ThemeProvider')
  return context
}
