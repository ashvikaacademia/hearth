// "Repeat every [N] [days/weeks/months/years]", shared by repeating money and repeating chores.

import { MAX_REPEAT_EVERY, REPEAT_UNITS, type RepeatUnit } from '../recurring.ts'

interface RepeatEveryFieldProps {
  idPrefix: string // keeps element ids unique when two forms are on screen
  every: string // kept as typed; checked with parseRepeatEvery when saving
  unit: RepeatUnit
  error: string
  onEveryChange: (every: string) => void
  onUnitChange: (unit: RepeatUnit) => void
}

export function RepeatEveryField({ idPrefix, every, unit, error, onEveryChange, onUnitChange }: RepeatEveryFieldProps) {
  return (
    <>
      <div className="field-row">
        <div className="field field-fixed">
          <label htmlFor={`${idPrefix}-every`}>Repeat every</label>
          <div className="entry-row">
            <input
              id={`${idPrefix}-every`}
              className="number-input"
              type="number"
              min={1}
              max={MAX_REPEAT_EVERY}
              value={every}
              aria-invalid={error !== ''}
              onChange={(event) => onEveryChange(event.target.value)}
            />
            <select
              aria-label="Repeat unit"
              value={unit}
              onChange={(event) => onUnitChange(event.target.value as RepeatUnit)}
            >
              {REPEAT_UNITS.map((option) => (
                <option key={option} value={option}>
                  {`${option}s`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
