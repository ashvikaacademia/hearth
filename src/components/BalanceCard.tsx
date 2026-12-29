// The "Balance" card at the top: all-time in minus out, like a trading page,
// with today's change underneath.

import { type Entry, formatCents, formatSignedCents, moneyTotals, netCents } from '../entries.ts'
import { MoneyChips } from './MoneyChips.tsx'
import { amountClass } from './moneyStyle.ts'

interface BalanceCardProps {
  allEntries: Entry[]
  todaysEntries: Entry[]
}

export function BalanceCard({ allEntries, todaysEntries }: BalanceCardProps) {
  const balance = netCents(moneyTotals(allEntries))
  const todayTotals = moneyTotals(todaysEntries)
  const todayChange = netCents(todayTotals)

  return (
    <section className="card balance-card" aria-labelledby="balance-heading">
      <h2 id="balance-heading" className="balance-label">
        Balance
      </h2>
      {/* A negative balance keeps its minus sign; a positive one has no plus. */}
      <p className={`balance-amount ${balance < 0 ? 'amount-out' : ''}`} data-testid="balance">
        {balance < 0 ? formatSignedCents(balance) : formatCents(balance)}
      </p>
      <p className="balance-today">
        <span className={amountClass(todayChange)} data-testid="today-change">
          {formatSignedCents(todayChange)} today
        </span>
      </p>
      <MoneyChips totals={todayTotals} showNet={false} />
    </section>
  )
}
