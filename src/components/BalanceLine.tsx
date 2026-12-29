// A one-line balance for the Today page. Tapping it opens the Money page for the details.

import { type Entry, formatCents, formatSignedCents, moneyTotals, netCents } from '../entries.ts'
import { amountClass } from './moneyStyle.ts'

interface BalanceLineProps {
  allEntries: Entry[]
  todaysEntries: Entry[]
  onOpenMoney: () => void
}

export function BalanceLine({ allEntries, todaysEntries, onOpenMoney }: BalanceLineProps) {
  const balance = netCents(moneyTotals(allEntries))
  const todayChange = netCents(moneyTotals(todaysEntries))

  return (
    <button data-tour="balance" type="button" className="balance-line" onClick={onOpenMoney} aria-label="Balance, open Money">
      <span className="chip-label">Balance</span>
      <strong className={balance < 0 ? 'amount-out' : ''} data-testid="balance-line">
        {balance < 0 ? formatSignedCents(balance) : formatCents(balance)}
      </strong>
      <span className={amountClass(todayChange)}>{formatSignedCents(todayChange)} today</span>
      <span className="balance-line-arrow" aria-hidden="true">
        ›
      </span>
    </button>
  )
}
