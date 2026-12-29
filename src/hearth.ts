// What every Hearth screen needs, whether the data lives in the database (signed in)
// or only in this browser (the demo the tests use). Both ways give the screens this same shape.

import type { Avatar } from './avatars.ts'
import type { Allowance } from './allowance.ts'
import type { MemberPageData } from './cloudLedger.ts'
import type { Privacy, Sharing } from './privacy.ts'
import type { Reminder } from './reminders.ts'
import type { SharedEntry } from './sharedBook.ts'
import type { ConfirmAction } from './cloudAccount.ts'
import type { Chore, ChoreDebt, RepeatingChore } from './chores.ts'
import type { PaymentMode } from './entries.ts'
import type { ClearAfterDays, InboxItem, MoneyAnswer } from './inbox.ts'
import type { Invite } from './invites.ts'
import type { Ledger } from './ledger.ts'
import type { Member, MemberRole } from './members.ts'

/** After opening an emailed "confirm it's you" link: what to offer, or why it didn't work. */
export type ConfirmLink = { action: ConfirmAction; circleId: string; circleName: string } | { error: string } | null

export interface CircleSummary {
  id: string
  name: string
}

// What the Circle page can do. In-browser: add made-up people. Signed in: real circles.
export type CircleControls =
  | {
      kind: 'local'
      addMember: (member: Member) => void
      renameOwner: (name: string) => void
      signInAs: (memberId: string) => void // the demo "Signed in as" switch
    }
  | {
      kind: 'cloud'
      circles: CircleSummary[] // every circle I'm in
      currentId: string | null // the one being shown; null = I'm in none yet
      createCircle: (name: string, myRole: MemberRole, myRoleName: string | null) => Promise<void>
      switchCircle: (circleId: string) => void
      createInvite: (suggestedRole: MemberRole, suggestedBirthYear: number | null, suggestedRoleName: string | null) => Promise<Invite> // for the circle shown
      sendInviteToEmail: (invite: Invite, email: string) => Promise<void> // to their Hearth Inbox, if they have Hearth
      sentInvites: Invite[] // invites I sent for this circle, newest first, live
      cancelInvite: (code: string) => Promise<void>
      createdByMe: boolean // I made this circle, so I decide whether others may invite
      creatorId: string
      removeMember: (memberId: string) => Promise<void>
      leaveCircle: () => Promise<void>
      creatorName: string
      othersCanInvite: boolean
      setOthersCanInvite: (on: boolean) => void
      setMemberBirthYear: (memberId: string, birthYear: number | null) => void // my own, or a Kid's (see canSetAgeOf)
      setMemberRole: (memberId: string, role: MemberRole, roleName: string | null) => Promise<void> // whoever made it
      setPrivacyGranted: (memberId: string, granted: boolean) => Promise<void> // a grown-up, for a kid under 13
      ended: { at: Date; byName: string } | null // removed by whoever made it: read-only history
      endCircle: () => Promise<void> // whoever made it only
      handOver: (toId: string) => Promise<void> // whoever made it hands it to another grown-up
      sharedBook: boolean // the circle's shared money book is on
      choresPerWeek: number | null // fair share target per kid (null = none)
      setChoresPerWeek: (perWeek: number | null) => Promise<void> // whoever made it only
      setSharedBook: (on: boolean) => void // whoever made it only
      shared: SharedEntry[]
      /** Adds an expense or payback; alsoMine also records it as money out in my own book. */
      addShared: (entry: SharedEntry, alsoMine: boolean) => Promise<void>
      removeShared: (entryId: string) => Promise<void> // ones I added
      allowances: Allowance[]
      startAllowance: (allowance: Allowance) => Promise<void> // grown-ups, as the giver
      stopAllowance: (allowanceId: string) => Promise<void> // ones I give
      pastCircles: CircleSummary[] // removed circles, to look back at their chores
      forgetPastCircle: () => Promise<void> // stop listing the past circle being shown
      emailConfirmLink: (action: ConfirmAction) => Promise<string> // a sign-in link to remove or leave this circle
      confirmLink: ConfirmLink // opened from that link: what to offer doing, or why the link didn't work
      clearConfirmLink: () => void
    }

export interface Hearth {
  status: 'loading' | 'failed' | 'ready'
  today: Date
  todayKey: string
  me: Member
  members: Member[] // people in the current circle (just me if there is none)
  myLedger: Ledger
  chores: Chore[]
  choreRepeats: RepeatingChore[]
  saveFailed: boolean
  notice: string | null // e.g. "You're no longer in friends."
  /** My Inbox (signed in only; null in the in-browser demo). */
  inbox: {
    items: InboxItem[]
    reminders?: Reminder[] // worked out from chores and repeating money, shown first; nothing to clear
    unread: number // unread messages plus reminders, for the count on the bell
    markAllRead: () => void
    dismiss: (itemId: string) => void
    clearAfterDays: ClearAfterDays
    setClearAfterDays: (days: ClearAfterDays) => void
    askForMoney: (toId: string, amountCents: number, note: string) => Promise<void> // someone in this circle
    /** Fulfilled also adds the money out to my own book; their Inbox reply adds the money in to theirs. */
    answerMoneyAsk: (item: InboxItem, answer: MoneyAnswer, paymentMode?: PaymentMode) => Promise<void>
    /** Claim a chore, or accept or decline a request, straight from its Inbox note. */
    actOnChore?: (item: InboxItem, action: 'claim' | 'accept' | 'decline') => Promise<'done' | 'taken' | 'gone'>
  } | null
  /** My Profile: name, age and twin avatar, set once and copied into every circle (signed in only). */
  profile: {
    name: string
    birthYear: number | null
    avatar: Avatar | null
    email: string | null
    save: (changes: { name?: string; birthYear?: number | null; avatar?: Avatar }) => Promise<void>
    privacy: Privacy
    savePrivacy: (privacy: Privacy) => Promise<void>
    sharing: Sharing // what I share of my own page with my circles
    saveSharing: (sharing: Sharing) => Promise<void>
  } | null
  updateMyLedger: (change: (ledger: Ledger) => Ledger) => void
  changeChores: (chores: Chore[]) => void
  addChores: (oneOffs: Chore[], repeats: RepeatingChore[]) => void // several at once, in one save
  stopChoreRepeat: (repeatId: string) => void
  payChoreDebt: (debt: ChoreDebt, paymentMode: PaymentMode) => void
  /** Someone else's ledger, for a view-only page; null when it can't be shown. (The in-browser demo.) */
  ledgerOf: (memberId: string) => Ledger | null
  /** Signed in: watches a kid's page as their privacy allows. Stable, so it can sit in an effect. */
  watchPage?: (
    memberId: string,
    kid: boolean,
    age: number | null,
    granted: boolean,
    onChange: (page: MemberPageData) => void,
  ) => () => void
  circle: CircleControls
}

/** Who is signed in with Firebase, and how to sign out. */
export interface Account {
  user: { uid: string; email: string | null; displayName: string | null; emailVerified?: boolean }
  signOut: () => void
}
