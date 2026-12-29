// The admin page's user list and totals. Who the admin is isn't written in the code: the database keeps a
// private admins list (see checkIsAdmin in cloudAdmin.ts, and isAdmin in firestore.rules, the real lock).

/** One person in the user list. Each person writes only their own line; only the admin reads them. */
export interface DirectoryEntry {
  uid: string
  name: string
  email: string | null
  joinedAt: Date | null
  lastSeenAt: Date | null
  circleCount: number
}

const WEEK = 7 * 24 * 60 * 60 * 1000

/** The numbers at the top of the admin page. */
export function directoryTotals(people: DirectoryEntry[], now = new Date()) {
  const withinWeek = (date: Date | null) => date !== null && now.getTime() - date.getTime() <= WEEK
  return {
    people: people.length,
    newThisWeek: people.filter((person) => withinWeek(person.joinedAt)).length,
    activeThisWeek: people.filter((person) => withinWeek(person.lastSeenAt)).length,
    inACircle: people.filter((person) => person.circleCount > 0).length,
  }
}

/** Newest visit first; people never seen go last. */
export function byLastSeen(people: DirectoryEntry[]): DirectoryEntry[] {
  return [...people].sort((a, b) => (b.lastSeenAt?.getTime() ?? 0) - (a.lastSeenAt?.getTime() ?? 0))
}
