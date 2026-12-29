// "Import from your bank", on Money. Two ways in, one review list (tick the ones to keep, then add):
//  - a linked bank (signed in): Get new transactions asks the bank, read-only, through Plaid;
//  - a statement file downloaded from the bank's website (CSV, OFX, QFX, QBO), read only in this browser.
// Hearth never moves money.

import { type ChangeEvent, useState } from 'react'
import { type BankRow, entryFromBankRow, isOfx, readStatement } from '../bankImport.ts'
import { type Entry, PAYMENT_MODES, type PaymentMode, formatCents } from '../entries.ts'
import type { BankLink } from '../useBankLink.ts'

interface BankImportCardProps {
  existingIds: Set<string> // entries already in my money, so a re-import adds nothing twice
  onAdd: (entries: Entry[]) => void
  bank?: BankLink // signed in, with Hearth's server set up: live linking
}

export function BankImportCard({ existingIds, onAdd, bank }: BankImportCardProps) {
  const [text, setText] = useState<string | null>(null) // the file, once picked
  const [fromBank, setFromBank] = useState<BankRow[] | null>(null) // the linked bank's transactions, once fetched
  const [fetching, setFetching] = useState(false)
  const [outIsPositive, setOutIsPositive] = useState(false)
  const [kept, setKept] = useState<Set<string>>(new Set())
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Card')
  const [message, setMessage] = useState('')
  const result = text === null ? null : readStatement(text, outIsPositive)
  const rows = fromBank ?? (result && !('error' in result) ? result.rows : [])
  const tickNew = (all: BankRow[]) => new Set(all.filter((row) => !existingIds.has(row.id)).map((row) => row.id))

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    setMessage('')
    setFromBank(null)
    file.text().then(
      (content) => {
        setText(content)
        // Tick everything new; anything already imported stays unticked.
        const read = readStatement(content, outIsPositive)
        setKept('error' in read ? new Set() : tickNew(read.rows))
      },
      () => setMessage('Couldn’t open that file.'),
    )
  }

  // Ask the linked bank for its transactions and show them for review.
  function getTransactions() {
    if (!bank) return
    setMessage('')
    setFetching(true)
    bank.fetchRows().then((found) => {
      setFetching(false)
      if (found === null) return // the link card shows why
      const fresh = found.filter((row) => !existingIds.has(row.id))
      if (fresh.length === 0) {
        setFromBank(null)
        setMessage(found.length === 0 ? 'No transactions yet. A newly linked bank can take a minute; try again soon.' : 'Nothing new: everything from your bank is already in Hearth.')
        return
      }
      setText(null)
      setFromBank(found)
      setKept(tickNew(found))
    })
  }

  function toggle(row: BankRow, keep: boolean) {
    const next = new Set(kept)
    if (keep) next.add(row.id)
    else next.delete(row.id)
    setKept(next)
  }

  function addKept() {
    const chosen = rows.filter((row) => kept.has(row.id) && !existingIds.has(row.id))
    onAdd(chosen.map((row) => entryFromBankRow(row, paymentMode)))
    setMessage(`Added ${chosen.length} ${chosen.length === 1 ? 'entry' : 'entries'} from ${fromBank ? 'your bank' : 'your statement'}.`)
    setText(null)
    setFromBank(null)
    setKept(new Set())
  }

  return (
    <section data-tour="bank-import" className="card" aria-labelledby="bank-import-heading">
      <h2 id="bank-import-heading">Import from your bank</h2>
      {bank && (
        <div className="bank-link">
          <h3>Linked banks</h3>
          {bank.banks.length > 0 && (
            <ul className="bank-list" aria-label="Linked banks">
              {bank.banks.map((linked) => (
                <li key={linked.id}>
                  <span>
                    <strong>{linked.institution}</strong> · read-only
                  </span>
                  <button
                    type="button"
                    className="link-button"
                    aria-label={`Unlink ${linked.institution}`}
                    onClick={() => bank.unlink(linked.id)}
                  >
                    Unlink
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">
            Sign in to your bank in Plaid&rsquo;s secure window; Hearth never sees your bank password and can only read
            transactions. <strong>Test mode:</strong> choose <em>Continue without phone number</em>, pick First Platypus Bank
            (or Tartan Bank), then sign in with <code>user_good</code> / <code>pass_good</code>.
          </p>
          <div className="bank-link-actions">
            {bank.banks.length > 0 && (
              <button type="button" className="primary-button" disabled={fetching} onClick={getTransactions}>
                {fetching ? 'Getting transactions…' : 'Get new transactions'}
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              disabled={bank.status !== 'ready'}
              onClick={bank.link}
            >
              {bank.status === 'linking' ? 'Opening Plaid…' : bank.banks.length > 0 ? 'Link another bank' : 'Link a bank'}
            </button>
          </div>
          {bank.error && (
            <p className="field-error" role="alert">
              {bank.error}
            </p>
          )}
          <h3>Or a statement file</h3>
        </div>
      )}
      <p className="card-subtitle">
        Download a statement from your bank&rsquo;s website (CSV, or the Quicken/Money file: OFX, QFX or QBO), then pick it
        here. It&rsquo;s read only on this device.
      </p>
      <label className="secondary-button file-button">
        Choose a statement file
        <input type="file" accept=".csv,.ofx,.qfx,.qbo,text/csv" onChange={pickFile} />
      </label>

      {!fromBank && result && 'error' in result && (
        <p className="field-error" role="alert">
          {result.error}
        </p>
      )}

      {rows.length > 0 && (
        <>
          {/* OFX files always sign amounts the standard way, so this only matters for CSV. */}
          {!fromBank && text !== null && !isOfx(text) && (
            <label className="checkbox-label">
              <input type="checkbox" checked={outIsPositive} onChange={(event) => setOutIsPositive(event.target.checked)} />
              On this statement, spending shows as positive numbers (most credit cards)
            </label>
          )}
          <div className="bank-select">
            <button type="button" className="link-button" onClick={() => setKept(tickNew(rows))}>
              Select all
            </button>
            <button type="button" className="link-button" onClick={() => setKept(new Set())}>
              Select none
            </button>
          </div>
          <div className="field field-fixed">
            <label htmlFor="bank-mode">Paid by</label>
            <select id="bank-mode" value={paymentMode} onChange={(event) => setPaymentMode(event.target.value as PaymentMode)}>
              {PAYMENT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {mode}
                </option>
              ))}
            </select>
          </div>
          <ul className="timeline bank-rows" aria-label="Statement rows">
            {rows.map((row) => {
              const already = existingIds.has(row.id)
              return (
                <li key={row.id} className="timeline-item">
                  <label className="checkbox-label bank-row">
                    <input
                      type="checkbox"
                      checked={!already && kept.has(row.id)}
                      disabled={already}
                      onChange={(event) => toggle(row, event.target.checked)}
                    />
                    <span className="timeline-body">
                      <span className="timeline-text">{row.description || 'No description'}</span>
                      <span className="timeline-time">
                        {row.date}
                        {row.account && ` · ${row.account}`}
                        {already && ' · already in Hearth'}
                      </span>
                    </span>
                  </label>
                  <span className={`timeline-amount ${row.direction === 'in' ? 'amount-in' : ''}`}>
                    {row.direction === 'in' ? '+' : '−'}
                    {formatCents(row.amountCents)}
                  </span>
                </li>
              )
            })}
          </ul>
          {!fromBank && result && !('error' in result) && result.skipped > 0 && (
            <p className="hint">{result.skipped} rows weren&rsquo;t transactions (like totals) and were left out.</p>
          )}
          <div className="form-actions">
            <button type="button" className="primary-button" disabled={kept.size === 0} onClick={addKept}>
              Add {kept.size} to my money
            </button>
          </div>
        </>
      )}
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
    </section>
  )
}
