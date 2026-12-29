// Live bank linking, read-only, through Plaid (test mode for now: pretend banks). Link as many banks as
// you like; each can have several accounts (checking, savings…).
//
// Link: Plaid's own window opens; you pick your bank and sign in *there* (Hearth never sees the
// password). Plaid hands back a one-time token → Hearth's server swaps it for a read-only key, locks it
// to this account, and Hearth saves only the locked copy, one per bank, in my private area
// (users/{uid}/bankLinks/{id}), which only I can read.
// Get new transactions: each locked copy goes to the server, which asks Plaid and sends back the list.

import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import type { BankRow } from './bankImport.ts'
import { db } from './firebase.ts'
import { askHearthServer } from './hearthServer.ts'

export class BankUnlinked extends Error {} // Plaid no longer allows it: link again

export interface LinkedBank {
  id: string
  institution: string
}

const links = (uid: string) => collection(db, 'users', uid, 'bankLinks')
const oldSingleLink = (uid: string) => doc(db, 'users', uid, 'private', 'bank') // before more than one bank

async function askServer(body: Record<string, string>): Promise<Record<string, unknown>> {
  const { status, answer } = await askHearthServer('bank', body)
  if (status === 410) throw new BankUnlinked()
  if (status >= 300) throw new Error(`Hearth’s server answered ${status}`)
  return answer
}

// Plaid's script, loaded only when someone presses Link a bank.
interface PlaidHandler {
  open: () => void
}
interface PlaidAccount {
  id: string
  name?: string
  mask?: string | null
}
interface PlaidGlobal {
  create: (config: {
    token: string
    onSuccess: (publicToken: string, metadata: { institution?: { name?: string } | null; accounts?: PlaidAccount[] }) => void
    onExit: (error: unknown) => void
  }) => PlaidHandler
}
let plaidLoading: Promise<PlaidGlobal> | null = null
function loadPlaid(): Promise<PlaidGlobal> {
  const ready = (window as unknown as { Plaid?: PlaidGlobal }).Plaid
  if (ready) return Promise.resolve(ready)
  plaidLoading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js'
    script.async = true
    script.onload = () => resolve((window as unknown as { Plaid: PlaidGlobal }).Plaid)
    script.onerror = () => {
      plaidLoading = null
      reject(new Error('Couldn’t load Plaid. Check your connection.'))
    }
    document.head.append(script)
  })
  return plaidLoading
}

/** "Plaid Checking ••0000": an account's name and last four digits, as the bank shows them. */
export function accountLabel(account: PlaidAccount): string {
  const name = (account.name ?? 'Account').slice(0, 40)
  return account.mask ? `${name} ••${account.mask.slice(-4)}` : name
}

/** Every bank I've linked. */
export async function linkedBanks(uid: string): Promise<LinkedBank[]> {
  // An older single link moves into the list, always to the same spot, so doing it twice is harmless.
  const old = (await getDoc(oldSingleLink(uid))).data()
  if (typeof old?.sealed === 'string') {
    await setDoc(doc(links(uid), 'first'), { ...old, accounts: old.accounts ?? {} })
    await deleteDoc(oldSingleLink(uid))
  }
  // The same locked key saved twice is one bank: keep one copy.
  const found = await getDocs(links(uid))
  const seen = new Set<string>()
  const banks: LinkedBank[] = []
  for (const link of found.docs) {
    const sealed = link.data().sealed
    if (typeof sealed !== 'string') continue
    if (seen.has(sealed)) {
      await deleteDoc(link.ref).catch(() => {})
      continue
    }
    seen.add(sealed)
    banks.push({ id: link.id, institution: String(link.data().institution ?? 'Your bank') })
  }
  return banks
}

/** Opens Plaid's window; once you've signed in to your bank there, saves the locked key. */
export async function linkBank(uid: string): Promise<LinkedBank> {
  const [{ linkToken }, Plaid] = await Promise.all([askServer({ action: 'linkToken' }), loadPlaid()])
  const { publicToken, institution, accounts } = await new Promise<{
    publicToken: string
    institution: string
    accounts: Record<string, string>
  }>((resolve, reject) => {
    Plaid.create({
      token: String(linkToken),
      onSuccess: (token, metadata) =>
        resolve({
          publicToken: token,
          institution: (metadata.institution?.name ?? 'Your bank').slice(0, 80),
          // Each account's name, to say where a transaction came from.
          accounts: Object.fromEntries((metadata.accounts ?? []).map((account) => [account.id, accountLabel(account)])),
        }),
      onExit: () => reject(new Error('cancelled')),
    }).open()
  })
  const { sealed } = await askServer({ action: 'connect', publicToken })
  const saved = doc(links(uid))
  await setDoc(saved, { sealed, institution, accounts, linkedAt: serverTimestamp() })
  return { id: saved.id, institution }
}

/**
 * Every linked bank's settled transactions, as review rows (ids start "plaid_", so each is added only
 * once), and the banks whose link was removed at Plaid (those are forgotten here; link them again).
 */
export async function bankRows(uid: string): Promise<{ rows: BankRow[]; unlinked: string[] }> {
  const found = await getDocs(links(uid))
  const rows: BankRow[] = []
  const unlinked: string[] = []
  for (const link of found.docs) {
    const data = link.data()
    if (typeof data.sealed !== 'string') continue
    const accounts = (data.accounts ?? {}) as Record<string, string>
    try {
      const { transactions } = await askServer({ action: 'transactions', sealed: data.sealed })
      for (const row of transactions as (BankRow & { accountId?: string })[]) {
        const { accountId, ...rest } = row
        rows.push({ ...rest, id: `plaid_${row.id}`, account: (accountId && accounts[accountId]) || String(data.institution ?? '') })
      }
    } catch (caught) {
      if (!(caught instanceof BankUnlinked)) throw caught
      unlinked.push(String(data.institution ?? 'A bank'))
      await deleteDoc(link.ref).catch(() => {})
    }
  }
  return { rows, unlinked }
}

/** Unlink one bank: Plaid forgets the connection, and Hearth forgets its locked copy. */
export async function unlinkBank(uid: string, linkId: string): Promise<void> {
  const link = doc(links(uid), linkId)
  const sealed = (await getDoc(link)).data()?.sealed
  if (typeof sealed === 'string') await askServer({ action: 'unlink', sealed }).catch(() => {})
  await deleteDoc(link)
}
