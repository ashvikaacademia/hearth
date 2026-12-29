// Who sees what: a kid can hide parts of their page from the grown-ups in their circles, as
// far as their age allows. The database rules enforce the same limits (firestore.rules).
//   under 13: nothing can be hidden
//   13 to 15: the day log
//   16 to 17: also spending and loans (grown-ups still see the total balance)
//   18 and over: not a kid, so nobody views their page at all

export const PRIVACY_PARTS = ['dayLog', 'spending', 'loans'] as const
export type PrivacyPart = (typeof PRIVACY_PARTS)[number]

/** true = hidden from grown-ups (when the age allows it). */
export type Privacy = Record<PrivacyPart, boolean>

export const NOTHING_HIDDEN: Privacy = { dayLog: false, spending: false, loans: false }

export const PRIVACY_LABELS: Record<PrivacyPart, string> = {
  dayLog: 'My day log',
  spending: 'My spending',
  loans: 'Who I lend to and borrow from',
}

/** What can be hidden at this age (null = not set, treated as under 13), or if a grown-up allowed it. */
export function hideableAt(age: number | null, granted = false): PrivacyPart[] {
  if (age === null || age < 13) return granted ? ['dayLog'] : []
  if (age < 16) return ['dayLog']
  return [...PRIVACY_PARTS]
}

/** The parts grown-ups may see: everything not both chosen to hide and hideable at this age. */
export function visibleParts(privacy: Privacy, age: number | null, granted = false): PrivacyPart[] {
  const hideable = hideableAt(age, granted)
  return PRIVACY_PARTS.filter((part) => !(privacy[part] && hideable.includes(part)))
}

export function parsePrivacy(value: unknown): Privacy {
  if (typeof value !== 'object' || value === null) return NOTHING_HIDDEN
  const p = value as Record<string, unknown>
  return { dayLog: p.dayLog === true, spending: p.spending === true, loans: p.loans === true }
}

/** What someone chose to share of their own page with their circles (nothing, unless they tick it). */
export type Sharing = Privacy & { balance: boolean } // here true = shared

export const NOTHING_SHARED: Sharing = { dayLog: false, spending: false, loans: false, balance: false }

export function parseSharing(value: unknown): Sharing {
  if (typeof value !== 'object' || value === null) return NOTHING_SHARED
  const s = value as Record<string, unknown>
  return { dayLog: s.dayLog === true, spending: s.spending === true, loans: s.loans === true, balance: s.balance === true }
}
