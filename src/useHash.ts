// The part of the address after "#", e.g. "#privacy". Updates when it changes,
// so a plain link like <a href="#privacy"> can switch pages without reloading.

import { useSyncExternalStore } from 'react'

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}
