// The money inputs (amount, in or out, paid with, note), shared by the
// one-off money form and the repeating-entry form.

import { MAX_TEXT_LENGTH, PAYMENT_MODES, type PaymentMode } from '../entries.ts'
import type { MoneyFieldValues } from './moneyFieldValues.ts'
import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'
import { useSuggestionPool } from '../suggestions.ts'
import { SuggestionChips } from './SuggestionChips.tsx'

interface MoneyFieldsProps {
  idPrefix: string // keeps element ids unique when two forms are on screen
  values: MoneyFieldValues
  amountError: string
  notePlaceholder: string
  showDirection?: boolean // loans hide In/Out, because the loan type decides it
  // Sends back only the field that changed, e.g. { note: 'rent' }.
  onChange: (change: Partial<MoneyFieldValues>) => void
}

export function MoneyFields({
  idPrefix,
  values,
  amountError,
  notePlaceholder,
  showDirection = true,
  onChange,
}: MoneyFieldsProps) {
  const pool = useSuggestionPool() // past notes, for autofill
  const capitals = useFirstWordCapitals() // the shared "Capitalise the first word" switch
  const errorId = `${idPrefix}-amount-error`
  const directionLabelId = `${idPrefix}-direction-label`

  return (
    <>
      <div className="field-row">
        <div className="field">
          <label htmlFor={`${idPrefix}-amount`}>Amount ($)</label>
          <input
            id={`${idPrefix}-amount`}
            type="text"
            inputMode="decimal" // number keyboard on phones
            value={values.amount}
            placeholder="e.g. 12.50"
            autoComplete="off"
            aria-describedby={amountError ? errorId : undefined}
            aria-invalid={amountError !== ''}
            onChange={(event) => onChange({ amount: event.target.value })}
          />
        </div>
        {showDirection && (
          <div className="field field-fixed">
            <span className="field-label" id={directionLabelId}>
              In or out?
            </span>
            <div className="segmented segmented-small" role="group" aria-labelledby={directionLabelId}>
              <button
                type="button"
                aria-pressed={values.direction === 'out'}
                onClick={() => onChange({ direction: 'out' })}
              >
                Out
              </button>
              <button
                type="button"
                aria-pressed={values.direction === 'in'}
                onClick={() => onChange({ direction: 'in' })}
              >
                In
              </button>
            </div>
          </div>
        )}
      </div>
      {amountError && (
        <p id={errorId} className="field-error" role="alert">
          {amountError}
        </p>
      )}
      <div className="field-row">
        <div className="field field-fixed">
          <label htmlFor={`${idPrefix}-mode`}>Paid with</label>
          <select
            id={`${idPrefix}-mode`}
            value={values.paymentMode}
            onChange={(event) => onChange({ paymentMode: event.target.value as PaymentMode })}
          >
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${idPrefix}-note`}>Note (optional)</label>
          <input
            id={`${idPrefix}-note`}
            type="text"
            value={values.note}
            maxLength={MAX_TEXT_LENGTH}
            placeholder={notePlaceholder}
            autoComplete="off"
            spellCheck
            autoCapitalize={capitals.on ? 'sentences' : 'off'}
            onChange={(event) => onChange({ note: capitals.fix(event.target.value) })}
          />
          <SuggestionChips typed={values.note} options={pool.notes} onPick={(note) => onChange({ note: capitals.fix(note) })} />
        </div>
      </div>
    </>
  )
}
