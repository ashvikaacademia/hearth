// My Profile: the name, age and avatar I set once, which Hearth copies into every circle I'm in.

import { type Avatar, sameAvatar } from './avatars.ts'
import { type Member, isAdult } from './members.ts'

export interface ProfileBasics {
  name: string | null // null = use the name from sign-in
  /** Birth year from the age I typed. undefined = never set, so Hearth leaves circles alone; null = cleared. */
  birthYear: number | null | undefined
  avatar: Avatar | null
}

export type MemberChanges = Partial<Pick<Member, 'name' | 'birthYear' | 'avatar'>>

/**
 * What my entry in one circle needs changing to match my Profile, or null if it already does.
 * A kid's age (the Kid role, or under 18) is set by a grown-up, so it is never copied over.
 */
export function profileChangesFor(member: Member, profile: ProfileBasics): MemberChanges | null {
  const changes: MemberChanges = {}
  if (profile.name !== null && profile.name !== member.name) changes.name = profile.name
  if (profile.avatar !== null && !sameAvatar(profile.avatar, member.avatar)) changes.avatar = profile.avatar
  if (profile.birthYear !== undefined && isAdult(member) && profile.birthYear !== (member.birthYear ?? null)) {
    changes.birthYear = profile.birthYear
  }
  return Object.keys(changes).length > 0 ? changes : null
}
