// The database keeps small notes in the browser's localStorage so open Hearth tabs can work together.
// If that storage is full, the database crashes on start ("Couldn't load your Hearth"). Before it
// starts, check there's room; if not, remove only the database's old tab notes (it remakes them).

type Store = Pick<Storage, 'setItem' | 'removeItem' | 'key' | 'length'>

const CHECK_KEY = 'hearth.roomCheck'
const ROOM_NEEDED = 'x'.repeat(50_000) // about 50 KB: plenty for the tab notes

/** True if there's room (or room was made); false if storage is still full or can't be used. */
export function makeRoomForTabNotes(store: Store): boolean {
  const hasRoom = () => {
    try {
      store.setItem(CHECK_KEY, ROOM_NEEDED)
      store.removeItem(CHECK_KEY)
      return true
    } catch {
      return false
    }
  }
  if (hasRoom()) return true
  try {
    const oldNotes: string[] = []
    for (let index = 0; index < store.length; index++) {
      const key = store.key(index)
      if (key?.startsWith('firestore_')) oldNotes.push(key)
    }
    oldNotes.forEach((key) => store.removeItem(key))
  } catch {
    return false // storage blocked altogether
  }
  return hasRoom()
}
