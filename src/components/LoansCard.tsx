// The "Who owes whom" card: a table with one row per person, and a form to record a loan or payback.

import { type FormEvent, useState } from 'react'
import type { ChoreDebt } from '../chores.ts'
import {
  type Entry,
  LOAN_ACTIONS,
  type LoanAction,
  MAX_PERSON_LENGTH,
  PAYMENT_MODES,
  type PaymentMode,
  createMoneyEntry,
  formatCents,
  parseAmountToCents,
} from '../entries.ts'
import { type Member, memberName } from '../members.ts'
import { LOAN_ACTION_LABELS, balancesByPerson, settlingAction } from '../loans.ts'
import { MoneyFields } from './MoneyFields.tsx'
import { PayButton } from './PayChooser.tsx'
import { Twin } from './Twin.tsx'
import { BAD_AMOUNT_MESSAGE, EMPTY_MONEY_FIELDS, type MoneyFieldValues } from './moneyFieldValues.ts'

interface LoansCardProps {
  entries: Entry[] // all of my entries, so loans from any day count
  me: Member
  members: Member[]
  choreDebts: ChoreDebt[] // chore pay where I am the payer or the earner
  onAdd: (entry: Entry) => void
  onPayChoreDebt: (debt: ChoreDebt, paymentMode: PaymentMode) => void
}

// What the form starts with: empty, or a person's name and the action that settles up with them.
interface LoanDraft {
  person: string
  action: LoanAction
}

export function LoansCard({ entries, me, members, choreDebts, onAdd, onPayChoreDebt }: LoansCardProps) {
  const [draft, setDraft] = useState<LoanDraft | null>(null) // null = form closed
  const people = balancesByPerson(entries)
  const open = people.filter((row) => row.netCents !== 0)
  const settledCount = people.length - open.length
  // Chore pay counts toward the totals too.
  const choreOwedToMe = choreDebts.filter((d) => d.earnerId === me.id).reduce((sum, d) => sum + d.totalCents, 0)
  const choreIOwe = choreDebts.filter((d) => d.payerId === me.id).reduce((sum, d) => sum + d.totalCents, 0)
  const owedToMe = open.reduce((sum, row) => sum + Math.max(row.netCents, 0), 0) + choreOwedToMe
  const iOwe = open.reduce((sum, row) => sum + Math.max(-row.netCents, 0), 0) + choreIOwe

  return (
    <section data-tour="loans" className="card" aria-labelledby="loans-heading">
      <div className="card-head-with-twin">
        <div>
          <h2 id="loans-heading">Who owes whom</h2>
          <p className="card-subtitle">
            Owed to me <strong className="amount-in">{formatCents(owedToMe)}</strong> · I owe{' '}
            <strong>{formatCents(iOwe)}</strong>
          </p>
        </div>
        <Twin
          holding="coin"
          caption={
            owedToMe > 0 ? 'Twin, someone owes you!' : iOwe > 0 ? 'Twin, pay them back!' : 'Twin, who owes you?'
          }
        />
      </div>

      {choreDebts.length > 0 && (
        <ul className="timeline" aria-label="Chore pay">
          {choreDebts.map((debt) => (
            <ChoreDebtRow
              key={`${debt.payerId}-${debt.earnerId}`}
              debt={debt}
              me={me}
              members={members}
              onPay={onPayChoreDebt}
            />
          ))}
        </ul>
      )}

      {open.length === 0 ? (
        choreDebts.length === 0 && (
          <p className="empty-state">Nobody owes anybody right now.</p>
        )
      ) : (
        <div className="table-scroll">
          <table className="loans-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">You gave</th>
                <th scope="col">You got</th>
                <th scope="col">Net</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {open.map((row) => (
                <tr key={row.person}>
                  <th scope="row">{row.person}</th>
                  <td>{formatCents(row.gaveCents)}</td>
                  <td>{formatCents(row.gotCents)}</td>
                  {/* Net in words, so the direction is never ambiguous. */}
                  <td className={row.netCents > 0 ? 'amount-in' : 'amount-out'}>
                    {row.netCents > 0
                      ? `Owes you ${formatCents(row.netCents)}`
                      : `You owe ${formatCents(-row.netCents)}`}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="remove-button"
                      aria-label={`Record a payment with ${row.person}`}
                      onClick={() => setDraft({ person: row.person, action: settlingAction(row.netCents) })}
                    >
                      Payment
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {settledCount > 0 && (
        <p className="hint">
          {settledCount} settled {settledCount === 1 ? 'person is' : 'people are'} hidden; their entries are in History.
        </p>
      )}

      {draft ? (
        <LoanForm
          // A new key resets the form when "Payment" is pressed for someone else.
          key={`${draft.person}-${draft.action}`}
          initial={draft}
          knownPeople={people.map((row) => row.person)}
          onSave={(entry) => {
            onAdd(entry)
            setDraft(null)
          }}
          onCancel={() => setDraft(null)}
        />
      ) : (
        <button type="button" className="secondary-button" onClick={() => setDraft({ person: '', action: 'lent' })}>
          + Add a loan
        </button>
      )}
    </section>
  )
}

interface ChoreDebtRowProps {
  debt: ChoreDebt
  me: Member
  members: Member[]
  onPay: (debt: ChoreDebt, paymentMode: PaymentMode) => void
}

// "You owe Sam $8" with the chores underneath ("Dishes $5 · Laundry $3"). Only the payer can mark it paid.
function ChoreDebtRow({ debt, me, members, onPay }: ChoreDebtRowProps) {
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Zelle')
  const iAmPayer = debt.payerId === me.id
  const amount = formatCents(debt.totalCents)
  const earner = memberName(members, debt.earnerId)
  const payer = memberName(members, debt.payerId)

  return (
    <li className="timeline-item chore-debt">
      <div className="timeline-body">
        <span className={`timeline-text ${iAmPayer ? 'amount-out' : 'amount-in'}`}>
          {iAmPayer ? `You owe ${earner} ${amount}` : `${payer} owes you ${amount}`}
        </span>
        <span className="timeline-time">
          {debt.chores.map((chore) => `${chore.title} ${formatCents(chore.incentiveCents)}`).join(' · ')}
        </span>
      </div>
      {iAmPayer && (
        <div className="pay-controls">
          <PayButton
            personId={debt.earnerId}
            name={earner}
            amountCents={debt.totalCents}
            note={debt.chores.map((chore) => chore.title).join(', ')}
          />
          <select
            aria-label={`How you paid ${earner}`}
            value={paymentMode}
            onChange={(event) => setPaymentMode(event.target.value as PaymentMode)}
          >
            {PAYMENT_MODES.map((mode) => (
              <option key={mode} value={mode}>
                {mode}
              </option>
            ))}
          </select>
          <button type="button" className="remove-button" onClick={() => onPay(debt, paymentMode)}>
            Mark paid
          </button>
        </div>
      )}
    </li>
  )
}

interface LoanFormProps {
  initial: LoanDraft
  knownPeople: string[]
  onSave: (entry: Entry) => void
  onCancel: () => void
}

function LoanForm({ initial, knownPeople, onSave, onCancel }: LoanFormProps) {
  const [person, setPerson] = useState(initial.person)
  const [action, setAction] = useState<LoanAction>(initial.action)
  const [money, setMoney] = useState<MoneyFieldValues>(EMPTY_MONEY_FIELDS)
  const [personError, setPersonError] = useState('')
  const [amountError, setAmountError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const amountCents = parseAmountToCents(money.amount)
    const name = person.trim()
    setPersonError(name === '' ? 'Type who this is with.' : '')
    setAmountError(amountCents === null ? BAD_AMOUNT_MESSAGE : '')
    if (name === '' || amountCents === null) return

    const entry = createMoneyEntry(
      {
        amountCents,
        direction: LOAN_ACTIONS[action], // lent or paid back = out; borrowed or got back = in
        paymentMode: money.paymentMode,
        note: money.note,
        loan: { person: name.slice(0, MAX_PERSON_LENGTH), action },
      },
      new Date(),
    )
    onSave(entry)
  }

  return (
    <form className="rule-form" aria-label="New loan entry" onSubmit={handleSubmit} noValidate>
      <div className="field-row">
        <div className="field">
          <label htmlFor="loan-person">Person</label>
          <input
            id="loan-person"
            type="text"
            list="loan-people" // suggests names already used
            value={person}
            maxLength={MAX_PERSON_LENGTH}
            placeholder="e.g. Jake"
            autoComplete="off"
            aria-invalid={personError !== ''}
            onChange={(event) => setPerson(event.target.value)}
          />
          <datalist id="loan-people">
            {knownPeople.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="loan-action">What happened</label>
          <select id="loan-action" value={action} onChange={(event) => setAction(event.target.value as LoanAction)}>
            {(Object.keys(LOAN_ACTIONS) as LoanAction[]).map((option) => (
              <option key={option} value={option}>
                {LOAN_ACTION_LABELS[option].choice}
              </option>
            ))}
          </select>
        </div>
      </div>
      {personError && (
        <p className="field-error" role="alert">
          {personError}
        </p>
      )}
      <MoneyFields
        idPrefix="loan"
        values={money}
        amountError={amountError}
        notePlaceholder="e.g. first installment"
        showDirection={false}
        onChange={(change) => setMoney({ ...money, ...change })}
      />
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
