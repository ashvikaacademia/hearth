// What the money inputs hold while the user is typing, and their defaults.
// Kept apart from MoneyFields.tsx because component files should export only components.

import type { MoneyDirection, PaymentMode } from '../entries.ts'

export interface MoneyFieldValues {
  amount: string // kept as typed; turned into cents only when saving
  direction: MoneyDirection
  paymentMode: PaymentMode
  note: string
}

export const EMPTY_MONEY_FIELDS: MoneyFieldValues = {
  amount: '',
  direction: 'out',
  paymentMode: 'Card',
  note: '',
}

export const BAD_AMOUNT_MESSAGE = 'Enter an amount above $0, like 12 or 12.50.'
