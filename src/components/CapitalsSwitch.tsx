// The small "Capitalise the first word" checkbox under an add box.

import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'

export function CapitalsSwitch() {
  const { on, setOn } = useFirstWordCapitals()
  return (
    <label className="checkbox-label capitals-switch">
      <input type="checkbox" checked={on} onChange={(event) => setOn(event.target.checked)} />
      Capitalise the first word
    </label>
  )
}
