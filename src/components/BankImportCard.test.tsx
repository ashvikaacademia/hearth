import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { type BankRow, readStatement } from '../bankImport.ts'
import { BankImportCard } from './BankImportCard.tsx'

afterEach(cleanup)

const csv = 'Date,Description,Amount\n11/14/2026,Coffee,-4.50\n11/15/2026,Paycheck,1200.00\n'
const statement = () => new File([csv], 'statement.csv', { type: 'text/csv' })

test('a statement’s rows are ticked for review, then added as money entries', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn()
  render(<BankImportCard existingIds={new Set()} onAdd={onAdd} />)
  await user.upload(screen.getByLabelText('Choose a statement file'), statement())
  expect(await screen.findByText('Coffee')).toBeTruthy()
  await user.click(screen.getByRole('checkbox', { name: /Paycheck/ })) // leave the paycheck out
  await user.click(screen.getByRole('button', { name: 'Add 1 to my money' }))
  expect(onAdd).toHaveBeenCalledWith([expect.objectContaining({ note: 'Coffee', amountCents: 450, direction: 'out', paymentMode: 'Card', date: '2026-11-14' })])
})

test('rows already imported are shown but can’t be added again', async () => {
  const read = readStatement(csv)
  if ('error' in read) throw new Error(read.error)
  render(<BankImportCard existingIds={new Set([read.rows[0].id])} onAdd={vi.fn()} />)
  await userEvent.setup().upload(screen.getByLabelText('Choose a statement file'), statement())
  expect(await screen.findByText(/already in Hearth/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add 1 to my money' })).toBeTruthy()
})

// A linked bank (through Plaid): Get new transactions fills the same review list.
const linkedBank = (rows: BankRow[] | null) => ({
  status: 'ready' as const,
  banks: [
    { id: 'b1', institution: 'First Platypus Bank' },
    { id: 'b2', institution: 'Tartan Bank' },
  ],
  error: '',
  link: vi.fn(),
  unlink: vi.fn(),
  fetchRows: vi.fn(() => Promise.resolve(rows)),
})
const lunch: BankRow = { id: 'plaid_t1', date: '2026-11-20', description: 'Lunch', amountCents: 1250, direction: 'out', account: 'Plaid Checking ••0000' }
const pay: BankRow = { id: 'plaid_t2', date: '2026-11-21', description: 'Paycheck', amountCents: 50000, direction: 'in' }

test('a linked bank’s new transactions are ticked for review, then added', async () => {
  const user = userEvent.setup()
  const onAdd = vi.fn()
  render(<BankImportCard existingIds={new Set()} onAdd={onAdd} bank={linkedBank([lunch, pay])} />)
  expect(screen.getByText('First Platypus Bank')).toBeTruthy()
  expect(screen.getByText('Tartan Bank')).toBeTruthy() // more than one bank
  expect(screen.getByRole('button', { name: 'Link another bank' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Get new transactions' }))
  expect(await screen.findByText('Lunch')).toBeTruthy()
  expect(screen.getByText(/Plaid Checking ••0000/)).toBeTruthy() // which account it came from
  await user.click(screen.getByRole('button', { name: 'Add 2 to my money' }))
  expect(onAdd).toHaveBeenCalledWith([
    expect.objectContaining({ id: 'plaid_t1', note: 'Lunch', amountCents: 1250, direction: 'out' }),
    expect.objectContaining({ id: 'plaid_t2', note: 'Paycheck', direction: 'in' }),
  ])
  expect(screen.getByRole('status').textContent).toContain('from your bank')
})

test('getting transactions again adds nothing twice', async () => {
  const user = userEvent.setup()
  render(<BankImportCard existingIds={new Set(['plaid_t1', 'plaid_t2'])} onAdd={vi.fn()} bank={linkedBank([lunch, pay])} />)
  await user.click(screen.getByRole('button', { name: 'Get new transactions' }))
  expect((await screen.findByRole('status')).textContent).toContain('already in Hearth')
})

test('each linked bank has its own Unlink', async () => {
  const bank = linkedBank([])
  render(<BankImportCard existingIds={new Set()} onAdd={vi.fn()} bank={bank} />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Unlink Tartan Bank' }))
  expect(bank.unlink).toHaveBeenCalledWith('b2')
})

test('without an account (the demo) there is no bank linking, only statement files', () => {
  render(<BankImportCard existingIds={new Set()} onAdd={vi.fn()} />)
  expect(screen.queryByRole('button', { name: /Link a bank|Get new transactions/ })).toBeNull()
  expect(screen.getByLabelText('Choose a statement file')).toBeTruthy()
})
