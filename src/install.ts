// "Install Hearth": puts Hearth on a phone's home screen like an app. Chrome and Edge (Android,
// laptops) offer a one-tap install through the beforeinstallprompt event; iPhones use
// Share → Add to Home Screen, so there we show the steps instead.

import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let saved: InstallPrompt | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // keep it for our own button instead of the browser's banner
    saved = event as InstallPrompt
    tell()
  })
  window.addEventListener('appinstalled', () => {
    saved = null
    tell()
  })
}

/** Already opened from the home screen? */
export function isInstalled(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
}

export function isIPhoneOrIPad(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
}

/** True when the browser offers a one-tap install right now. */
export function useCanInstall(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => saved !== null,
  )
}

export async function install(): Promise<boolean> {
  if (!saved) return false
  const prompt = saved
  await prompt.prompt()
  const { outcome } = await prompt.userChoice
  saved = null
  tell()
  return outcome === 'accepted'
}
