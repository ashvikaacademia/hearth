// Invites to a circle: a short code, a link that carries it, and ready-made messages to send.

import type { MemberRole } from './members.ts'

export const INVITE_DAYS = 7 // an invite stops working after a week, or once it's answered

export interface Invite {
  code: string
  circleId: string
  circleName: string
  suggestedRole: MemberRole // the person joining can pick a different one
  suggestedRoleName: string | null // only with Other, e.g. "Aunt"; the joiner can change it
  suggestedBirthYear: number | null // only on a Kid invite: from the age the inviter typed; the kid can't change it
  createdBy: string
  invitedByName: string
  expiresAt: Date
  /** Who answered it (accepted or declined). Each invite works once; null = not used yet. */
  usedBy: string | null
  usedByName: string | null // who accepted, so the inviter sees "Accepted by Sam"; never saved for a decline
  answer: 'accepted' | 'declined' | null
}

export type InviteStatus = 'waiting' | 'accepted' | 'declined' | 'expired'

/** Where an invite stands, for the person who sent it. */
export function inviteStatus(invite: Pick<Invite, 'answer' | 'expiresAt'>, now: Date): InviteStatus {
  if (invite.answer !== null) return invite.answer
  return invite.expiresAt.getTime() < now.getTime() ? 'expired' : 'waiting'
}

/** e.g. "Accepted by Sam", "Declined" (no name, for privacy), "Waiting for an answer", "Ran out unused". */
export function inviteStatusText(invite: Pick<Invite, 'answer' | 'expiresAt' | 'usedByName'>, now: Date): string {
  const who = invite.usedByName ?? 'someone'
  const status = inviteStatus(invite, now)
  if (status === 'accepted') return `Accepted by ${who}`
  if (status === 'declined') return 'Declined'
  if (status === 'expired') return 'Ran out unused'
  return 'Waiting for an answer'
}

// No 0/O or 1/I/L, so a code read out loud or copied by hand can't be mistaken.
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

// 8 characters: about 850 billion possible codes, so guessing a live one isn't practical.
// (Codes from before Dec 10 have 6 and still work until they expire.)
export const INVITE_CODE_LENGTH = 8

export function newInviteCode(): string {
  const random = crypto.getRandomValues(new Uint32Array(INVITE_CODE_LENGTH))
  return [...random].map((n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('')
}

/** Tidies what someone typed ("ab3k 4kq7") into a code ("AB3K4KQ7"), or null if it can't be one. */
export function cleanInviteCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[\s-]/g, '')
  return new RegExp(`^([${CODE_LETTERS}]{8}|[${CODE_LETTERS}]{6})$`).test(code) ? code : null
}

export function inviteLink(code: string, origin: string): string {
  return `${origin}/#join=${code}`
}

/** The code in an address like ".../#join=AB34KQ", or null. */
export function codeFromHash(hash: string): string | null {
  const match = /^#join=([A-Za-z0-9]+)$/.exec(hash)
  return match ? cleanInviteCode(match[1]) : null
}

export function inviteMessage(invite: Pick<Invite, 'circleName' | 'invitedByName' | 'code'>, link: string): string {
  return `${invite.invitedByName} invited you to join "${invite.circleName}" on Hearth. Open ${link} or enter the code ${invite.code}.`
}

/** Opens the person's own email app with the invite already written. */
export function inviteEmailLink(invite: Pick<Invite, 'circleName' | 'invitedByName' | 'code'>, link: string): string {
  const subject = `Join ${invite.circleName} on Hearth`
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(inviteMessage(invite, link))}`
}

/**
 * A link that opens the phone's Messages app with the invite already written; you pick who to
 * send it to. ("sms:?&body=" works on both iPhones and Android phones.)
 */
export function inviteTextLink(invite: Pick<Invite, 'circleName' | 'invitedByName' | 'code'>, link: string): string {
  return `sms:?&body=${encodeURIComponent(inviteMessage(invite, link))}`
}
