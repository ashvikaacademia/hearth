// The Inbox: short messages for one person, newest first, e.g. "Mom removed you from friends."
// Slice 1 has circle news; invites, chores, money and reminders come later.

import { type MoneyEntry, PAYMENT_MODES, type PaymentMode, createMoneyEntry, formatCents } from './entries.ts'

// moneyAsk: a casual "could you send me $20 for groceries?"; moneyAnswer: the reply to one.
// invite: someone invited my email to their circle (kept apart, in emailInvites; see cloudInvites.ts).
// handedOver: whoever made my circle handed it to me.
// chorePaid: someone paid me for chores (it goes into my money as money in).
// choreAdded: someone added a chore I could claim; choreRequest: someone asked me to do something.
export const INBOX_KINDS = [
  'removed',
  'joined',
  'ended',
  'moneyAsk',
  'moneyAnswer',
  'invite',
  'handedOver',
  'chorePaid',
  'choreAdded',
  'choreRequest',
] as const
export type MoneyAnswer = 'fulfilled' | 'denied'
export type InboxKind = (typeof INBOX_KINDS)[number]

export interface InboxItem {
  id: string
  kind: InboxKind
  circleId: string
  circleName: string
  fromName: string // who it's about or from: who removed you or the circle, or who joined
  createdAt: Date
  read: boolean
  readAt: Date | null // when I first opened the Inbox with it there
  fromUid?: string // who sent it (to answer a money ask)
  amountCents?: number // money asks and answers only
  note?: string
  answer?: MoneyAnswer | null // on a money ask I received: how I answered it
  paymentMode?: PaymentMode // on a fulfilled answer: how it was sent
  recorded?: boolean // on a fulfilled answer: already added to my money as money in
  code?: string // on an invite: the invite code, opened as #join=CODE
  choreId?: string // on choreAdded and choreRequest: the chore, to claim, accept or decline from the Inbox
}

export const isPaymentMode = (value: unknown): value is PaymentMode => PAYMENT_MODES.includes(value as PaymentMode)

/**
 * A fulfilled money ask, as an entry in one person's own money book: money out for the one
 * who sent it, money in for the one who asked. The id comes from the Inbox message, so the
 * same ask can never be added twice (two devices, or a reload halfway).
 */
export function moneyEntryForAsk(item: InboxItem, side: 'sent' | 'received', paymentMode: PaymentMode, now: Date): MoneyEntry {
  const about = item.note ? `: ${item.note}` : ''
  return {
    ...createMoneyEntry(
      {
        amountCents: item.amountCents ?? 0,
        direction: side === 'sent' ? 'out' : 'in',
        paymentMode,
        note:
          item.kind === 'chorePaid'
            ? `Chore pay from ${item.fromName}${about}`
            : side === 'sent'
              ? `Sent to ${item.fromName}${about}`
              : `From ${item.fromName}${about}`,
      },
      now,
    ),
    id: `ask_${item.id}`,
  }
}

/** Money that came to me through the Inbox (a fulfilled ask, or chore pay) and isn't in my money yet. */
export function answersToRecord(items: InboxItem[], entryIds: Set<string>): InboxItem[] {
  return items.filter(
    (item) =>
      ((item.kind === 'moneyAnswer' && item.answer === 'fulfilled') || item.kind === 'chorePaid') &&
      !item.recorded &&
      !entryIds.has(`ask_${item.id}`),
  )
}

// "Clear read messages after": each person picks; null = never. Unread messages are never cleared.
export const CLEAR_AFTER_CHOICES = [1, 3, 7, 10, 30, null] as const
export type ClearAfterDays = (typeof CLEAR_AFTER_CHOICES)[number]
export const DEFAULT_CLEAR_AFTER: ClearAfterDays = 7

export function clearAfterLabel(days: ClearAfterDays): string {
  if (days === null) return 'Never'
  return days === 1 ? '1 day' : `${days} days`
}

/** Read messages older than the chosen number of days (counted from when they were read). */
export function itemsToClear(items: InboxItem[], days: ClearAfterDays, now: Date): InboxItem[] {
  if (days === null) return []
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000
  return items.filter((item) => item.read && (item.readAt ?? item.createdAt).getTime() < cutoff)
}

/** What the Inbox says for an item. */
export function inboxText(
  item: Pick<InboxItem, 'kind' | 'circleName' | 'fromName' | 'amountCents' | 'note' | 'answer' | 'paymentMode'>,
): string {
  const amount = formatCents(item.amountCents ?? 0)
  if (item.kind === 'moneyAsk') return `${item.fromName} asked you for ${amount}${item.note ? ` for ${item.note}` : ''}.`
  if (item.kind === 'moneyAnswer') {
    return item.answer === 'fulfilled'
      ? `${item.fromName} sent the ${amount} you asked for${item.paymentMode && item.paymentMode !== 'Other' ? ` by ${item.paymentMode}` : ''}.`
      : `${item.fromName} can’t send the ${amount} right now.`
  }
  if (item.kind === 'invite') return `${item.fromName} invited you to join ${item.circleName}.`
  if (item.kind === 'choreAdded') {
    const pay = item.amountCents ? ` (${amount})` : ''
    return `${item.fromName} added ${item.note || 'a chore'}${pay} in ${item.circleName}.`
  }
  if (item.kind === 'choreRequest') return `${item.fromName} asked you: ${item.note || 'a favour'}.`
  if (item.kind === 'chorePaid') {
    const how = item.paymentMode && item.paymentMode !== 'Other' ? ` by ${item.paymentMode}` : ''
    return `${item.fromName} paid you ${amount}${how} for ${item.note || 'chores'}.`
  }
  if (item.kind === 'handedOver') return `${item.fromName} handed ${item.circleName} over to you. You now decide who can invite, and can remove it.`
  if (item.kind === 'removed') return `${item.fromName} removed you from ${item.circleName}.`
  if (item.kind === 'ended') return `${item.fromName} removed the circle ${item.circleName}. Its chores are kept as history.`
  return `${item.fromName} joined ${item.circleName}.`
}

/** A computer pop-up, like a messaging app's: who and what as the title, the detail underneath. */
export function popupText(
  item: Pick<InboxItem, 'kind' | 'circleName' | 'fromName' | 'amountCents' | 'note' | 'answer' | 'paymentMode'>,
): { title: string; body: string } {
  const amount = formatCents(item.amountCents ?? 0)
  const by = item.paymentMode && item.paymentMode !== 'Other' ? ` by ${item.paymentMode}` : ''
  const who = item.fromName
  switch (item.kind) {
    case 'choreRequest':
      return { title: `${who} asked you`, body: item.note || 'A favour' }
    case 'choreAdded':
      return { title: `New chore in ${item.circleName}`, body: `${item.note || 'A chore'}${item.amountCents ? ` · ${amount}` : ''} · added by ${who}` }
    case 'chorePaid':
      return { title: `${who} paid you ${amount}`, body: `For ${item.note || 'chores'}${by}` }
    case 'moneyAsk':
      return { title: `${who} asked for ${amount}`, body: item.note ? `For ${item.note}` : 'Answer in your Inbox' }
    case 'moneyAnswer':
      return item.answer === 'fulfilled'
        ? { title: `${who} sent ${amount}`, body: `The money you asked for${by}` }
        : { title: `${who} can’t send ${amount}`, body: 'Not right now' }
    case 'invite':
      return { title: `${who} invited you`, body: `Join ${item.circleName}` }
    default:
      // Circle news (joined, removed, handed over, ended): the circle as the title, the sentence below.
      return { title: item.circleName, body: inboxText(item) }
  }
}

export function unreadCount(items: InboxItem[]): number {
  return items.filter((item) => !item.read).length
}

/** "just now", "5 min ago", "3 h ago", "2 days ago". */
export function timeAgo(moment: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - moment.getTime()) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}
