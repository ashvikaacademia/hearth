// The Inbox page: messages for me, newest first, each with an OK to clear it.
// Opening it marks everything read, so the count on the bell goes away.

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { PAYMENT_MODES, type PaymentMode, parseAmountToCents } from '../entries.ts'
import type { Hearth } from '../hearth.ts'
import type { Member } from '../members.ts'
import { type InboxItem, type MoneyAnswer, clearAfterLabel, inboxText, timeAgo } from '../inbox.ts'
import { PayButton } from './PayChooser.tsx'
import { Twin } from './Twin.tsx'

// others: the people in my current circle I can casually ask for money.
export function InboxView({ inbox, others = [] }: { inbox: NonNullable<Hearth['inbox']>; others?: Member[] }) {
  const [now] = useState(() => new Date()) // for "5 min ago"; fixed while the page is open
  const { items, unread, markAllRead } = inbox

  // Mark everything read once when the Inbox opens (and again only if new messages arrive while it's open).
  const markedAt = useRef(-1)
  useEffect(() => {
    if (unread > 0 && markedAt.current !== items.length) {
      markedAt.current = items.length
      markAllRead()
    }
  }, [unread, items.length, markAllRead])

  return (
    <section className="card" aria-labelledby="inbox-heading">
      <div className="card-head-with-twin">
        <h2 id="inbox-heading">Inbox</h2>
        <Twin holding="mug" caption={items.length === 0 ? 'Twin, all caught up.' : `Twin, ${items.length} for you.`} />
      </div>
      {inbox.reminders && inbox.reminders.length > 0 && (
        // Reminders go away on their own once the chore is done or the day passes.
        <ul className="timeline reminders" aria-label="Reminders">
          {inbox.reminders.map((reminder) => (
            <li key={reminder.id} className="timeline-item">
              <div className="timeline-body">
                <span className={reminder.urgent ? 'timeline-text chore-overdue' : 'timeline-text'}>{reminder.text}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {items.length === 0 ? (
        <p className="empty-state">
          {inbox.reminders && inbox.reminders.length > 0
            ? 'No messages. News about your circles will show up here.'
            : 'Nothing here. News about your circles will show up here.'}
        </p>
      ) : (
        <ul className="timeline" aria-label="Inbox messages">
          {items.map((item) => (
            <li key={item.id} className={`timeline-item inbox-item${item.read ? '' : ' is-unread'}`}>
              <div className="timeline-body">
                <span className="timeline-text">{inboxText(item)}</span>
                <span className="timeline-time">{timeAgo(item.createdAt, now)}</span>
              </div>
              {(item.kind === 'choreAdded' || item.kind === 'choreRequest') && inbox.actOnChore ? (
                <ChoreActions item={item} act={inbox.actOnChore} onClear={() => inbox.dismiss(item.id)} />
              ) : item.kind === 'invite' ? (
                // An invite to my email: Open shows the usual "Join …?" screen; OK clears it.
                <>
                  <a className="remove-button" href={`#join=${item.code}`} onClick={() => inbox.dismiss(item.id)}>
                    Open
                  </a>
                  <button type="button" className="remove-button" aria-label={`Clear "${inboxText(item)}"`} onClick={() => inbox.dismiss(item.id)}>
                    Clear
                  </button>
                </>
              ) : item.kind === 'moneyAsk' && !item.answer ? (
                // A money ask I haven't answered: the reply goes back to their Inbox.
                <AnswerAsk item={item} onAnswer={inbox.answerMoneyAsk} />
              ) : (
                <>
                  {item.answer && (
                    <span className="chore-status">{item.answer === 'fulfilled' ? 'Fulfilled · in your money' : 'Denied'}</span>
                  )}
                  {((item.kind === 'moneyAnswer' && item.answer === 'fulfilled') || item.kind === 'chorePaid') && (
                    <span className="chore-status">{item.recorded ? 'Added to your money' : 'Adding to your money…'}</span>
                  )}
                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`OK, clear "${inboxText(item)}"`}
                    onClick={() => inbox.dismiss(item.id)}
                  >
                    OK
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {others.length > 0 ? (
        <AskForMoneyForm others={others} onAsk={inbox.askForMoney} />
      ) : (
        <p className="hint inbox-setting">To ask someone for money, they need to be in the circle you&rsquo;re looking at.</p>
      )}
      <p className="hint inbox-setting">
        Read messages clear themselves after {clearAfterLabel(inbox.clearAfterDays).toLowerCase()}. Change it in your Profile.
      </p>
    </section>
  )
}

// A low-key "could you send me $20 for groceries?" to someone in the circle. It only lands in their Inbox.
function AskForMoneyForm({ others, onAsk }: { others: Member[]; onAsk: (toId: string, cents: number, note: string) => Promise<void> }) {
  const [toId, setToId] = useState(others[0].id)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const cents = parseAmountToCents(amount)
    if (cents === null) return setError('Type an amount, like 20 or 4.50.')
    setError('')
    const name = others.find((member) => member.id === toId)?.name ?? 'them'
    onAsk(toId, cents, note.trim()).then(
      () => {
        setMessage(`Asked ${name}. Their answer will show up here.`)
        setAmount('')
        setNote('')
      },
      () => setError('Couldn’t send that. Check your connection and try again.'),
    )
  }

  return (
    <form className="ask-money" aria-label="Ask for money" onSubmit={handleSubmit} noValidate>
      <h3>Ask for money</h3>
      <div className="field-row">
        <div className="field field-fixed">
          <label htmlFor="ask-money-to">Ask</label>
          <select id="ask-money-to" value={toId} onChange={(event) => setToId(event.target.value)}>
            {others.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field field-fixed">
          <label htmlFor="ask-money-amount">Amount</label>
          <input id="ask-money-amount" type="text" inputMode="decimal" value={amount} placeholder="20" onChange={(event) => setAmount(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ask-money-note">For (optional)</label>
          <input id="ask-money-note" type="text" value={note} maxLength={80} placeholder="groceries" onChange={(event) => setNote(event.target.value)} />
        </div>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
      <div className="form-actions">
        <button type="submit" className="secondary-button">
          Send ask
        </button>
      </div>
    </form>
  )
}

// Answering a money ask: how it was sent, then Fulfilled (recorded as money out in my book) or Deny.
function AnswerAsk({
  item,
  onAnswer,
}: {
  item: InboxItem
  onAnswer: (item: InboxItem, answer: MoneyAnswer, paymentMode?: PaymentMode) => Promise<void>
}) {
  const [mode, setMode] = useState<PaymentMode>('Venmo')
  const [error, setError] = useState('')
  const answer = (choice: MoneyAnswer) =>
    onAnswer(item, choice, mode).catch(() => setError('Couldn’t send your answer. Check your connection and try again.'))
  return (
    <div className="answer-ask">
      {/* Opens Venmo, Cash App or PayPal with them and the amount filled in; then come back and press Fulfilled. */}
      {item.fromUid && <PayButton personId={item.fromUid} name={item.fromName} amountCents={item.amountCents ?? 0} note={item.note ?? ''} />}
      <select aria-label="Sent by" value={mode} onChange={(event) => setMode(event.target.value as PaymentMode)}>
        {PAYMENT_MODES.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <button type="button" className="remove-button" onClick={() => void answer('fulfilled')}>
        Fulfilled
      </button>
      <button type="button" className="remove-button" onClick={() => void answer('denied')}>
        Deny
      </button>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

// A chore in the Inbox. A request: Accept or Decline. A new chore: Claim or Skip.
// Answering clears the message (the chore is on the Chores page now); if it was already taken
// or deleted, say so and offer Clear.
function ChoreActions({
  item,
  act,
  onClear,
}: {
  item: InboxItem
  act: (item: InboxItem, action: 'claim' | 'accept' | 'decline') => Promise<'done' | 'taken' | 'gone'>
  onClear: () => void
}) {
  const [note, setNote] = useState('')
  const run = (action: 'claim' | 'accept' | 'decline') =>
    act(item, action).then(
      (result) => {
        if (result === 'done') return onClear()
        setNote(result === 'taken' ? (item.kind === 'choreAdded' ? 'Someone already claimed it.' : 'Already answered.') : 'That chore was deleted.')
      },
      () => setNote('Couldn’t do that. Check your connection and try again.'),
    )
  if (note && note !== 'Couldn’t do that. Check your connection and try again.') {
    return (
      <div className="answer-ask">
        <p className="hint" role="status">
          {note}
        </p>
        <button type="button" className="remove-button" aria-label={`Clear "${inboxText(item)}"`} onClick={onClear}>
          Clear
        </button>
      </div>
    )
  }
  return (
    <div className="answer-ask">
      {item.kind === 'choreAdded' ? (
        <>
          <button type="button" className="remove-button" onClick={() => void run('claim')}>
            Claim
          </button>
          <button type="button" className="remove-button" aria-label={`Skip "${inboxText(item)}"`} onClick={onClear}>
            Skip
          </button>
        </>
      ) : (
        <>
          <button type="button" className="remove-button" onClick={() => void run('accept')}>
            Accept
          </button>
          <button type="button" className="remove-button" onClick={() => void run('decline')}>
            Decline
          </button>
        </>
      )}
      {note && (
        <p className="field-error" role="alert">
          {note}
        </p>
      )}
    </div>
  )
}
