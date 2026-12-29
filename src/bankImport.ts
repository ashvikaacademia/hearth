// Import from your bank: read a CSV or OFX/QFX/QBO statement downloaded from the bank's website, entirely in
// this browser, and turn its rows into money entries to review. Nothing is sent anywhere until
// you add the rows you keep. Hearth reads; it never connects to the bank or moves money.

import { MAX_AMOUNT_CENTS, MAX_TEXT_LENGTH, type MoneyEntry, type PaymentMode } from './entries.ts'
import { parseDateKey } from './recurring.ts'

export interface BankRow {
  id: string // the same row always gets the same id, so importing a file twice adds nothing twice
  date: string // YYYY-MM-DD
  description: string
  amountCents: number // always positive
  direction: 'in' | 'out'
  account?: string // a linked bank's account, like "Plaid Checking ••0000"
}

/** Splits CSV text into rows of cells, handling "quoted, cells" and "" for a quote. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((value) => value.trim() !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  row.push(cell)
  if (row.some((value) => value.trim() !== '')) rows.push(row)
  return rows
}

/** "11/16/2026", "11/16/26", "2026-11-16" → "2026-11-16"; null if it isn't a date. */
export function bankDate(text: string): string | null {
  const value = text.trim()
  let year: number, month: number, day: number
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(value)
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(value)
  if (iso) [year, month, day] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (us) [month, day, year] = [Number(us[1]), Number(us[2]), Number(us[3].length === 2 ? `20${us[3]}` : us[3])]
  else return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** "$1,234.56", "(12.00)", "-12" → signed cents; null if it isn't an amount. Brackets mean negative. */
export function bankAmount(text: string): number | null {
  const value = text.trim().replace(/[$,\s]/g, '')
  if (value === '') return null
  const negative = /^\(.*\)$/.test(value) || value.startsWith('-')
  const digits = value.replace(/[()+-]/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(digits)) return null
  const [whole, fraction = ''] = digits.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return negative ? -cents : cents
}

// Finds a column by the words banks use in their headers.
function column(header: string[], words: string[]): number {
  return header.findIndex((name) => words.some((word) => name.toLowerCase().includes(word)))
}

// A short, steady fingerprint of a row, for its id (not for security).
function fingerprint(text: string): string {
  let hash = 5381
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0
  return hash.toString(36)
}

export type ReadResult = { rows: BankRow[]; skipped: number } | { error: string }

/** Is this an OFX / QFX / QBO file (the "Quicken" or "Money" download banks offer)? */
export function isOfx(text: string): boolean {
  return /OFXHEADER|<OFX>/i.test(text)
}

// One tag's value inside an OFX transaction. Older OFX files have no closing tags, so a value
// runs until the next "<" or the end of the line.
function ofxValue(block: string, tag: string): string {
  const match = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block)
  return match ? match[1].trim() : ''
}

/**
 * Reads an OFX / QFX / QBO statement: every <STMTTRN> is a transaction with a posted date, a
 * signed amount (negative = money out), a name and the bank's own id for it (FITID), which
 * keeps re-imports from adding anything twice.
 */
export function readOfx(text: string): ReadResult {
  const blocks = text.split(/<STMTTRN>/i).slice(1).map((block) => block.split(/<\/STMTTRN>/i)[0])
  if (blocks.length === 0) return { error: 'No transactions found in that file.' }
  const rows: BankRow[] = []
  let skipped = 0
  for (const block of blocks) {
    const posted = ofxValue(block, 'DTPOSTED').slice(0, 8)
    const date = /^\d{8}$/.test(posted) ? `${posted.slice(0, 4)}-${posted.slice(4, 6)}-${posted.slice(6, 8)}` : null
    const signed = bankAmount(ofxValue(block, 'TRNAMT'))
    if (date === null || signed === null || signed === 0 || Math.abs(signed) > MAX_AMOUNT_CENTS) {
      skipped++
      continue
    }
    const description = (ofxValue(block, 'NAME') || ofxValue(block, 'MEMO')).replace(/\s+/g, ' ').slice(0, MAX_TEXT_LENGTH)
    const bankId = ofxValue(block, 'FITID') || `${date}|${Math.abs(signed)}|${description}`
    rows.push({
      id: `bank_${fingerprint(`ofx|${bankId}`)}`,
      date,
      description: description.replace(/&amp;/g, '&'),
      amountCents: Math.abs(signed),
      direction: signed < 0 ? 'out' : 'in',
    })
  }
  return { rows, skipped }
}

/**
 * Reads a statement. It needs a header row with a date, a description, and either one amount
 * column or separate debit/credit (withdrawal/deposit) columns. `outIsPositive`: some card
 * statements show spending as positive numbers; then flip it.
 */
export function readStatement(text: string, outIsPositive = false): ReadResult {
  if (isOfx(text)) return readOfx(text) // OFX amounts are always signed the standard way
  const [header, ...lines] = parseCsv(text)
  if (!header) return { error: 'That file is empty.' }
  const dateAt = column(header, ['date'])
  const descriptionAt = column(header, ['description', 'payee', 'merchant', 'name', 'memo', 'details'])
  const amountAt = column(header, ['amount'])
  const debitAt = column(header, ['debit', 'withdrawal', 'money out', 'paid out'])
  const creditAt = column(header, ['credit', 'deposit', 'money in', 'paid in'])
  if (dateAt === -1 || descriptionAt === -1 || (amountAt === -1 && debitAt === -1 && creditAt === -1)) {
    return { error: 'Hearth couldn’t find the Date, Description and Amount columns. Download the statement as CSV and try again.' }
  }
  const rows: BankRow[] = []
  const seen = new Map<string, number>() // the same purchase twice in a day still gets two ids
  let skipped = 0
  for (const line of lines) {
    const date = bankDate(line[dateAt] ?? '')
    let signed: number | null = null
    if (amountAt !== -1) {
      const amount = bankAmount(line[amountAt] ?? '')
      signed = amount === null ? null : outIsPositive ? -amount : amount
    } else {
      const debit = bankAmount(line[debitAt] ?? '')
      const credit = bankAmount(line[creditAt] ?? '')
      signed = debit !== null && debit !== 0 ? -Math.abs(debit) : credit !== null ? Math.abs(credit) : null
    }
    if (date === null || signed === null || signed === 0 || Math.abs(signed) > MAX_AMOUNT_CENTS) {
      skipped++
      continue
    }
    const description = (line[descriptionAt] ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_TEXT_LENGTH)
    // The id ignores the sign, so ticking "spending shows as positive" keeps the same rows.
    const key = `${date}|${Math.abs(signed)}|${description}`
    const count = (seen.get(key) ?? 0) + 1
    seen.set(key, count)
    rows.push({
      id: `bank_${fingerprint(`${key}|${count}`)}`,
      date,
      description,
      amountCents: Math.abs(signed),
      direction: signed < 0 ? 'out' : 'in',
    })
  }
  return { rows, skipped }
}

/** A kept row as a money entry, on the day it happened. */
export function entryFromBankRow(row: BankRow, paymentMode: PaymentMode, now = new Date()): MoneyEntry {
  return {
    id: row.id,
    kind: 'money',
    date: row.date,
    createdAt: (parseDateKey(row.date) > now ? now : parseDateKey(row.date)).toISOString(), // start of that day
    amountCents: row.amountCents,
    direction: row.direction,
    paymentMode,
    note: row.description,
  }
}
