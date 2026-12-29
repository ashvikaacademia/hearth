// The "Add to today" card: a switch between two small forms, one per kind of entry.

import { type FormEvent, useState } from 'react'
import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'
import {
  type Entry,
  MAX_TEXT_LENGTH,
  createActivityEntry,
  createMoneyEntry,
  pickedTime,
  parseAmountToCents,
} from '../entries.ts'
import { MoneyFields } from './MoneyFields.tsx'
import { BAD_AMOUNT_MESSAGE, EMPTY_MONEY_FIELDS, type MoneyFieldValues } from './moneyFieldValues.ts'
import { useSuggestionPool } from '../suggestions.ts'
import { SuggestionChips } from './SuggestionChips.tsx'

const EMPTY_ACTIVITY_MESSAGE = 'Type what you did first.'

type EntryKindChoice = 'activity' | 'money'

// Props: inputs a component receives from its parent. `onAdd` is how a form hands
// a finished entry up to App, which owns the list.
interface AddEntryProps {
  onAdd: (entry: Entry) => void
}

export function AddEntryCard({ onAdd }: AddEntryProps) {
  const [kind, setKind] = useState<EntryKindChoice>('activity') // which form is showing

  return (
    <section className="more-options" aria-label="More options">
      {/* A second way to add, step by step, for anyone who'd rather not type a line. */}
      <p className="more-options-label">Or fill in the details</p>
      <div className="segmented" role="group" aria-label="Kind of entry">
        <button type="button" aria-pressed={kind === 'activity'} onClick={() => setKind('activity')}>
          Did something
        </button>
        <button type="button" aria-pressed={kind === 'money'} onClick={() => setKind('money')}>
          Money
        </button>
      </div>
      {/* Show one form or the other, depending on the switch. */}
      {kind === 'activity' ? <ActivityForm onAdd={onAdd} /> : <MoneyForm onAdd={onAdd} />}
    </section>
  )
}

function ActivityForm({ onAdd }: AddEntryProps) {
  const [text, setText] = useState('') // what is in the box right now
  const pool = useSuggestionPool() // things I've written before, for autofill
  const capitals = useFirstWordCapitals() // the shared "Capitalise the first word" switch
  const [time, setTime] = useState<TimeValue>(NO_TIME)
  const [error, setError] = useState('')
  const [timeError, setTimeError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault() // stop the browser's default of reloading the page on submit
    setTimeError(time.incomplete ? INCOMPLETE_TIME_MESSAGE : '')
    if (text.trim() === '') {
      setError(EMPTY_ACTIVITY_MESSAGE)
      return
    }
    if (time.incomplete) return
    const now = new Date()
    onAdd(createActivityEntry(text, now, pickedTime(time.value, now)))
    setText('') // empty the boxes, ready for the next entry
    setTime(NO_TIME)
    setError('')
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="activity-text">What did you do?</label>
      <div className="entry-row">
        <input
          id="activity-text"
          type="text"
          value={text}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="e.g. met with Jake, finished homework"
          autoComplete="off"
          // Let the browser and phone keyboard underline typos, autocorrect; capitals.fix does the capital, unless switched off.
          spellCheck
          autoCorrect="on"
          autoCapitalize={capitals.on ? 'sentences' : 'off'}
          aria-describedby={error ? 'activity-error' : undefined}
          aria-invalid={error !== ''}
          onChange={(event) => {
            setText(capitals.fix(event.target.value))
            setError('')
          }}
        />
        <button type="submit" className="primary-button">
          Add
        </button>
      </div>
      <SuggestionChips typed={text} options={pool.activities} onPick={(picked) => setText(capitals.fix(picked))} />
      {error && (
        <p id="activity-error" className="field-error" role="alert">
          {error}
        </p>
      )}
      <TimeField idPrefix="activity" time={time} error={timeError} onChange={setTime} />
    </form>
  )
}

function MoneyForm({ onAdd }: AddEntryProps) {
  const [values, setValues] = useState<MoneyFieldValues>(EMPTY_MONEY_FIELDS)
  const [time, setTime] = useState<TimeValue>(NO_TIME)
  const [error, setError] = useState('')
  const [timeError, setTimeError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setTimeError(time.incomplete ? INCOMPLETE_TIME_MESSAGE : '')
    const amountCents = parseAmountToCents(values.amount) // null means the amount was not valid
    if (amountCents === null) {
      setError(BAD_AMOUNT_MESSAGE)
      return
    }
    if (time.incomplete) return
    const { direction, paymentMode, note } = values
    const now = new Date()
    onAdd(createMoneyEntry({ amountCents, direction, paymentMode, note }, now, pickedTime(time.value, now)))
    setValues(EMPTY_MONEY_FIELDS) // reset to the defaults, ready for the next entry
    setTime(NO_TIME)
    setError('')
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <MoneyFields
        idPrefix="money"
        values={values}
        amountError={error}
        notePlaceholder="e.g. groceries"
        onChange={(change) => {
          setValues({ ...values, ...change })
          if ('amount' in change) setError('')
        }}
      />
      <TimeField idPrefix="money" time={time} error={timeError} onChange={setTime} />
      <button type="submit" className="primary-button form-submit">
        Add
      </button>
    </form>
  )
}

// What the time box holds. `incomplete` = partly filled in (e.g. no AM/PM yet), which the
// browser otherwise reports as empty, so it would be silently ignored.
interface TimeValue {
  value: string // "HH:MM", or '' when empty
  incomplete: boolean
}

const NO_TIME: TimeValue = { value: '', incomplete: false }
const INCOMPLETE_TIME_MESSAGE = 'Finish the time (hour, minutes and AM/PM), or clear it.'

interface TimeFieldProps {
  idPrefix: string
  time: TimeValue
  error: string
  onChange: (time: TimeValue) => void
}

// "When? (optional)": when it actually happened. Leave empty to use the moment of adding.
function TimeField({ idPrefix, time, error, onChange }: TimeFieldProps) {
  return (
    <div className="time-field">
      <label htmlFor={`${idPrefix}-time`}>When? (optional)</label>
      <input
        id={`${idPrefix}-time`}
        type="time"
        value={time.value}
        aria-invalid={error !== ''}
        onChange={(event) =>
          onChange({ value: event.target.value, incomplete: event.target.validity.badInput })
        }
      />
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
