// Invites in the Firebase database, at invites/{code}, plus emailInvites/{id}: an invite sent to
// an email address, which shows up in that person's Inbox if they have Hearth. Anyone signed in who knows a code can
// look it up; only people in the circle can make one. See firestore.rules.

import {
  type DocumentData,
  Timestamp,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { addToInbox } from './cloudInbox.ts'
import type { InboxItem } from './inbox.ts'
import { db } from './firebase.ts'
import { INVITE_DAYS, type Invite, newInviteCode } from './invites.ts'
import { MEMBER_ROLES, type MemberRole, cleanRoleName, isValidBirthYear } from './members.ts'

export async function createInvite(
  details: Pick<Invite, 'circleId' | 'circleName' | 'suggestedRole' | 'suggestedRoleName' | 'suggestedBirthYear' | 'createdBy' | 'invitedByName'>,
): Promise<Invite> {
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60 * 1000)
  const code = newInviteCode()
  await setDoc(doc(db, 'invites', code), { ...details, expiresAt: Timestamp.fromDate(expiresAt), usedBy: null })
  return { ...details, code, expiresAt, usedBy: null, usedByName: null, answer: null }
}

/** The invite for a code, or null if there isn't one. */
export async function findInvite(code: string): Promise<Invite | null> {
  const snapshot = await getDoc(doc(db, 'invites', code))
  return snapshot.exists() ? parseInvite(code, snapshot.data()) : null
}

/**
 * The invites I sent for one circle, newest first, kept up to date as people answer them.
 * Returns a function that stops listening.
 */
export function subscribeToMyInvites(
  uid: string,
  circleId: string,
  onChange: (invites: Invite[]) => void,
  onError: () => void,
): () => void {
  const mine = query(collection(db, 'invites'), where('createdBy', '==', uid), where('circleId', '==', circleId))
  return onSnapshot(
    mine,
    (snapshot) => {
      const invites = snapshot.docs.map((each) => parseInvite(each.id, each.data()))
      onChange(invites.sort((a, b) => b.expiresAt.getTime() - a.expiresAt.getTime()))
    },
    onError,
  )
}

// A saved invite, checked field by field (anything odd gets a safe default).
function parseInvite(code: string, data: DocumentData): Invite {
  const role = MEMBER_ROLES.includes(data.suggestedRole) ? (data.suggestedRole as MemberRole) : 'other'
  return {
    code,
    circleId: String(data.circleId),
    circleName: String(data.circleName),
    suggestedRole: role,
    createdBy: String(data.createdBy),
    invitedByName: String(data.invitedByName ?? 'Someone'),
    expiresAt: data.expiresAt instanceof Timestamp ? data.expiresAt.toDate() : new Date(0),
    suggestedRoleName: typeof data.suggestedRoleName === 'string' ? cleanRoleName(data.suggestedRoleName) : null,
    suggestedBirthYear: isValidBirthYear(data.suggestedBirthYear) ? data.suggestedBirthYear : null,
    usedBy: typeof data.usedBy === 'string' ? data.usedBy : null,
    usedByName: typeof data.usedByName === 'string' ? data.usedByName : null,
    answer: data.answer === 'accepted' || data.answer === 'declined' ? data.answer : null,
  }
}

/** The ids of the circles I'm already in. */
export async function myCircleIds(uid: string): Promise<string[]> {
  const data = (await getDoc(doc(db, 'users', uid))).data() ?? {}
  return Array.isArray(data.circles) ? data.circles.map((c: { id: string }) => c.id) : []
}

// Marks an invite as answered, so its link and code stop working.
// A decline saves no name, for privacy: the inviter only sees "Declined".
function usedUp(uid: string, myName: string | null, answer: 'accepted' | 'declined') {
  return { usedBy: uid, usedByName: myName, answer, usedAt: serverTimestamp() }
}

/**
 * Joins the circle with the role I picked (always Kid on a Kid invite) and my age: the one the
 * inviter set on a Kid invite, otherwise the one I typed (or none). My membership and "invite used" are saved together
 * (the database checks the invite is real and unused), then the circle is added to my list and shown.
 */
export async function acceptInvite(
  uid: string,
  myName: string,
  role: MemberRole,
  myBirthYear: number | null,
  invite: Invite,
  myRoleName: string | null = null, // only with Other
): Promise<void> {
  const isKidInvite = invite.suggestedRole === 'kid'
  const batch = writeBatch(db)
  batch.set(doc(db, 'circles', invite.circleId, 'members', uid), {
    name: myName,
    role: isKidInvite ? 'kid' : role,
    roleName: !isKidInvite && role === 'other' ? myRoleName : null,
    birthYear: isKidInvite ? invite.suggestedBirthYear : myBirthYear, // the database checks this too
    inviteCode: invite.code,
    joinedAt: serverTimestamp(),
  })
  batch.update(doc(db, 'invites', invite.code), usedUp(uid, myName, 'accepted'))
  await batch.commit()
  await setDoc(
    doc(db, 'users', uid),
    {
      circles: arrayUnion({ id: invite.circleId, name: invite.circleName }),
      circleIds: arrayUnion(invite.circleId), // the protected list (see createCircle)
      circleIdsChange: invite.circleId,
      currentCircleId: invite.circleId,
    },
    { merge: true },
  )
  // Now that I'm in, I can see who else is, and drop "Sam joined" in their Inboxes.
  // Best effort: joining has already worked even if this doesn't.
  try {
    const others = (await getDocs(collection(db, 'circles', invite.circleId, 'members'))).docs.filter((d) => d.id !== uid)
    const news = writeBatch(db)
    others.forEach((other) =>
      addToInbox(news, other.id, {
        kind: 'joined',
        circleId: invite.circleId,
        circleName: invite.circleName,
        fromUid: uid,
        fromName: myName,
      }),
    )
    if (others.length > 0) await news.commit()
  } catch {
    // Not worth stopping for: the circle's member list shows them anyway.
  }
}

/** Says no to an invite. It's used up too: a declined link can't be opened again to join. */
export async function declineInvite(uid: string, invite: Invite): Promise<void> {
  await updateDoc(doc(db, 'invites', invite.code), usedUp(uid, null, 'declined'))
}

/** Cancels an invite nobody has answered: its link and code stop working. Only whoever made it (see rules). */
export function cancelInvite(code: string): Promise<void> {
  return deleteDoc(doc(db, 'invites', code))
}

/** Email addresses are compared in lower case: "Sam@Gmail.com" and "sam@gmail.com" are the same. */
export const cleanEmail = (email: string) => email.trim().toLowerCase()

/**
 * Sends an invite to someone's Hearth Inbox by email. If nobody with that (verified) email
 * has Hearth, nothing shows anywhere, and the inviter isn't told either way.
 */
export function sendInviteToEmail(invite: Invite, toEmail: string, fromUid: string, fromName: string): Promise<void> {
  return setDoc(doc(collection(db, 'emailInvites')), {
    toEmail: cleanEmail(toEmail),
    code: invite.code,
    circleId: invite.circleId,
    circleName: invite.circleName,
    fromUid,
    fromName,
    createdAt: serverTimestamp(),
  })
}

/** Invites sent to my email, as Inbox items, kept up to date. */
export function subscribeToEmailInvites(email: string, onChange: (items: InboxItem[]) => void, onError: () => void) {
  return onSnapshot(
    query(collection(db, 'emailInvites'), where('toEmail', '==', cleanEmail(email))),
    (snapshot) =>
      onChange(
        snapshot.docs.map((each) => {
          const data = each.data()
          return {
            id: each.id,
            kind: 'invite' as const,
            code: String(data.code ?? ''),
            circleId: String(data.circleId ?? ''),
            circleName: String(data.circleName ?? 'a circle'),
            fromName: String(data.fromName ?? 'Someone'),
            createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : new Date(),
            read: false, // stays in the count until opened or cleared: it asks something of me
            readAt: null,
          }
        }),
      ),
    onError,
  )
}

export function dismissEmailInvite(id: string): Promise<void> {
  return deleteDoc(doc(db, 'emailInvites', id))
}
