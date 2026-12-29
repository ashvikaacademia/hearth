// The "Repeating" card: the list of repeating rules, and a form to add one.

import { type FormEvent, useState } from 'react'
import { formatCents, parseAmountToCents } from '../entries.ts'
import {
  BAD_REPEAT_EVERY_MESSAGE,
  type RecurringRule,
  type RepeatUnit,
  describeSchedule,
  isValidDateKey,
  parseRepeatEvery,
} from '../recurring.ts'
import { MoneyFields } from './MoneyFields.tsx'
import { RepeatEveryField } from './RepeatEveryField.tsx'
import { BAD_AMOUNT_MESSAGE, EMPTY_MONEY_FIELDS, type MoneyFieldValues } from './moneyFieldValues.ts'

interface RecurringCardProps {
  rules: RecurringRule[]
  todayKey: string // YYYY-MM-DD, the default start date
  onAddRule: (rule: RecurringRule) => void
  onRemoveRule: (ruleId: string) => void
}

export function RecurringCard({ rules, todayKey, onAddRule, onRemoveRule }: RecurringCardProps) {
  const [formOpen, setFormOpen] = useState(false)

  return (
    <section data-tour="repeating" className="card" aria-labelledby="recurring-heading">
      <h2 id="recurring-heading">Repeating</h2>
      <p className="card-subtitle">Added for you on their dates, like salary or rent.</p>

      {rules.length === 0 ? (
        <p className="empty-state">No repeating entries yet.</p>
      ) : (
        <ul className="timeline" aria-label="Repeating entries">
          {rules.map((rule) => (
            <li key={rule.id} className="timeline-item">
              <div className="timeline-body">
                <span className="timeline-text">
                  {rule.note || (rule.direction === 'in' ? 'Money in' : 'Money out')}
                </span>
                <span className="timeline-time">
                  {rule.paymentMode} · {describeSchedule(rule)}
                </span>
              </div>
              <span className={rule.direction === 'in' ? 'timeline-amount amount-in' : 'timeline-amount'}>
                {rule.direction === 'in' ? '+' : '−'}
                {formatCents(rule.amountCents)}
              </span>
              <button
                type="button"
                className="remove-button"
                aria-label={`Stop "${rule.note || formatCents(rule.amountCents)}"`}
                onClick={() => onRemoveRule(rule.id)}
              >
                Stop
              </button>
            </li>
          ))}
        </ul>
      )}
      {rules.length > 0 && <p className="hint">Stopping keeps the entries already added.</p>}

      {formOpen ? (
        <RuleForm
          todayKey={todayKey}
          onSave={(rule) => {
            onAddRule(rule)
            setFormOpen(false)
          }}
          onCancel={() => setFormOpen(false)}
        />
      ) : (
        <button type="button" className="secondary-button" onClick={() => setFormOpen(true)}>
          + Add a repeating entry
        </button>
      )}
    </section>
  )
}

interface RuleFormProps {
  todayKey: string
  onSave: (rule: RecurringRule) => void
  onCancel: () => void
}

// Error messages, one per field that can be wrong.
interface RuleErrors {
  amount: string
  every: string
  dates: string
}

const NO_ERRORS: RuleErrors = { amount: '', every: '', dates: '' }

function RuleForm({ todayKey, onSave, onCancel }: RuleFormProps) {
  const [money, setMoney] = useState<MoneyFieldValues>({ ...EMPTY_MONEY_FIELDS, direction: 'in' })
  const [every, setEvery] = useState('1')
  const [unit, setUnit] = useState<RepeatUnit>('month')
  const [startDate, setStartDate] = useState(todayKey)
  const [endDate, setEndDate] = useState('') // empty = no end
  const [errors, setErrors] = useState<RuleErrors>(NO_ERRORS)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const amountCents = parseAmountToCents(money.amount)
    const everyNumber = parseRepeatEvery(every)
    const nextErrors: RuleErrors = {
      amount: amountCents === null ? BAD_AMOUNT_MESSAGE : '',
      every: everyNumber === null ? BAD_REPEAT_EVERY_MESSAGE : '',
      dates: !isValidDateKey(startDate)
        ? 'Pick a start date.'
        : endDate !== '' && (!isValidDateKey(endDate) || endDate < startDate)
          ? 'The end date must be on or after the start date.'
          : '',
    }
    setErrors(nextErrors)
    if (amountCents === null || everyNumber === null || nextErrors.dates) return

    onSave({
      id: crypto.randomUUID(),
      amountCents,
      direction: money.direction,
      paymentMode: money.paymentMode,
      note: money.note.trim(),
      every: everyNumber,
      unit,
      startDate,
      endDate: endDate === '' ? null : endDate,
      filledThrough: null,
    })
  }

  return (
    <form className="rule-form" aria-label="New repeating entry" onSubmit={handleSubmit} noValidate>
      <MoneyFields
        idPrefix="rule"
        values={money}
        amountError={errors.amount}
        notePlaceholder="e.g. salary"
        onChange={(change) => setMoney({ ...money, ...change })}
      />

      <RepeatEveryField
        idPrefix="rule"
        every={every}
        unit={unit}
        error={errors.every}
        onEveryChange={setEvery}
        onUnitChange={setUnit}
      />

      <div className="field-row">
        <div className="field">
          <label htmlFor="rule-start">Starts</label>
          <input id="rule-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="rule-end">Ends (optional)</label>
          <input id="rule-end" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </div>
      </div>
      {errors.dates && (
        <p className="field-error" role="alert">
          {errors.dates}
        </p>
      )}

      <div className="form-actions">
        <button type="submit" className="primary-button">
          Save
        </button>
        <button type="button" className="secondary-button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  )
}
