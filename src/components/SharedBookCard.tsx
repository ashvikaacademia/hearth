// The circle's shared money book, on Money: add group spending (rent, groceries), choose
// whether to split it (never by default), see who owes whom in the circle, and pay people back.

import { type FormEvent, useState } from 'react'
import { formatCents, parseAmountToCents } from '../entries.ts'
import { type Member, memberName } from '../members.ts'
import { type SharedEntry, createPayback, createSharedExpense, sharedDebts } from '../sharedBook.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'

interface SharedBookCardProps {
  circleName: string
  me: Member
  members: Member[]
  entries: SharedEntry[]
  onAdd: (entry: SharedEntry, alsoMine: boolean) => Promise<void>
  onRemove: (entryId: string) => Promise<void>
}

const SHOWN = 8 // the latest few; the rest still count toward who owes whom

export function SharedBookCard({ circleName, me, members, entries, onAdd, onRemove }: SharedBookCardProps) {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [split, setSplit] = useState(false) // never split by default
  const [splitWith, setSplitWith] = useState<string[]>(members.map((member) => member.id))
  const [alsoMine, setAlsoMine] = useState(true)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState('')
  const [removing, setRemoving] = useState<SharedEntry | null>(null) // asks first, like other removals
  const nameOf = (id: string) => (id === me.id ? 'You' : memberName(members, id))
  const debts = sharedDebts(entries)
  const newestFirst = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, SHOWN)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = parseAmountToCents(amount)
    if (cents === null) return setError('Type an amount, like 40 or 12.50.')
    if (split && !splitWith.includes(me.id)) return setError('Tick yourself too: you’re splitting something you paid for.')
    if (split && splitWith.length < 2) return setError('Tick at least one other person to split with.')
    setError('')
    const entry = createSharedExpense(cents, note, me.id, split ? splitWith : [], new Date())
    onAdd(entry, alsoMine).then(
      () => {
        setSaved(split ? `Added and split between ${splitWith.length}.` : 'Added to the shared book.')
        setAmount('')
        setNote('')
      },
      () => setError('Couldn’t save that. Check your connection and try again.'),
    )
  }

  function payBack(to: string, cents: number) {
    onAdd(createPayback(cents, me.id, to), alsoMine).catch(() =>
      setError('Couldn’t save that. Check your connection and try again.'),
    )
  }

  return (
    <section data-tour="shared-book" className="card" aria-labelledby="shared-book-heading">
      <h2 id="shared-book-heading">{circleName}: shared money</h2>
      <p className="card-subtitle">Group spending like rent or groceries. Split it only if you want to.</p>

      <form aria-label="Add shared spending" onSubmit={handleSubmit} noValidate>
        <div className="field-row">
          <div className="field field-fixed">
            <label htmlFor="shared-amount">I paid</label>
            <input
              id="shared-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              placeholder="40"
              onChange={(event) => setAmount(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="shared-note">For</label>
            <input
              id="shared-note"
              type="text"
              value={note}
              maxLength={80}
              placeholder="groceries"
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
        </div>
        <label className="checkbox-label">
          <input type="checkbox" checked={split} onChange={(event) => setSplit(event.target.checked)} />
          Split it
        </label>
        {split && (
          <fieldset className="split-with">
            <legend>Split equally between</legend>
            {members.map((member) => (
              <label key={member.id} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={splitWith.includes(member.id)}
                  onChange={(event) =>
                    setSplitWith(event.target.checked ? [...splitWith, member.id] : splitWith.filter((id) => id !== member.id))
                  }
                />
                {nameOf(member.id)}
              </label>
            ))}
          </fieldset>
        )}
        <label className="checkbox-label">
          <input type="checkbox" checked={alsoMine} onChange={(event) => setAlsoMine(event.target.checked)} />
          Also add it to my own money
        </label>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="hint" role="status">
            {saved}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="primary-button">
            Add
          </button>
        </div>
      </form>

      <h3>Who owes whom here</h3>
      {debts.length === 0 ? (
        <p className="empty-state">All square. Nobody owes anything for shared spending.</p>
      ) : (
        <ul className="timeline" aria-label="Who owes whom here">
          {debts.map((debt) => (
            <li key={`${debt.from}-${debt.to}`} className="timeline-item">
              <div className="timeline-body">
                <span className="timeline-text">
                  {nameOf(debt.from)} {debt.from === me.id ? 'owe' : 'owes'} {debt.to === me.id ? 'you' : nameOf(debt.to)}{' '}
                  {formatCents(debt.cents)}
                </span>
              </div>
              {debt.from === me.id && (
                <button type="button" className="remove-button" onClick={() => payBack(debt.to, debt.cents)}>
                  I paid them back
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {newestFirst.length > 0 && (
        <>
          <h3>Recent</h3>
          <ul className="timeline" aria-label="Recent shared spending">
            {newestFirst.map((entry) => (
              <li key={entry.id} className="timeline-item">
                <div className="timeline-body">
                  <span className="timeline-text">
                    {entry.kind === 'payback'
                      ? `${nameOf(entry.paidBy)} paid ${entry.to === me.id ? 'you' : nameOf(entry.to ?? '')} back`
                      : `${entry.note || 'Shared'} · ${nameOf(entry.paidBy)} paid`}
                  </span>
                  <span className="timeline-time">
                    {entry.date}
                    {entry.splitWith.length > 1 && ` · split ${entry.splitWith.length} ways`}
                  </span>
                </div>
                <span className="timeline-amount">{formatCents(entry.amountCents)}</span>
                {entry.paidBy === me.id && (
                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`Remove ${entry.note || 'this'}`}
                    onClick={() => setRemoving(entry)}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {removing && (
        <ConfirmDialog
          question={`Remove "${removing.note || (removing.kind === 'payback' ? 'payback' : 'shared spending')}"?`}
          detail="It comes out of who owes whom for everyone. This can’t be undone."
          confirmLabel="Yes, remove"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const id = removing.id
            setRemoving(null)
            onRemove(id).catch(() => setError('Couldn’t remove that. Check your connection and try again.'))
          }}
        />
      )}
    </section>
  )
}
