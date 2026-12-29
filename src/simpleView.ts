// Simple view: no Twin pictures, no animations, no decorative shadows or taglines: only the content and
// the controls. For anyone who finds busy screens hard. Remembered on this device; applied as
// data-simple="on" on <html>, which index.css reads.

import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'hearth.simpleView'
const listeners = new Set<() => void>()
let current = readSimple()

function readSimple(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on'
  } catch {
    return false // storage blocked: the usual view
  }
}

export function applySimpleView(on: boolean = current) {
  if (on) document.documentElement.dataset.simple = 'on'
  else delete document.documentElement.dataset.simple
}

export function setSimpleView(on: boolean) {
  current = on
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // storage blocked: it still applies until the page is reloaded
  }
  applySimpleView(on)
  listeners.forEach((listener) => listener())
}

export function useSimpleView(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
