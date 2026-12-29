// Keeps the signed-in person's ledger live from the database. Changes made on
// another device show up here on their own.

import { useEffect, useState } from 'react'
import { copyLocalLedgerOnce, subscribeToLedger } from './cloudLedger.ts'
import type { Ledger } from './ledger.ts'

export interface CloudLedger {
  ledger: Ledger | null // null while loading
  failed: boolean
}

export function useCloudLedger(uid: string | undefined): CloudLedger {
  const [ledger, setLedger] = useState<Ledger | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (uid === undefined) return
    let cancelled = false
    let stop = () => {}
    // First copy this browser's older data into the account (only ever once), then start listening.
    copyLocalLedgerOnce(uid)
      .catch(() => setFailed(true))
      .finally(() => {
        if (!cancelled) stop = subscribeToLedger(uid, setLedger, () => setFailed(true))
      })
    return () => {
      cancelled = true
      stop()
    }
  }, [uid])

  return { ledger, failed }
}
