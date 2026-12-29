// Hearth kept only in this browser: the demo circle with made-up people and a
// "Signed in as" switch. Used when nobody is signed in, which is how the tests run.

import { useEffect, useState } from 'react'
import { type Chore, type ChoreDebt, type RepeatingChore, catchUpChores } from './chores.ts'
import { type PaymentMode, createMoneyEntry, localDateKey } from './entries.ts'
import type { Hearth } from './hearth.ts'
import { EMPTY_LEDGER, type Ledger } from './ledger.ts'
import { type Member, OWNER_ID, memberName } from './members.ts'
import { catchUpRules } from './recurring.ts'
import {
  loadChoreRepeats,
  loadChores,
  loadEntries,
  loadMembers,
  loadRules,
  loadSignedInAs,
  saveChoreRepeats,
  saveChores,
  saveEntries,
  saveMembers,
  saveRules,
  saveSignedInAs,
} from './storage.ts'

// Everything the demo knows, kept in one state value so related changes happen together.
interface LocalData {
  members: Member[]
  chores: Chore[]
  choreRepeats: RepeatingChore[]
  ledgers: Record<string, Ledger> // member id → their ledger
}

// Reads one person's saved ledger and adds repeating entries that came due while Hearth was closed.
function loadLedger(memberId: string, todayKey: string): Ledger {
  const { rules, newEntries } = catchUpRules(loadRules(memberId), todayKey)
  return { entries: [...loadEntries(memberId), ...newEntries], rules }
}

function saveData(data: LocalData): boolean {
  const results = [saveMembers(data.members), saveChores(data.chores), saveChoreRepeats(data.choreRepeats)]
  for (const [memberId, ledger] of Object.entries(data.ledgers)) {
    results.push(saveEntries(memberId, ledger.entries), saveRules(memberId, ledger.rules))
  }
  return results.every(Boolean)
}

function loadWithCatchUp(today: Date): LocalData {
  const members = loadMembers()
  const todayKey = localDateKey(today)
  const ledgers = Object.fromEntries(members.map((member) => [member.id, loadLedger(member.id, todayKey)]))
  const chores = loadChores()
  const { repeats, newChores } = catchUpChores(loadChoreRepeats(), chores, todayKey, today)
  const data = { members, chores: [...chores, ...newChores], choreRepeats: repeats, ledgers }
  saveData(data)
  return data
}

export function useLocalHearth(): Hearth {
  const [today, setToday] = useState(() => new Date())
  const [data, setData] = useState(() => loadWithCatchUp(today))
  const [signedInAs, setSignedInAs] = useState(loadSignedInAs)
  const [saveFailed, setSaveFailed] = useState(false)

  // When the tab is looked at again (maybe on a new day), move to today and add anything now due.
  // Storage always matches the screen, so reloading from it is safe.
  useEffect(() => {
    function refreshToday() {
      if (document.visibilityState !== 'visible') return
      const now = new Date()
      setToday(now)
      setData(loadWithCatchUp(now))
    }
    document.addEventListener('visibilitychange', refreshToday)
    return () => document.removeEventListener('visibilitychange', refreshToday) // clean up
  }, [])

  const todayKey = localDateKey(today)
  // If the signed-in person no longer exists, fall back to the owner.
  const me = data.members.find((member) => member.id === signedInAs) ?? data.members[0]
  const ledgerOf = (memberId: string) => data.ledgers[memberId] ?? EMPTY_LEDGER

  // Every change goes through here, so the screen and the saved copy never drift apart.
  function updateData(nextData: LocalData) {
    // Autopay: a chore set to record its pay automatically is paid the moment it's owed.
    let paidUp = nextData
    for (const chore of nextData.chores) {
      if (chore.status !== 'owed' || !chore.autoPay || chore.claimedBy === null) continue
      paidUp = withChorePayment(
        paidUp,
        { payerId: chore.createdBy, earnerId: chore.claimedBy, totalCents: chore.incentiveCents, chores: [chore] },
        chore.autoPay,
      )
    }
    setData(paidUp)
    setSaveFailed(!saveData(paidUp))
  }

  function payChoreDebt(debt: ChoreDebt, paymentMode: PaymentMode) {
    updateData(withChorePayment(data, debt, paymentMode))
  }

  return {
    status: 'ready',
    today,
    todayKey,
    me,
    members: data.members,
    myLedger: ledgerOf(me.id),
    chores: data.chores,
    choreRepeats: data.choreRepeats,
    saveFailed,
    notice: null,
    inbox: null, // the demo has no Inbox
    profile: null, // nor a Profile: the demo switches people with "Signed in as"
    updateMyLedger: (change) =>
      updateData({ ...data, ledgers: { ...data.ledgers, [me.id]: change(ledgerOf(me.id)) } }),
    changeChores: (chores) => updateData({ ...data, chores }),
    // New chores, one-off and repeating, in one save (one line can add several). A repeat that has
    // started puts today's copy in Open straight away.
    addChores: (oneOffs, newRepeats) => {
      const { repeats, newChores } = catchUpChores(newRepeats, data.chores, todayKey, new Date())
      updateData({
        ...data,
        chores: [...data.chores, ...oneOffs, ...newChores],
        choreRepeats: [...data.choreRepeats, ...repeats],
      })
    },
    stopChoreRepeat: (repeatId) =>
      updateData({ ...data, choreRepeats: data.choreRepeats.filter((repeat) => repeat.id !== repeatId) }),
    payChoreDebt,
    ledgerOf,
    circle: {
      kind: 'local',
      addMember: (member) =>
        updateData({ ...data, members: [...data.members, member], ledgers: { ...data.ledgers, [member.id]: EMPTY_LEDGER } }),
      renameOwner: (name) =>
        updateData({
          ...data,
          members: data.members.map((member) => (member.id === OWNER_ID ? { ...member, name } : member)),
        }),
      signInAs: (memberId) => {
        setSignedInAs(memberId)
        saveSignedInAs(memberId)
      },
    },
  }
}

// Recording a chore payment adds money out for the payer and money in for the earner,
// and marks those chores as done.
function withChorePayment(data: LocalData, debt: ChoreDebt, paymentMode: PaymentMode, now = new Date()): LocalData {
  const titles = debt.chores.map((chore) => chore.title).join(', ')
  const entryFor = (direction: 'in' | 'out', note: string) =>
    createMoneyEntry({ amountCents: debt.totalCents, direction, paymentMode, note }, now)
  const payerEntry = entryFor('out', `Chore pay to ${memberName(data.members, debt.earnerId)}: ${titles}`)
  const earnerEntry = entryFor('in', `Chore pay from ${memberName(data.members, debt.payerId)}: ${titles}`)
  const paidIds = new Set(debt.chores.map((chore) => chore.id))
  const payer = data.ledgers[debt.payerId] ?? EMPTY_LEDGER
  const earner = data.ledgers[debt.earnerId] ?? EMPTY_LEDGER
  return {
    ...data,
    chores: data.chores.map((chore) => (paidIds.has(chore.id) ? { ...chore, status: 'done' } : chore)),
    ledgers: {
      ...data.ledgers,
      [debt.payerId]: { ...payer, entries: [...payer.entries, payerEntry] },
      [debt.earnerId]: { ...earner, entries: [...earner.entries, earnerEntry] },
    },
  }
}
