// Fair share: each kid in the circle does at least a set number of chores a week
// (the week runs Sunday to Saturday, like the calendar). Nothing here touches the screen.

import { weekOf } from './calendarItems.ts'
import type { Chore } from './chores.ts'
import { localDateKey } from './entries.ts'
import { type Member, isAdult } from './members.ts'

export const MAX_CHORES_PER_WEEK = 50

export interface FairShareLine {
  member: Member
  done: number // chores they finished this week
  target: number
}

/** Chores this person finished this week (waiting for a check counts: they did the work). */
export function doneThisWeek(chores: Chore[], memberId: string, todayKey: string): number {
  const week = new Set(weekOf(todayKey))
  return chores.filter(
    (chore) =>
      chore.claimedBy === memberId &&
      chore.doneAt !== undefined &&
      (chore.status === 'waiting' || chore.status === 'owed' || chore.status === 'done') &&
      week.has(localDateKey(new Date(chore.doneAt))),
  ).length
}

/** One line per kid: how many they've done this week out of the target. */
export function fairShareLines(members: Member[], chores: Chore[], todayKey: string, perWeek: number, today = new Date()): FairShareLine[] {
  return members
    .filter((member) => !isAdult(member, today))
    .map((member) => ({ member, done: doneThisWeek(chores, member.id, todayKey), target: perWeek }))
}

/** A typed target: a whole number from 1 to 50, or null for "no target". */
export function parseChoresPerWeek(text: string): number | null | 'bad' {
  if (text.trim() === '') return null
  if (!/^\d{1,2}$/.test(text.trim())) return 'bad'
  const n = Number(text.trim())
  return n >= 1 && n <= MAX_CHORES_PER_WEEK ? n : 'bad'
}
