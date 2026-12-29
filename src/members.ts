import { type Avatar, parseAvatar } from './avatars.ts'

// The circle: the people in it and what each role may do.
// "Signed in as" is a demo stand-in for real accounts, which come in step 2e.

export const MEMBER_ROLES = [
  'parent',
  'partner',
  'kid',
  'sibling',
  'grandparent',
  'friend',
  'roommate',
  'other',
] as const
export type MemberRole = (typeof MEMBER_ROLES)[number]
export const MAX_NAME_LENGTH = 40

export interface Member {
  id: string
  name: string
  role: MemberRole
  /** Birth year only (2014), never the day or month. Hearth asks for an age and saves this year minus it,
   *  so the age goes up by itself each January. Missing = not set. */
  birthYear?: number | null
  /** Only with the Other role: what to call it, e.g. "Aunt" or "Coach". */
  roleName?: string | null
  /** A grown-up let this kid (under 13) hide their day log anyway. */
  privacyGranted?: boolean
  /** Their twin avatar, copied from their Profile. */
  avatar?: Avatar | null
}

export const MAX_ROLE_NAME_LENGTH = 20

/** Tidies a typed name for the Other role: trimmed and short, or null if empty. */
export function cleanRoleName(text: string): string | null {
  const name = text.trim().slice(0, MAX_ROLE_NAME_LENGTH)
  return name === '' ? null : name
}

/** How a person's role reads: "Aunt" for Other with a name, otherwise "Parent", "Kid"… */
export function roleText(member: Pick<Member, 'role' | 'roleName'>): string {
  return member.role === 'other' && member.roleName ? member.roleName : ROLE_LABELS[member.role]
}

export const GROWN_UP_AGE = 18
export const MAX_AGE = 120

/** Age from a birth year: this year minus it (so it can be a year high until their birthday). */
export function ageFromBirthYear(birthYear: number, today = new Date()): number {
  return today.getFullYear() - birthYear
}

export function birthYearFromAge(age: number, today = new Date()): number {
  return today.getFullYear() - age
}

/** A typed age as a whole number from 0 to 120, or null if it isn't one. */
export function parseAge(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null
  const age = Number(text.trim())
  return age <= MAX_AGE ? age : null
}

export function isValidBirthYear(value: unknown, today = new Date()): value is number {
  return Number.isInteger(value) && (value as number) <= today.getFullYear() && (value as number) >= today.getFullYear() - MAX_AGE
}

/** The person who set Hearth up. Their data uses the original storage keys. */
export const OWNER_ID = 'me'
export const DEFAULT_MEMBERS: Member[] = [{ id: OWNER_ID, name: 'Me', role: 'parent' }]

export const ROLE_LABELS: Record<MemberRole, string> = {
  parent: 'Parent',
  partner: 'Partner',
  kid: 'Kid',
  sibling: 'Sibling',
  grandparent: 'Grandparent',
  friend: 'Friend',
  roommate: 'Roommate',
  other: 'Other',
}

// Grown-ups add to the chore list, approve chores and invite people. Kids claim chores and send requests.
// A kid is anyone with the Kid role, or anyone whose age is under 18 (a 10-year-old sibling, say).
// With no age set, every other role counts as a grown-up.
export function isAdult(member: Member, today = new Date()): boolean {
  if (member.role === 'kid') return false
  return member.birthYear ? ageFromBirthYear(member.birthYear, today) >= GROWN_UP_AGE : true
}

/**
 * Who may set an age: your own, unless you count as a kid (the Kid role, or under 18), so
 * nobody makes themselves a grown-up; and a grown-up may set a kid's. Nobody sets a grown-up's.
 */
export function canSetAgeOf(viewer: Member, target: Member): boolean {
  if (viewer.id === target.id) return isAdult(target)
  return !isAdult(target) && isAdult(viewer)
}

/** Adults can open a kid's page, view only. What they see will follow privacy settings (step 2f). */
export function canViewPageOf(viewer: Member, target: Member): boolean {
  return viewer.id !== target.id && isAdult(viewer) && !isAdult(target)
}

export function createMember(name: string, role: MemberRole): Member {
  return { id: crypto.randomUUID(), name: name.trim().slice(0, MAX_NAME_LENGTH), role }
}

export function memberName(members: Member[], id: string): string {
  return members.find((member) => member.id === id)?.name ?? 'Someone'
}

export function parseSavedMember(value: unknown): Member | null {
  if (typeof value !== 'object' || value === null) return null
  const { id, name, role, birthYear, roleName, avatar, privacyGranted } = value as Record<string, unknown>
  if (typeof id !== 'string' || typeof name !== 'string' || name.trim() === '') return null
  if (!MEMBER_ROLES.includes(role as MemberRole)) return null
  return {
    id,
    name,
    role: role as MemberRole,
    birthYear: isValidBirthYear(birthYear) ? birthYear : null,
    roleName: typeof roleName === 'string' ? cleanRoleName(roleName) : null,
    avatar: parseAvatar(avatar),
    privacyGranted: privacyGranted === true,
  }
}

// Would this person going leave kids in the circle with no grown-up?
function leavesKidsAlone(members: Member[], goingId: string, today: Date): boolean {
  const rest = members.filter((member) => member.id !== goingId)
  return rest.some((member) => !isAdult(member, today)) && !rest.some((member) => isAdult(member, today))
}

/** Why I can't remove this person, or null if I can. Grown-ups only; never the circle's maker. */
export function whyCantRemove(
  me: Member,
  target: Member,
  members: Member[],
  creatorId: string,
  today = new Date(),
): string | null {
  if (!isAdult(me, today) || target.id === me.id) return 'Only grown-ups can remove people, and not themselves.'
  if (target.id === creatorId) return `${target.name} made this circle, so they can’t be removed.`
  if (leavesKidsAlone(members, target.id, today)) return `${target.name} is the only other grown-up, and kids need one here.`
  return null
}

/** Why I can't leave this circle, or null if I can. Kids can't leave; the last grown-up can't leave kids alone. */
export function whyCantLeave(me: Member, members: Member[], today = new Date()): string | null {
  if (!isAdult(me, today)) return 'Kids can’t leave a circle. Ask a grown-up in it.'
  if (leavesKidsAlone(members, me.id, today)) return 'You’re the only grown-up here, so you can’t leave while kids are in it.'
  return null
}
