// My chores: a personal chore list that only I see, separate from the circle's shared chore list.
// Anyone can add to it (kids too). No pay and no claiming: just tick it off when it's done.
// Grown-ups can move a chore from here to the circle's list, and back (see ChoresView).

import { MAX_TEXT_LENGTH } from './entries.ts'

export interface MyChore {
  id: string
  title: string
  dueAt?: string // optional, as an ISO time
  done: boolean
  doneAt?: string // when I ticked it (ISO)
  askedTo?: string // the name of whoever I asked to do it, from Ask someone ("asked Mom")
  createdAt: string
}

/** A new personal chore; null when the name is empty. */
export function createMyChore(title: string, dueAt?: string, now = new Date()): MyChore | null {
  const name = title.trim().slice(0, MAX_TEXT_LENGTH)
  if (!name) return null
  return { id: crypto.randomUUID(), title: name, ...(dueAt ? { dueAt } : {}), done: false, createdAt: now.toISOString() }
}

/** Tick it off, or untick it. */
export function toggleMyChore(chore: MyChore, now = new Date()): MyChore {
  if (chore.done) {
    const { doneAt: _doneAt, ...rest } = chore
    return { ...rest, done: false }
  }
  return { ...chore, done: true, doneAt: now.toISOString() }
}

/** I asked someone to do it: it stays on my list, tagged "asked {name}". */
export function markAsked(chore: MyChore, name: string): MyChore {
  return { ...chore, askedTo: name }
}

/** The request was taken back: no longer "asked {name}". */
export function clearAsked(chore: MyChore): MyChore {
  const { askedTo: _asked, ...rest } = chore
  return rest
}

/** Not done first (soonest due at the top, then newest), then done ones (most recent first). */
export function sortMyChores(chores: MyChore[]): MyChore[] {
  const todo = chores
    .filter((chore) => !chore.done)
    .sort((a, b) => (a.dueAt ?? '9999').localeCompare(b.dueAt ?? '9999') || b.createdAt.localeCompare(a.createdAt))
  const done = chores.filter((chore) => chore.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''))
  return [...todo, ...done]
}

/** A saved chore read back from storage; null if it's not one. */
export function parseMyChore(id: string, value: unknown): MyChore | null {
  if (typeof value !== 'object' || value === null) return null
  const data = value as Record<string, unknown>
  if (typeof data.title !== 'string' || !data.title.trim() || typeof data.createdAt !== 'string') return null
  return {
    id,
    title: data.title.slice(0, MAX_TEXT_LENGTH),
    ...(typeof data.dueAt === 'string' ? { dueAt: data.dueAt } : {}),
    done: data.done === true,
    ...(typeof data.doneAt === 'string' ? { doneAt: data.doneAt } : {}),
    ...(typeof data.askedTo === 'string' ? { askedTo: data.askedTo } : {}),
    createdAt: data.createdAt,
  }
}

/** The circle's add form, filled in from one of my chores (its due time as the form's local "2026-11-29T19:00"). */
export function draftFromMyChore(chore: MyChore): { title: string; dueAt: string } {
  if (!chore.dueAt) return { title: chore.title, dueAt: '' }
  const due = new Date(chore.dueAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    title: chore.title,
    dueAt: `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`,
  }
}
