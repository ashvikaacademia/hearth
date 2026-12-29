// Light or dark: Light unless you switch to Dark (the moon button at the top, or Profile → Settings).
// Remembered on this device; applied as data-theme on <html>, which index.css reads.

import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'hearth.theme'
const listeners = new Set<() => void>()
let current: Theme = readTheme()

function readTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light' // Light is the default
  } catch {
    return 'light' // storage blocked: Light
  }
}

/** Puts the theme on the page. */
export function applyTheme(theme: Theme = current) {
  document.documentElement.dataset.theme = theme
}

export function setTheme(theme: Theme) {
  current = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // storage blocked: it still applies until the page is reloaded
  }
  applyTheme(theme)
  listeners.forEach((listener) => listener())
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
