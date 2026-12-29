// The Simple view button at the top, next to light/dark: one tap hides pictures, motion and
// decoration. At the top so people who need it find it without digging. (Profile → Settings has it too.)

import { setSimpleView, useSimpleView } from '../simpleView.ts'

export function SimpleViewToggle() {
  const on = useSimpleView()
  return (
    <button
      type="button"
      className="inbox-button admin-button simple-toggle" // a word, not an icon: clearer for everyone
      data-tour="simple-view"
      aria-pressed={on} // screen readers say "Simple, pressed" when it's on
      title={on ? 'Simple view is on: tap to bring pictures back' : 'Simple view: no pictures or animations'}
      onClick={() => setSimpleView(!on)}
    >
      Simple
    </button>
  )
}
