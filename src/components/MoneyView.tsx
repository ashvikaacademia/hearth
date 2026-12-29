// The Money page for whoever is signed in: balance, who owes whom, and repeating entries.

import { type Chore, type ChoreDebt, choreDebts } from '../chores.ts'
import { type Entry, type PaymentMode, entriesForDate, localDateKey } from '../entries.ts'
import type { Ledger } from '../ledger.ts'
import type { Member } from '../members.ts'
import { type RecurringRule, catchUpRules } from '../recurring.ts'
import { BalanceCard } from './BalanceCard.tsx'
import { LoansCard } from './LoansCard.tsx'
import { RecurringCard } from './RecurringCard.tsx'
import type { BankLink } from '../useBankLink.ts'
import { BankImportCard } from './BankImportCard.tsx'

interface MoneyViewProps {
  me: Member
  members: Member[]
  ledger: Ledger
  chores: Chore[]
  today: Date
  onChangeLedger: (change: (ledger: Ledger) => Ledger) => void
  onPayChoreDebt: (debt: ChoreDebt, paymentMode: PaymentMode) => void
  onOpenMoneyHistory: () => void
  bank?: BankLink // signed in only: live bank linking
}

export function MoneyView({
  me,
  members,
  ledger,
  chores,
  today,
  onChangeLedger,
  onPayChoreDebt,
  onOpenMoneyHistory,
  bank,
}: MoneyViewProps) {
  const todayKey = localDateKey(today)
  // Only chore pay that involves the signed-in person.
  const myChoreDebts = choreDebts(chores).filter((debt) => debt.payerId === me.id || debt.earnerId === me.id)
  const addEntry = (entry: Entry) => onChangeLedger((current) => ({ ...current, entries: [...current.entries, entry] }))

  function addRule(rule: RecurringRule) {
    // Add the rule's entries that are already due (today, or past days if it starts earlier).
    const { rules, newEntries } = catchUpRules([rule], todayKey)
    onChangeLedger((current) => ({ entries: [...current.entries, ...newEntries], rules: [...current.rules, ...rules] }))
  }

  return (
    <>
      <BalanceCard allEntries={ledger.entries} todaysEntries={entriesForDate(ledger.entries, todayKey)} />
      {/* Opens History with Show set to Money. */}
      <button type="button" className="secondary-button history-link" onClick={onOpenMoneyHistory}>
        See money history ›
      </button>
      <LoansCard
        entries={ledger.entries}
        me={me}
        members={members}
        choreDebts={myChoreDebts}
        onAdd={addEntry}
        onPayChoreDebt={onPayChoreDebt}
      />
      <RecurringCard
        rules={ledger.rules}
        todayKey={todayKey}
        onAddRule={addRule}
        onRemoveRule={(ruleId) =>
          onChangeLedger((current) => ({ ...current, rules: current.rules.filter((rule) => rule.id !== ruleId) }))
        }
      />
      {/* Bank statements: read on this device, reviewed, then added to my money. */}
      <BankImportCard
        existingIds={new Set(ledger.entries.map((entry) => entry.id))}
        onAdd={(added) => onChangeLedger((current) => ({ ...current, entries: [...current.entries, ...added] }))}
        bank={bank}
      />
    </>
  )
}
