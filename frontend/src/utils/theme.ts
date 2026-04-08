export type ThemeMode = 'light' | 'dark' | 'system'

export function applyTheme(theme: ThemeMode) {
  const root = document.documentElement
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  if (theme === 'dark' || (theme === 'system' && prefersDark)) {
    root.classList.add('dark')
  } else {
    root.classList.remove('dark')
  }
}

export function getStoredTheme(): ThemeMode {
  return (localStorage.getItem('theme') as ThemeMode) || 'light'
}

export function setStoredTheme(theme: ThemeMode) {
  localStorage.setItem('theme', theme)
  applyTheme(theme)
}
