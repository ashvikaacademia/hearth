// Hearth for a signed-in person: their own money and day log, plus the circle they're
// looking at (people and chores), all live from the database.

import { useEffect, useRef, useState } from 'react'
import { type Chore, type ChoreDebt, catchUpChores } from './chores.ts'
import {
  type CircleData,
  type Profile,
  actOnChore,
  createCircle,
  endCircle,
  handOverCircle,
  forgetCircle,
  forgetPastCircle,
  leaveCircle,
  moveToPastCircles,
  removeMember,
  saveCircleList,
  setMemberBirthYear,
  setMemberRole,
  setPrivacyGranted,
  removeSharedEntry,
  saveAllowance,
  stopAllowance,
  saveSharedEntry,
  setChoresPerWeek,
  setOthersCanInvite,
  setSharedBook,
  subscribeToCircle,
  savePrivacy,
  saveProfileBasics,
  startCircleIds,
  subscribeToProfile,
  switchCircle,
  syncProfileToCircles,
  updateMyMember,
} from './cloudCircle.ts'
import { emailConfirmLink, finishConfirmLink } from './cloudAccount.ts'
import { announceChores, answerMoneyAsk, withdrawRequests, askForMoney, clearInboxItems, markRecorded, sendChorePay, dismissInboxItem, markAllRead, saveClearAfter, subscribeToInbox } from './cloudInbox.ts'
import {
  cancelInvite,
  createInvite,
  dismissEmailInvite,
  sendInviteToEmail,
  subscribeToEmailInvites,
  subscribeToMyInvites,
} from './cloudInvites.ts'
import { saveBalance, saveLedgerToCloud, saveSharing, subscribeToSharing, watchPage } from './cloudLedger.ts'
import { type PaymentMode, createMoneyEntry, localDateKey, moneyTotals, netCents } from './entries.ts'
import type { Account, CircleSummary, ConfirmLink, Hearth } from './hearth.ts'
import { DEFAULT_CLEAR_AFTER, type InboxItem, answersToRecord, itemsToClear, moneyEntryForAsk, unreadCount } from './inbox.ts'
import type { Invite } from './invites.ts'
import { EMPTY_LEDGER } from './ledger.ts'
import { type Member, memberName } from './members.ts'
import { missingAllowanceEntries } from './allowance.ts'
import { NOTHING_HIDDEN, NOTHING_SHARED, type Sharing } from './privacy.ts'
import { profileChangesFor } from './profile.ts'
import { remindersFor } from './reminders.ts'
import { catchUpRules } from './recurring.ts'
import { useCloudLedger } from './useCloudLedger.ts'

export function useCloudHearth(account: Account): Hearth {
  const uid = account.user.uid
  const cloud = useCloudLedger(uid)
  const [profile, setProfile] = useState<Profile | null>(null)
  // The name I picked in Profile, else the one from sign-in.
  const myName = profile?.name ?? account.user.displayName ?? account.user.email ?? 'Me'
  const [circle, setCircle] = useState<CircleData | null>(null)
  const [failed, setFailed] = useState(false) // my own data couldn't load
  const [circleFailed, setCircleFailed] = useState<string | null>(null) // id of a circle that couldn't load
  const [saveFailed, setSaveFailed] = useState(false)
  const [today, setToday] = useState(() => new Date())
  const todayKey = localDateKey(today)
  const reportSaveFailure = () => setSaveFailed(true)

  // A tab left open overnight moves on to the new day: checked once a minute, and when it's
  // looked at again. Nothing re-draws unless the date really changed.
  useEffect(() => {
    function refreshToday() {
      const now = new Date()
      setToday((shown) => (localDateKey(shown) === localDateKey(now) ? shown : now))
    }
    const timer = window.setInterval(refreshToday, 60_000)
    document.addEventListener('visibilitychange', refreshToday)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshToday)
    }
  }, [])

  useEffect(() => subscribeToProfile(uid, setProfile, () => setFailed(true)), [uid])

  // The circle I'm looking at: the one I picked last, or my first.
  const currentId = profile ? (profile.currentCircleId ?? profile.circles[0]?.id ?? null) : null
  // If the database says I'm not in it any more (someone removed me), take it off my list quietly.
  const [notice, setNotice] = useState<string | null>(null)
  const myCircles = useRef<CircleSummary[]>([]) // read when needed, so a list change doesn't restart the listening
  useEffect(() => {
    myCircles.current = profile?.circles ?? []
  }, [profile])
  useEffect(() => {
    if (currentId === null) return
    return subscribeToCircle(currentId, setCircle, (notAllowed) => {
      if (!notAllowed) return setCircleFailed(currentId)
      const name = myCircles.current.find((c) => c.id === currentId)?.name ?? 'that circle'
      setNotice(`You’re no longer in ${name}.`)
      forgetCircle(uid, currentId, myCircles.current).catch(() => setCircleFailed(currentId))
    })
  }, [uid, currentId])
  const circleData = circle !== null && circle.circleId === currentId ? circle : null // ignore a circle I just left

  // Keep my entry in this circle matching my Profile (after joining or making a circle, say).
  // Each change is tried once, so a refused save can't repeat forever.
  const triedSync = useRef(new Set<string>())
  useEffect(() => {
    const mine = circleData?.members.find((member) => member.id === uid)
    if (!profile || !circleData || !mine) return
    const changes = profileChangesFor(mine, profile)
    const key = `${circleData.circleId} ${JSON.stringify(changes)}`
    if (changes === null || triedSync.current.has(key)) return
    triedSync.current.add(key)
    updateMyMember(circleData.circleId, uid, changes).catch(() => {}) // tried again when the Profile changes
  }, [uid, profile, circleData])

  // My Inbox, live. If it can't load, it just stays empty; everything else still works.
  const [inboxItems, setInboxItems] = useState<InboxItem[]>([])
  useEffect(() => subscribeToInbox(uid, setInboxItems, () => setInboxItems([])), [uid])
  // Invites sent to my email by someone in another circle. Only a verified email can see them
  // (the rules refuse otherwise, and then this just stays empty).
  const myEmail = account.user.email
  const [emailInvites, setEmailInvites] = useState<InboxItem[]>([])
  useEffect(() => {
    if (myEmail === null) return
    return subscribeToEmailInvites(myEmail, setEmailInvites, () => setEmailInvites([]))
  }, [myEmail])
  const allInboxItems = [...inboxItems, ...emailInvites].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

  // Old read messages clear themselves, after however many days I picked.
  const clearAfterDays = profile?.inboxClearAfterDays ?? DEFAULT_CLEAR_AFTER
  useEffect(() => {
    clearInboxItems(uid, itemsToClear(inboxItems, clearAfterDays, today)).catch(() => {}) // tried again next time
  }, [uid, inboxItems, clearAfterDays, today])

  // A removed circle vanishes from my circle picker and goes to Past circles: as soon as I see it
  // was removed, or when the Inbox note about it arrives. Each one is tried once.
  const movedToPast = useRef(new Set<string>())
  useEffect(() => {
    if (!profile) return
    const removed = inboxItems.filter((item) => item.kind === 'ended').map((item) => item.circleId)
    if (circleData?.ended) removed.push(circleData.circleId)
    const toMove = removed.filter((id) => profile.circles.some((c) => c.id === id) && !movedToPast.current.has(id))
    if (toMove.length === 0) return
    toMove.forEach((id) => movedToPast.current.add(id))
    moveToPastCircles(uid, toMove, profile).catch(() => setSaveFailed(true))
  }, [uid, profile, inboxItems, circleData])

  // Opened from the emailed "remove" or "leave" link: sign in again with it, then show that circle
  // with one last question. The link's code is wiped from the address bar either way.
  const [confirmLink, setConfirmLink] = useState<ConfirmLink>(null)
  useEffect(() => {
    const href = window.location.href
    finishConfirmLink(href)
      .then((pending) => {
        if (pending === null) return
        window.history.replaceState(null, '', window.location.pathname)
        setConfirmLink({ action: pending.action, circleId: pending.circleId, circleName: pending.circleName })
        switchCircle(uid, pending.circleId).catch(() => setSaveFailed(true))
      })
      .catch((caught: unknown) => {
        window.history.replaceState(null, '', window.location.pathname)
        const code = typeof caught === 'object' && caught !== null && 'code' in caught ? String(caught.code) : ''
        setConfirmLink({
          error:
            code === 'auth/invalid-action-code' || code === 'auth/expired-action-code'
              ? 'That link was already used or has run out. Ask for a new one.'
              : code === 'auth/user-mismatch'
                ? 'That link is for a different account than the one signed in here.'
                : caught instanceof Error && !code
                  ? caught.message
                  : 'That link didn’t work. Ask for a new one.',
        })
      })
  }, [uid])

  // Someone fulfilled my money ask: add it to my own money as money in, once.
  // (They can't write to my book; the entry's id comes from their reply, so it never doubles.)
  // Each is tried once per visit, so a refused save can't turn into a save loop.
  const triedRecording = useRef(new Set<string>())
  useEffect(() => {
    if (cloud.ledger === null) return
    const toRecord = answersToRecord(inboxItems, new Set(cloud.ledger.entries.map((entry) => entry.id))).filter(
      (item) => !triedRecording.current.has(item.id),
    )
    if (toRecord.length === 0) return
    toRecord.forEach((item) => triedRecording.current.add(item.id))
    const now = new Date()
    const added = toRecord.map((item) => moneyEntryForAsk(item, 'received', item.paymentMode ?? 'Other', now))
    saveLedgerToCloud(uid, cloud.ledger, { ...cloud.ledger, entries: [...cloud.ledger.entries, ...added] })
      .then(() => Promise.all(toRecord.map((item) => markRecorded(uid, item.id))))
      .catch(() => setSaveFailed(true))
  }, [uid, inboxItems, cloud.ledger])

  // Allowance paydays: my own side (money out if I give it, money in if I get it) goes into my
  // own book. Ids come from the payday, so nothing doubles; each is tried once per visit.
  const triedPaydays = useRef(new Set<string>())
  useEffect(() => {
    if (cloud.ledger === null || circleData === null) return
    const names = (id: string) => circleData.members.find((member) => member.id === id)?.name ?? 'Someone'
    const ids = new Set(cloud.ledger.entries.map((entry) => entry.id))
    const missing = missingAllowanceEntries(circleData.allowances, uid, ids, todayKey, names).filter(
      (entry) => !triedPaydays.current.has(entry.id),
    )
    if (missing.length === 0) return
    missing.forEach((entry) => triedPaydays.current.add(entry.id))
    saveLedgerToCloud(uid, cloud.ledger, { ...cloud.ledger, entries: [...cloud.ledger.entries, ...missing] }).catch(() =>
      setSaveFailed(true),
    )
  }, [uid, cloud.ledger, circleData, todayKey])

  // Accounts from before the privacy rules: start the protected circle list, once.
  const startedCircleIds = useRef(false)
  useEffect(() => {
    if (!profile || profile.hasCircleIds || startedCircleIds.current) return
    startedCircleIds.current = true
    startCircleIds(uid, profile.circles).catch(() => {})
  }, [uid, profile])

  // What I share of my page with my circles (nothing until I choose), live.
  const [sharing, setSharing] = useState<{ sharing: Sharing; balanceCents: number | null }>({
    sharing: NOTHING_SHARED,
    balanceCents: null,
  })
  useEffect(() => subscribeToSharing(uid, (shared, balance) => setSharing({ sharing: shared, balanceCents: balance })), [uid])

  // Keep my total balance on my account, so a grown-up can still see it if I hide my spending.
  const balanceNow = cloud.ledger === null ? null : netCents(moneyTotals(cloud.ledger.entries))
  const savedBalance = profile?.balanceCents
  useEffect(() => {
    if (balanceNow === null || savedBalance === undefined || savedBalance === balanceNow) return
    saveBalance(uid, balanceNow).catch(() => {}) // tried again on the next change
  }, [uid, balanceNow, savedBalance])
  // …and on my shared page too, if I chose to share my balance.
  useEffect(() => {
    if (balanceNow === null || !sharing.sharing.balance || sharing.balanceCents === balanceNow) return
    saveSharing(uid, sharing.sharing, balanceNow).catch(() => {})
  }, [uid, balanceNow, sharing])

  // The invites I sent for this circle, so I can see who accepted or declined.
  const [sent, setSent] = useState<{ circleId: string; invites: Invite[] } | null>(null)
  useEffect(() => {
    if (currentId === null) return
    return subscribeToMyInvites(uid, currentId, (invites) => setSent({ circleId: currentId, invites }), () =>
      setSent({ circleId: currentId, invites: [] }),
    )
  }, [uid, currentId])

  // Repeating money comes due: add what's due, then save only what changed.
  useEffect(() => {
    if (cloud.ledger === null) return
    const { rules, newEntries } = catchUpRules(cloud.ledger.rules, todayKey)
    saveLedgerToCloud(uid, cloud.ledger, { entries: [...cloud.ledger.entries, ...newEntries], rules }).catch(() =>
      setSaveFailed(true),
    )
  }, [uid, cloud.ledger, todayKey])

  // Repeating chores come due too. Today's copy has a fixed id, so devices can't double it.
  // A removed circle is history: nothing new comes due.
  useEffect(() => {
    if (circleData === null || circleData.ended !== null) return
    const { repeats, newChores } = catchUpChores(circleData.repeats, circleData.chores, todayKey, new Date())
    saveCircleList(circleData.circleId, 'chores', circleData.chores, [...circleData.chores, ...newChores])
      .then(() => saveCircleList(circleData.circleId, 'choreRepeats', circleData.repeats, repeats))
      .catch(() => setSaveFailed(true))
  }, [circleData, todayKey])

  const loading = cloud.ledger === null || profile === null || (currentId !== null && circleData === null)
  // Only the circle I'm looking at matters: switching away from one that failed clears the error.
  const status = cloud.failed || failed || (circleFailed !== null && circleFailed === currentId) ? 'failed' : loading ? 'loading' : 'ready'

  const meFallback: Member = { id: uid, name: myName, role: 'parent' } // before joining any circle
  const members = circleData?.members ?? [meFallback]
  const me = members.find((member) => member.id === uid) ?? meFallback
  const myLedger = cloud.ledger ?? EMPTY_LEDGER
  // Chores coming due and repeating money due tomorrow, shown at the top of the Inbox.
  const reminders = remindersFor(uid, circleData?.chores ?? [], myLedger.rules, todayKey, today)
  const chores = circleData?.chores ?? []
  const choreRepeats = circleData?.repeats ?? []
  const circleId = circleData?.circleId ?? null

  // Paying for chores: I record the money going out of my own book, and the chores are marked done.
  // Their side gets a note in their Inbox, and their own Hearth adds the money in.
  function payChoreDebt(debt: ChoreDebt, paymentMode: PaymentMode) {
    if (circleId === null || cloud.ledger === null || debt.payerId !== uid) return
    const titles = debt.chores.map((chore) => chore.title).join(', ')
    // The payment's id comes from the chores it pays for, so paying twice (two tabs, or autopay
    // racing a tap on Mark paid) can't record it twice, here or in their Inbox.
    const paymentId = `chorepay_${debt.chores.map((chore) => chore.id).sort().join('-')}`.slice(0, 700)
    if (cloud.ledger.entries.some((entry) => entry.id === paymentId)) return
    const payment = {
      ...createMoneyEntry(
        {
          amountCents: debt.totalCents,
          direction: 'out',
          paymentMode,
          note: `Chore pay to ${memberName(members, debt.earnerId)}: ${titles}`,
        },
        new Date(),
      ),
      id: paymentId,
    }
    saveLedgerToCloud(uid, cloud.ledger, { ...cloud.ledger, entries: [...cloud.ledger.entries, payment] }).catch(
      reportSaveFailure,
    )
    const paidIds = new Set(debt.chores.map((chore) => chore.id))
    const paid = chores.map((chore) => (paidIds.has(chore.id) ? { ...chore, status: 'done' as const } : chore))
    saveCircleList(circleId, 'chores', chores, paid).catch(reportSaveFailure)
    // Their side: a note in their Inbox, which adds the money in to their own book.
    const circleName = profile?.circles.find((c) => c.id === circleId)?.name ?? 'your circle'
    sendChorePay(
      debt.earnerId,
      { uid, name: me.name },
      { id: circleId, name: circleName },
      debt.totalCents,
      titles,
      paymentMode,
      paymentId,
    ).catch(() => {}) // already sent from another tab: fine
  }

  // Autopay: chores I added with "record the pay automatically" are paid as soon as they're owed
  // (approved, or done when they need no check). Tried once per chore per visit.
  const triedAutopay = useRef(new Set<string>())
  useEffect(() => {
    if (cloud.ledger === null) return // wait for my book, so the payment can be recorded
    for (const chore of chores) {
      if (chore.status !== 'owed' || chore.createdBy !== uid || !chore.autoPay || chore.claimedBy === null) continue
      if (triedAutopay.current.has(chore.id)) continue
      triedAutopay.current.add(chore.id)
      payChoreDebt({ payerId: uid, earnerId: chore.claimedBy, totalCents: chore.incentiveCents, chores: [chore] }, chore.autoPay)
    }
  })

  // Saves the circle's chore list; chores I just added are announced to the others.
  function changeChores(next: Chore[]) {
    if (circleId === null) return
    saveCircleList(circleId, 'chores', chores, next).catch(reportSaveFailure)
    // Chores I just added (not repeating copies) go to the others' Inboxes: open ones to claim,
    // a request to the person asked. Best effort: the chore is saved either way.
    const added = next.filter((chore) => chore.createdBy === uid && !chore.repeatId && !chores.some((old) => old.id === chore.id))
    const circleName = profile?.circles.find((c) => c.id === circleId)?.name ?? 'your circle'
    const others = members.filter((member) => member.id !== uid).map((member) => member.id)
    announceChores(added, others, { uid, name: me.name }, { id: circleId, name: circleName }).catch(() => {})
    // My requests that are no longer waiting on them (taken back, or I'm doing it): out of their Inbox.
    const withdrawn = chores.filter(
      (old) => old.status === 'requested' && old.createdBy === uid && next.find((c) => c.id === old.id)?.status !== 'requested',
    )
    if (withdrawn.length > 0) void withdrawRequests(withdrawn)
  }

  return {
    status,
    today,
    todayKey,
    me,
    members,
    myLedger,
    chores,
    choreRepeats,
    saveFailed,
    notice,
    profile: {
      name: myName,
      birthYear: profile?.birthYear ?? null,
      avatar: profile?.avatar ?? null,
      email: account.user.email,
      privacy: profile?.privacy ?? NOTHING_HIDDEN,
      savePrivacy: (privacy) => savePrivacy(uid, privacy),
      sharing: sharing.sharing,
      saveSharing: (next) => saveSharing(uid, next, balanceNow),
      save: async (changes) => {
        await saveProfileBasics(uid, changes)
        // Then copy it into every circle; the Profile is saved even if a circle can't be reached.
        const merged = {
          name: changes.name ?? profile?.name ?? null,
          birthYear: 'birthYear' in changes ? changes.birthYear : profile?.birthYear,
          avatar: changes.avatar ?? profile?.avatar ?? null,
        }
        await syncProfileToCircles(uid, merged, profile?.circles ?? [])
      },
    },
    inbox: {
      items: allInboxItems,
      reminders,
      unread: unreadCount(allInboxItems) + reminders.length,
      markAllRead: () => {
        markAllRead(uid, inboxItems).catch(reportSaveFailure)
      },
      dismiss: (itemId) => {
        const isEmailInvite = emailInvites.some((item) => item.id === itemId)
        ;(isEmailInvite ? dismissEmailInvite(itemId) : dismissInboxItem(uid, itemId)).catch(reportSaveFailure)
      },
      clearAfterDays,
      setClearAfterDays: (days) => {
        saveClearAfter(uid, days).catch(reportSaveFailure)
      },
      askForMoney: (toId, amountCents, note) => {
        const name = profile?.circles.find((c) => c.id === currentId)?.name ?? 'your circle'
        if (currentId === null) return Promise.reject(new Error('No circle'))
        return askForMoney(toId, { uid, name: me.name }, { id: currentId, name }, amountCents, note)
      },
      actOnChore: async (item, action) => {
        if (!item.choreId) return 'gone'
        const result = await actOnChore(item.circleId, item.choreId, uid, action)
        if (result === 'done') dismissInboxItem(uid, item.id).catch(() => {}) // handled: the note can go
        return result
      },
      answerMoneyAsk: async (item, answer, paymentMode = 'Other') => {
        // Fulfilled: the money out goes in my own book first, then my answer goes to them.
        const ledger = cloud.ledger
        if (answer === 'fulfilled' && ledger !== null && !ledger.entries.some((entry) => entry.id === `ask_${item.id}`)) {
          const sent = moneyEntryForAsk(item, 'sent', paymentMode, new Date())
          await saveLedgerToCloud(uid, ledger, { ...ledger, entries: [...ledger.entries, sent] })
        }
        await answerMoneyAsk(uid, item, answer, paymentMode)
      },
    },
    updateMyLedger: (change) => {
      if (cloud.ledger === null) return
      saveLedgerToCloud(uid, cloud.ledger, change(cloud.ledger)).catch(reportSaveFailure)
    },
    changeChores,
    // New chores, one-off and repeating, in one save (one line can add several). A repeat that has
    // started puts today's copy in Open straight away; repeats are saved first, as the rules check them.
    addChores: (oneOffs, newRepeats) => {
      if (circleId === null) return
      const { repeats, newChores } = catchUpChores(newRepeats, chores, todayKey, new Date())
      const repeatsSaved =
        newRepeats.length > 0 ? saveCircleList(circleId, 'choreRepeats', choreRepeats, [...choreRepeats, ...repeats]) : Promise.resolve()
      repeatsSaved.then(() => changeChores([...chores, ...oneOffs, ...newChores])).catch(reportSaveFailure)
    },
    stopChoreRepeat: (repeatId) => {
      if (circleId === null) return
      const remaining = choreRepeats.filter((repeat) => repeat.id !== repeatId)
      saveCircleList(circleId, 'choreRepeats', choreRepeats, remaining).catch(reportSaveFailure)
    },
    payChoreDebt,
    // Other people's pages need their permission first (step 4c), so only my own is available.
    ledgerOf: (memberId) => (memberId === uid ? myLedger : null),
    watchPage,
    circle: {
      kind: 'cloud',
      circles: profile?.circles ?? [],
      currentId,
      createCircle: (name, role, roleName) => createCircle(uid, myName, role, name, roleName),
      switchCircle: (id) => {
        switchCircle(uid, id).catch(reportSaveFailure)
      },
      createInvite: (suggestedRole, suggestedBirthYear, suggestedRoleName) => {
        const circleName = profile?.circles.find((c) => c.id === currentId)?.name ?? 'my circle'
        if (currentId === null) return Promise.reject(new Error('No circle to invite to'))
        return createInvite({
          circleId: currentId,
          circleName,
          suggestedRole,
          suggestedBirthYear,
          suggestedRoleName: suggestedRole === 'other' ? suggestedRoleName : null,
          createdBy: uid,
          invitedByName: myName,
        })
      },
      sendInviteToEmail: (invite, email) => sendInviteToEmail(invite, email, uid, me.name),
      sentInvites: sent !== null && sent.circleId === currentId ? sent.invites : [],
      cancelInvite,
      createdByMe: circleData?.createdBy === uid,
      creatorId: circleData?.createdBy ?? '',
      removeMember: (memberId) =>
        currentId === null
          ? Promise.reject(new Error('No circle'))
          : removeMember(currentId, profile?.circles.find((c) => c.id === currentId)?.name ?? 'a circle', memberId, {
              uid,
              name: me.name, // my name in this circle: the rules check it matches
            }),
      leaveCircle: () =>
        currentId === null
          ? Promise.reject(new Error('No circle'))
          : leaveCircle(uid, currentId, profile?.circles ?? [], circleData?.createdBy === uid),
      creatorName: members.find((member) => member.id === circleData?.createdBy)?.name ?? 'the person who made it',
      othersCanInvite: circleData?.othersCanInvite ?? true,
      setMemberBirthYear: (memberId, birthYear) => {
        if (currentId !== null) setMemberBirthYear(currentId, memberId, birthYear).catch(reportSaveFailure)
      },
      ended: circleData?.ended ?? null,
      endCircle: () =>
        currentId === null
          ? Promise.reject(new Error('No circle'))
          : endCircle(
              currentId,
              profile?.circles.find((c) => c.id === currentId)?.name ?? 'a circle',
              members.filter((member) => member.id !== uid).map((member) => member.id),
              { uid, name: me.name },
            ),
      pastCircles: profile?.pastCircles ?? [],
      sharedBook: circleData?.sharedBook ?? false,
      choresPerWeek: circleData?.choresPerWeek ?? null,
      setChoresPerWeek: (perWeek) =>
        currentId === null ? Promise.reject(new Error('No circle')) : setChoresPerWeek(currentId, perWeek),
      setSharedBook: (on) => {
        if (currentId !== null) setSharedBook(currentId, on).catch(reportSaveFailure)
      },
      shared: circleData?.shared ?? [],
      addShared: async (entry, alsoMine) => {
        if (currentId === null) throw new Error('No circle')
        await saveSharedEntry(currentId, entry)
        // Paid it myself? It can also go in my own money, so my balance stays right.
        if (alsoMine && cloud.ledger !== null && entry.paidBy === uid) {
          const circleName = profile?.circles.find((c) => c.id === currentId)?.name ?? 'circle'
          const toName = entry.to ? memberName(members, entry.to) : ''
          const mine = createMoneyEntry(
            {
              amountCents: entry.amountCents,
              direction: 'out',
              paymentMode: 'Other',
              note: entry.kind === 'payback' ? `Paid back ${toName} (${circleName})` : `${entry.note || 'Shared'} (${circleName})`,
            },
            new Date(),
          )
          await saveLedgerToCloud(uid, cloud.ledger, { ...cloud.ledger, entries: [...cloud.ledger.entries, mine] })
        }
      },
      removeShared: (entryId) =>
        currentId === null ? Promise.reject(new Error('No circle')) : removeSharedEntry(currentId, entryId),
      allowances: circleData?.allowances ?? [],
      startAllowance: (allowance) =>
        currentId === null ? Promise.reject(new Error('No circle')) : saveAllowance(currentId, allowance),
      stopAllowance: (allowanceId) =>
        currentId === null ? Promise.reject(new Error('No circle')) : stopAllowance(currentId, allowanceId),
      handOver: (toId) =>
        currentId === null
          ? Promise.reject(new Error('No circle'))
          : handOverCircle(currentId, profile?.circles.find((c) => c.id === currentId)?.name ?? 'a circle', toId, {
              uid,
              name: me.name,
            }),
      forgetPastCircle: () =>
        currentId === null || profile === null ? Promise.resolve() : forgetPastCircle(uid, currentId, profile),
      emailConfirmLink: (action) => {
        const name = profile?.circles.find((c) => c.id === currentId)?.name ?? 'this circle'
        return currentId === null ? Promise.reject(new Error('No circle')) : emailConfirmLink(action, currentId, name)
      },
      confirmLink,
      clearConfirmLink: () => setConfirmLink(null),
      setPrivacyGranted: (memberId, granted) =>
        currentId === null ? Promise.reject(new Error('No circle')) : setPrivacyGranted(currentId, memberId, granted),
      setMemberRole: (memberId, role, roleName) =>
        currentId === null ? Promise.reject(new Error('No circle')) : setMemberRole(currentId, memberId, role, roleName),
      setOthersCanInvite: (on) => {
        if (currentId !== null) setOthersCanInvite(currentId, on).catch(reportSaveFailure)
      },
    },
  }
}
