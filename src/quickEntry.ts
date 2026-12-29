// Reads one line typed the way you'd say it ("coffee 4.50 venmo 9am") and works out
// what kind of entry it is. Anything it can't read is simply a "did something".

import {
  MAX_AMOUNT_CENTS,
  type MoneyDirection,
  type PaymentMode,
  formatCents,
  localDateKey,
  parseAmountToCents,
  pickedTime,
} from './entries.ts'

// When: a time picked from the words, and a day other than today ("yesterday" → its date key).
interface When {
  happenedAt?: Date
  onDate?: string
}

type OneReading =
  | ({ kind: 'activity'; text: string } & When)
  | ({
      kind: 'money'
      amountCents: number
      direction: MoneyDirection
      paymentMode: PaymentMode
      note: string
    } & When)

// What Hearth will save, and, when a line could mean two things ("lunch 12": at 12, or $12?),
// the other reading, offered as a one-tap switch.
export type QuickEntry = OneReading & { otherReading?: OneReading }

// Words that name how you paid.
const MODE_WORDS: [RegExp, PaymentMode][] = [
  [/\b(card|credit|debit)\b/i, 'Card'],
  [/\bzelle\b/i, 'Zelle'],
  [/\bvenmo\b/i, 'Venmo'],
  [/\bcash\b/i, 'Cash'],
]

// Words that mean money came in rather than went out.
const IN_WORDS = /\b(got|received|earned|salary|income|refund|refunded|sold|paid me|allowance)\b/i

// Words that make a plain number count as money ("spent 12", "got paid 200").
const MONEY_WORDS = /\b(paid|pay|spent|spend|bought|buy|cost|got|received|earned|salary|income|refund|sold|allowance|bill|rent)\b/i

// "9am", "8:30 pm", "at 9 am" → "09:00" style; "at 20:30" also works.
const TIME_PATTERN = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\bat\s+(\d{1,2}):(\d{2})\b/i

export function readTime(text: string): { time: string; rest: string } {
  const match = TIME_PATTERN.exec(text)
  if (match === null) return { time: '', rest: text }
  let hours: number
  let minutes: number
  if (match[3] !== undefined) {
    if (Number(match[1]) < 1 || Number(match[1]) > 12) return { time: '', rest: text } // "25pm" isn't a time
    hours = Number(match[1]) % 12 + (match[3].toLowerCase() === 'pm' ? 12 : 0) // 12am → 0, 12pm → 12
    minutes = Number(match[2] ?? '0')
  } else {
    hours = Number(match[4])
    minutes = Number(match[5])
  }
  if (hours > 23 || minutes > 59) return { time: '', rest: text }
  const time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
  return { time, rest: text.replace(match[0], ' ') }
}

// Squeezes extra spaces left behind after taking words out.
function tidy(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

// "yesterday" moves the entry one day back; the word itself isn't kept in what you did.
const YESTERDAY = /\b(yesterday|yday)\b/i

// A number at the very end with nothing saying what it is ("lunch 12"): the hour or the dollars?
const TRAILING_NUMBER = /^(.*\S)\s+(\d{1,4})$/

/** "12" → 12 PM, "7" → 7 AM, "3" → 3 PM: daytime hours, the way people mean them. */
function hourFromNumber(hour: number): string {
  const hours = hour === 12 || hour <= 6 ? (hour % 12) + 12 : hour
  return `${String(hours).padStart(2, '0')}:00`
}

export function parseQuickEntry(line: string, now: Date): QuickEntry {
  // Take "yesterday" out first, and read the rest as if typed yesterday.
  const yesterday = YESTERDAY.test(line)
  const day = new Date(now)
  if (yesterday) day.setDate(day.getDate() - 1)
  const words = yesterday ? tidy(line.replace(YESTERDAY, ' ')) : line
  const dayOnly: When = yesterday ? { onDate: localDateKey(day) } : {}

  const reading = readOneWay(words, day, dayOnly)
  // "lunch 12": nothing says time or money, so it could be either. Default: the time (12 PM),
  // with "$12" offered as the other reading. A number past 12 ("lunch 15") is the dollars.
  const trailing = TRAILING_NUMBER.exec(tidy(words))
  if (reading.kind === 'activity' && reading.happenedAt === undefined && trailing !== null) {
    const [, text, digits] = trailing
    const number = Number(digits)
    const asMoney: OneReading = { kind: 'money', amountCents: number * 100, direction: 'out', paymentMode: 'Other', note: text, ...dayOnly }
    if (number >= 1 && number <= 12) {
      const atHour: OneReading = { kind: 'activity', text, happenedAt: pickedTime(hourFromNumber(number), day), ...dayOnly }
      return { ...atHour, otherReading: asMoney }
    }
    if (number > 12) return { ...asMoney, otherReading: reading }
  }
  return reading
}

function readOneWay(line: string, now: Date, dayOnly: When): OneReading {
  const { time, rest } = readTime(line)
  const happenedAt = pickedTime(time, now)
  const withTime: When = happenedAt ? { happenedAt } : dayOnly

  // An amount looks like "$12", "4.50", or a plain number when the line is clearly about money.
  const modeMatch = MODE_WORDS.find(([pattern]) => pattern.test(rest))
  const amountMatch = /\$\s?\d[\d,]*(\.\d{1,2})?|\b\d[\d,]*\.\d{1,2}\b|\b\d[\d,]*\b/.exec(rest)
  const looksLikeMoney =
    amountMatch !== null &&
    (amountMatch[0].includes('$') ||
      amountMatch[0].includes('.') ||
      modeMatch !== undefined ||
      MONEY_WORDS.test(rest) ||
      rest.trim() === amountMatch[0]) // a number on its own ("50") is money
  const amountCents = looksLikeMoney && amountMatch ? parseAmountToCents(amountMatch[0].replace(/\s/g, '')) : null

  if (amountMatch === null || amountCents === null || amountCents > MAX_AMOUNT_CENTS) {
    return { kind: 'activity', text: tidy(rest) || tidy(line), ...withTime }
  }

  let note = rest.replace(amountMatch[0], ' ')
  if (modeMatch) note = note.replace(modeMatch[0], ' ')
  return {
    kind: 'money',
    amountCents,
    direction: IN_WORDS.test(rest) ? 'in' : 'out',
    paymentMode: modeMatch ? modeMatch[1] : 'Other',
    // Drop a "with"/"via" left at the end, a lone "-" or "+" left where the amount was ("coffee -4.50"),
    // and a leading "spent on"/"spent for" ("spent 20 on groceries" → "groceries").
    note: tidy(
      note
        .replace(/\b(with|via|by|on)\s*$/i, '')
        .replace(/(^|\s)[-–+](?=\s|$)/g, ' ')
        .replace(/^\s*spent\s+(on|for)?\s*(?=\S)/i, ''),
    ),
    ...withTime,
  }
}

/**
 * Splits a line into separate things wherever there's a comma (followed by a space) or a
 * semicolon: "coffee 4.50 venmo, met jake 8pm" is two entries. "$1,250" stays one amount.
 */
export function parseQuickLine(line: string, now: Date): QuickEntry[] {
  return line
    .split(/;|,\s+/)
    .map((part) => part.trim())
    .filter((part) => /[\p{L}\p{N}]/u.test(part)) // skip bits with no letters or numbers, like ",,," 
    .map((part) => parseQuickEntry(part, now))
}

function formatClock(moment: Date): string {
  return moment.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** The switch's words for the other reading: "Meant $12?" or "Meant at 12 PM?" */
export function otherReadingLabel(reading: OneReading): string {
  if (reading.kind === 'money') return `Meant ${formatCents(reading.amountCents)}?`
  if (reading.happenedAt) return `Meant at ${formatClock(reading.happenedAt)}?`
  return `Meant just "${reading.text}"?`
}

/** The entry with its two readings swapped (the switch was pressed). */
export function swapReading(entry: QuickEntry): QuickEntry {
  if (!entry.otherReading) return entry
  const { otherReading, ...current } = entry
  return { ...otherReading, otherReading: current }
}

/** One line saying what Hearth understood, shown before saving. */
export function describeQuickEntry(entry: OneReading): string {
  const day = entry.onDate && !entry.happenedAt ? ' · yesterday' : ''
  const when = (entry.happenedAt ? ` · ${formatClock(entry.happenedAt)}` : '') + day
  if (entry.kind === 'activity') return `Did something: "${entry.text}"${when}`
  const direction = entry.direction === 'in' ? 'Money in' : 'Money out'
  const note = entry.note ? ` · "${entry.note}"` : ''
  return `${direction} · ${formatCents(entry.amountCents)} · ${entry.paymentMode}${note}${when}`
}
