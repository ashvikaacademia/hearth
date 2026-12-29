// Keeps the keyboard inside a pop-up while it's open, the way a screen reader or keyboard user expects:
// focus starts inside, Tab and Shift+Tab go round its buttons, Escape closes it, and focus goes back
// to where it was afterwards.

import { type KeyboardEvent, type RefObject, useEffect } from 'react'

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function useFocusTrap(box: RefObject<HTMLElement | null>, onEscape: () => void) {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    const inside = box.current
    // Start on an element marked autoFocus if there is one, otherwise the first control.
    if (inside && !inside.contains(document.activeElement)) inside.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    return () => before?.focus()
  }, [box])

  return function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape') return onEscape()
    if (event.key !== 'Tab' || !box.current) return
    const stops = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)]
    if (stops.length === 0) return
    const here = stops.indexOf(document.activeElement as HTMLElement)
    event.preventDefault()
    stops[(here + (event.shiftKey ? stops.length - 1 : 1) + stops.length) % stops.length].focus()
  }
}
