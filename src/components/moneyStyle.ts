// Colour class for an amount: green when up, clay when down, plain at zero.
export function amountClass(cents: number): string {
  if (cents > 0) return 'amount-in'
  if (cents < 0) return 'amount-out'
  return ''
}
