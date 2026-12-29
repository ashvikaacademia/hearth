// "Skip to main content": the first thing a keyboard reaches. Hidden until focused, then it jumps
// past the header straight to the page, so keyboard and screen reader users don't Tab through it every time.
// It moves the focus itself instead of changing the address, because Hearth uses the address after "#"
// to pick its screen (#demo): following "#main-content" would leave the demo.

import type { MouseEvent } from 'react'

/** Puts the keyboard at the start of the page. The skip link also scrolls there; closing the tour doesn't. */
export function focusMainContent({ scroll = true } = {}) {
  const main = document.getElementById('main-content')
  main?.focus({ preventScroll: true })
  if (scroll) main?.scrollIntoView({ block: 'start' })
}

export function SkipLink() {
  return (
    <a
      className="skip-link"
      href="#main-content"
      onClick={(event: MouseEvent) => {
        event.preventDefault()
        focusMainContent()
      }}
    >
      Skip to main content
    </a>
  )
}
