// One on/off setting for "capitalise the first word", shared by every add box and
// remembered on this device (in the browser's localStorage). On unless you turn it off.

import { useSyncExternalStore } from 'react'
import { capitalizeFirst } from './capitalize.ts'

const STORAGE_KEY = 'hearth.firstWordCapitals'
const listeners = new Set<() => void>() // every box using the setting, so they all update together

function readSetting(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true // storage blocked (e.g. a private window): fall back to on
  }
}

function saveSetting(on: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // Storage blocked: the switch still works until the page is reloaded.
    memoryFallback = on
  }
  listeners.forEach((listener) => listener())
}

let memoryFallback: boolean | null = null

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useFirstWordCapitals() {
  const on = useSyncExternalStore(subscribe, () => memoryFallback ?? readSetting())
  return {
    on,
    setOn: saveSetting,
    // What to store when the box changes: capitalised only while the switch is on.
    fix: (text: string) => (on ? capitalizeFirst(text) : text),
  }
}
