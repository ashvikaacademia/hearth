// Labelled totals, In and Out lightly outlined: "Net +$7.00", "In +$12.00", "Out −$5.00".

import { type MoneyTotals, formatCents, formatSignedCents, netCents } from '../entries.ts'
import { amountClass } from './moneyStyle.ts'

interface MoneyChipsProps {
  totals: MoneyTotals
  showNet: boolean // the Balance card shows net separately, so it hides this box
}

export function MoneyChips({ totals, showNet }: MoneyChipsProps) {
  const net = netCents(totals)
  return (
    <div className="money-chips">
      {showNet && (
        <span className="money-chip money-chip-plain" data-testid="chip-net">
          <span className="chip-label">Net</span>
          <span className={amountClass(net)}>{formatSignedCents(net)}</span>
        </span>
      )}
      <span className="money-chip" data-testid="chip-in">
        <span className="chip-label">In</span>
        <span className="amount-in">
          {totals.inCents > 0 ? '+' : ''}
          {formatCents(totals.inCents)}
        </span>
      </span>
      <span className="money-chip" data-testid="chip-out">
        <span className="chip-label">Out</span>
        {/* No sign on zero: "$0.00", not "−$0.00". */}
        <span>
          {totals.outCents > 0 ? '−' : ''}
          {formatCents(totals.outCents)}
        </span>
      </span>
    </div>
  )
}
