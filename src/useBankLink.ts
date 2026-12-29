// The linked banks for the Money page: which are linked, and Link another / Get new transactions / Unlink.

import { useCallback, useEffect, useState } from 'react'
import type { BankRow } from './bankImport.ts'
import { type LinkedBank, bankRows, linkBank, linkedBanks, unlinkBank } from './bankLink.ts'

export interface BankLink {
  status: 'loading' | 'ready' | 'linking'
  banks: LinkedBank[]
  error: string
  link: () => void
  unlink: (linkId: string) => void
  /** Every linked bank's transactions, or null if it failed (the error says why). */
  fetchRows: () => Promise<BankRow[] | null>
}

export function useBankLink(uid: string | undefined): BankLink {
  const [status, setStatus] = useState<BankLink['status']>(uid ? 'loading' : 'ready')
  const [banks, setBanks] = useState<LinkedBank[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (uid === undefined) return // the demo: no banks
    let cancelled = false
    linkedBanks(uid).then(
      (found) => {
        if (cancelled) return
        setBanks(found)
        setStatus('ready')
      },
      () => !cancelled && setStatus('ready'),
    )
    return () => {
      cancelled = true
    }
  }, [uid])

  const link = useCallback(() => {
    if (uid === undefined) return
    setError('')
    setStatus('linking')
    linkBank(uid).then(
      (added) => {
        setBanks((current) => [...current, added])
        setStatus('ready')
      },
      (caught: unknown) => {
        setStatus('ready')
        if (caught instanceof Error && caught.message === 'cancelled') return
        setError('Couldn’t link the bank. Check your connection and try again.')
      },
    )
  }, [uid])

  const unlink = useCallback(
    (linkId: string) => {
      if (uid === undefined) return
      setBanks((current) => current.filter((bank) => bank.id !== linkId))
      unlinkBank(uid, linkId).catch(() => setError('Couldn’t fully unlink. Try again.'))
    },
    [uid],
  )

  const fetchRows = useCallback(async () => {
    if (uid === undefined) return null
    setError('')
    try {
      const { rows, unlinked } = await bankRows(uid)
      if (unlinked.length > 0) {
        setBanks(await linkedBanks(uid))
        setError(`${unlinked.join(', ')} needs linking again (the link was removed or needs signing in).`)
      }
      return rows
    } catch {
      setError('Couldn’t reach your bank just now. Try again in a minute.')
      return null
    }
  }, [uid])

  return { status, banks, error, link, unlink, fetchRows }
}
