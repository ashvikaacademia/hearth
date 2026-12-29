// "← Back to Hearth" on the Accessibility and Privacy pages, at the top and the bottom.
// It goes back to wherever you came from (the demo or your account), or to Hearth if the page was opened directly.

import type { MouseEvent } from 'react'

function goBack(event: MouseEvent) {
  if (window.history.length > 1) {
    event.preventDefault()
    window.history.back()
  }
}

export function BackToHearth() {
  return (
    <p className="back-to-hearth">
      <a href="#" onClick={goBack}>
        ← Back to Hearth
      </a>
    </p>
  )
}
