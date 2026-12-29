// One person's own money and day log.

import type { Entry } from './entries.ts'
import type { RecurringRule } from './recurring.ts'

export interface Ledger {
  entries: Entry[]
  rules: RecurringRule[]
}

export const EMPTY_LEDGER: Ledger = { entries: [], rules: [] }
