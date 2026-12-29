// Allowance, on Money: a grown-up sets a repeating amount for someone in the circle
// ("$5 every week"). Each payday shows up in both people's money by itself. Kids see theirs.

import { type FormEvent, useState } from 'react'
import type { Allowance } from '../allowance.ts'
import { PAYMENT_MODES, type PaymentMode, formatCents, parseAmountToCents } from '../entries.ts'
import { type Member, isAdult, memberName } from '../members.ts'
import { BAD_REPEAT_EVERY_MESSAGE, type RepeatUnit, describeSchedule, isValidDateKey, parseRepeatEvery } from '../recurring.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { RepeatEveryField } from './RepeatEveryField.tsx'

interface AllowanceCardProps {
  me: Member
  members: Member[]
  allowances: Allowance[]
  todayKey: string
  onStart: (allowance: Allowance) => Promise<void>
  onStop: (allowanceId: string) => Promise<void>
}

export function AllowanceCard({ me, members, allowances, todayKey, onStart, onStop }: AllowanceCardProps) {
  const others = members.filter((member) => member.id !== me.id)
  const mine = allowances.filter((allowance) => allowance.from === me.id || allowance.to === me.id)
  const [stopping, setStopping] = useState<Allowance | null>(null)
  const [error, setError] = useState('')
  const nameOf = (id: string) => memberName(members, id)

  // Kids only see what they get; with nothing to show and no one to give to, the card stays away.
  if (!isAdult(me) && mine.length === 0) return null

  return (
    <section data-tour="allowance" className="card" aria-labelledby="allowance-heading">
      <h2 id="allowance-heading">Allowance</h2>
      {mine.length === 0 ? (
        <p className="empty-state">No allowance yet. Each payday is added to both people&rsquo;s money by itself.</p>
      ) : (
        <ul className="timeline" aria-label="Allowances">
          {mine.map((allowance) => (
            <li key={allowance.id} className="timeline-item">
              <div className="timeline-body">
                <span className="timeline-text">
                  {allowance.from === me.id
                    ? `You give ${nameOf(allowance.to)} ${formatCents(allowance.amountCents)}`
                    : `${nameOf(allowance.from)} gives you ${formatCents(allowance.amountCents)}`}
                </span>
                <span className="timeline-time">
                  {describeSchedule(allowance)} · {allowance.paymentMode}
                </span>
              </div>
              {allowance.from === me.id && (
                <button
                  type="button"
                  className="remove-button"
                  aria-label={`Stop ${nameOf(allowance.to)}'s allowance`}
                  onClick={() => setStopping(allowance)}
                >
                  Stop
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {isAdult(me) && others.length > 0 && (
        <NewAllowanceForm me={me} others={others} todayKey={todayKey} onStart={onStart} />
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {stopping && (
        <ConfirmDialog
          question={`Stop ${nameOf(stopping.to)}'s allowance?`}
          detail="No more paydays will be added. Ones already paid stay in both people's money."
          confirmLabel="Yes, stop"
          onCancel={() => setStopping(null)}
          onConfirm={() => {
            const id = stopping.id
            setStopping(null)
            onStop(id).catch(() => setError('Couldn’t stop it. Check your connection and try again.'))
          }}
        />
      )}
    </section>
  )
}

function NewAllowanceForm({
  me,
  others,
  todayKey,
  onStart,
}: {
  me: Member
  others: Member[]
  todayKey: string
  onStart: (allowance: Allowance) => Promise<void>
}) {
  const [to, setTo] = useState(others.find((member) => !isAdult(member))?.id ?? others[0].id) // a kid first, if any
  const [amount, setAmount] = useState('')
  const [every, setEvery] = useState('1')
  const [unit, setUnit] = useState<RepeatUnit>('week')
  const [startDate, setStartDate] = useState(todayKey)
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash')
  const [errors, setErrors] = useState({ amount: '', every: '', start: '' })
  const [saved, setSaved] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = parseAmountToCents(amount)
    const everyNumber = parseRepeatEvery(every)
    const next = {
      amount: cents === null ? 'Type an amount, like 5 or 2.50.' : '',
      every: everyNumber === null ? BAD_REPEAT_EVERY_MESSAGE : '',
      start: isValidDateKey(startDate) ? '' : 'Pick the first payday.',
    }
    setErrors(next)
    if (cents === null || everyNumber === null || next.start) return
    const allowance: Allowance = {
      id: crypto.randomUUID(),
      from: me.id,
      to,
      amountCents: cents,
      every: everyNumber,
      unit,
      startDate,
      paymentMode,
      createdAt: new Date(`${startDate}T00:00`).toISOString(),
    }
    onStart(allowance).then(
      () => {
        setSaved('Allowance started. Paydays so far are already in both people’s money.')
        setAmount('')
      },
      () => setErrors({ ...next, amount: 'Couldn’t save that. Check your connection and try again.' }),
    )
  }

  return (
    <form aria-label="New allowance" onSubmit={handleSubmit} noValidate>
      <h3>Give an allowance</h3>
      <div className="field-row">
        <div className="field field-fixed">
          <label htmlFor="allowance-to">To</label>
          <select id="allowance-to" value={to} onChange={(event) => setTo(event.target.value)}>
            {others.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field field-fixed">
          <label htmlFor="allowance-amount">Amount</label>
          <input
            id="allowance-amount"
            type="text"
            inputMode="decimal"
            value={amount}
            placeholder="5"
            aria-invalid={errors.amount !== ''}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
        <div className="field field-fixed">
          <label htmlFor="allowance-mode">Paid by</label>
          <select id="allowance-mode" value={paymentMode} onChange={(event) => setPaymentMode(event.target.value as PaymentMode)}>
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
        </div>
      </div>
      {errors.amount && (
        <p className="field-error" role="alert">
          {errors.amount}
        </p>
      )}
      <RepeatEveryField idPrefix="allowance" every={every} unit={unit} error={errors.every} onEveryChange={setEvery} onUnitChange={setUnit} />
      <div className="field-row">
        <div className="field">
          <label htmlFor="allowance-start">First payday</label>
          <input id="allowance-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </div>
      </div>
      {errors.start && (
        <p className="field-error" role="alert">
          {errors.start}
        </p>
      )}
      {saved && (
        <p className="hint" role="status">
          {saved}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="primary-button">
          Start allowance
        </button>
      </div>
    </form>
  )
}
