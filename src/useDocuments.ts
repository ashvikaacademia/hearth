// The Documents page's folder: connect Google Drive (names and details only), paste a folder link once,
// then browse it and its subfolders inside Hearth, or go up to My Drive to browse everything. The demo shows example files instead.
// The folder's link is kept in my private area (users/{uid}/private/documents); my circle never sees it.

import { deleteDoc, doc, getDoc, setDoc } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { type DriveItem, DriveExpired, DriveFolderMissing, folderIdFromLink, readFolder } from './driveFolder.ts'
import { db } from './firebase.ts'
import { GoogleRevoked, googleLink } from './googleLink.ts'

const drive = googleLink('googleDrive', 'https://www.googleapis.com/auth/drive.metadata.readonly')
const folderDoc = (uid: string) => doc(db, 'users', uid, 'private', 'documents')

export interface FolderStep {
  id: string
  name: string
}

export interface Documents {
  mode: 'demo' | 'live'
  status: 'loading' | 'connect' | 'pickFolder' | 'ready' // connect = Drive not linked yet; pickFolder = no folder yet
  path: FolderStep[] // where I am: My Drive, the linked folder, then any subfolders opened
  linkedId: string | null // the folder I linked (folder suggestions show there)
  folderLink: string | null // the open folder in Google Drive
  items: DriveItem[]
  busy: boolean // reading a folder for the first time
  refreshing: boolean // re-reading the open folder; its list stays on screen
  error: string
  connect: () => void
  chooseFolder: (link: string) => boolean // false = not a folder link
  openFolder: (step: FolderStep) => void
  goTo: (index: number) => void // back up the path
  changeFolder: () => void
  refresh: () => void
}

const DAY = 24 * 60 * 60 * 1000
const AUTO_REFRESH = 15 * 60 * 1000 // re-read the folder every 15 minutes while it's open
// The demo's made-up folder: shows what a linked folder looks like, with nothing real in it.
const DEMO_ITEMS: DriveItem[] = [
  { id: 'demo-identity', name: 'Identity', kind: 'Folder', isFolder: true, modified: null, link: '' },
  { id: 'demo-money', name: 'Money & bills', kind: 'Folder', isFolder: true, modified: null, link: '' },
  { id: 'demo-lease', name: '2026-08-15 Lease – Apartment 4B.pdf', kind: 'PDF', isFolder: false, modified: new Date(Date.now() - 90 * DAY), link: '' },
  { id: 'demo-insurance', name: '2026-09-01 Renters insurance – Alex.pdf', kind: 'PDF', isFolder: false, modified: new Date(Date.now() - 80 * DAY), link: '' },
  { id: 'demo-paystub', name: '2026-10-31 Pay stub – Alex.pdf', kind: 'PDF', isFolder: false, modified: new Date(Date.now() - 28 * DAY), link: '' },
  { id: 'demo-vaccines', name: '2025-10-12 Vaccination record – Sam.jpg', kind: 'Image', isFolder: false, modified: new Date(Date.now() - 400 * DAY), link: '' },
]
// The demo's made-up My Drive, one step up from the documents folder.
const DEMO_LINKED = { id: 'demo', name: 'Important papers (example)' }
const DEMO_MY_DRIVE: DriveItem[] = [
  { id: 'demo', name: DEMO_LINKED.name, kind: 'Folder', isFolder: true, modified: null, link: '' },
  { id: 'demo-photos', name: 'Photos', kind: 'Folder', isFolder: true, modified: null, link: '' },
  { id: 'demo-recipes', name: 'Recipes', kind: 'Google Doc', isFolder: false, modified: new Date(Date.now() - 12 * DAY), link: '' },
]
const DEMO_SUBFOLDER: DriveItem[] = [
  { id: 'demo-passport', name: 'Passport – Alex.pdf', kind: 'PDF', isFolder: false, modified: new Date(Date.now() - 200 * DAY), link: '' },
]
const DEMO_FOLDERS: Record<string, DriveItem[]> = { root: DEMO_MY_DRIVE, demo: DEMO_ITEMS, 'demo-identity': DEMO_SUBFOLDER }

// The top of everyone's Drive: "root" is Google's own name for it.
const MY_DRIVE: FolderStep = { id: 'root', name: 'My Drive' }
const startAt = (folderId: string): FolderStep[] => (folderId === 'root' ? [MY_DRIVE] : [MY_DRIVE, { id: folderId, name: 'Your folder' }])

export function useDocuments(uid: string | undefined): Documents {
  const live = uid !== undefined // signed in: my own folder; the demo: example files
  const [status, setStatus] = useState<Documents['status']>(live ? 'loading' : 'ready')
  const [path, setPath] = useState<FolderStep[]>(live ? [] : [MY_DRIVE, DEMO_LINKED])
  const [linkedId, setLinkedId] = useState<string | null>(live ? null : DEMO_LINKED.id)
  const [folderLink, setFolderLink] = useState<string | null>(null)
  const [items, setItems] = useState<DriveItem[]>(live ? [] : DEMO_ITEMS)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const shownFolder = useRef<string | null>(null) // the folder whose files are on screen
  const [error, setError] = useState('')
  const [reloads, setReloads] = useState(0)
  const refresh = useCallback(() => setReloads((count) => count + 1), [])

  // On opening: is Drive linked, and is there a folder?
  useEffect(() => {
    if (!live || uid === undefined) return
    let cancelled = false
    Promise.all([drive.isConnected(uid), getDoc(folderDoc(uid))]).then(
      ([connected, saved]) => {
        if (cancelled) return
        const folderId = saved.data()?.folderId
        if (!connected) setStatus('connect')
        else if (typeof folderId !== 'string') setStatus('pickFolder')
        else {
          setPath(startAt(folderId))
          setLinkedId(folderId)
          setStatus('ready')
        }
      },
      () => !cancelled && setStatus('connect'),
    )
    return () => {
      cancelled = true
    }
  }, [live, uid])

  // Read the open folder (the last step of the path), renewing the key once if it ran out.
  const openId = path.at(-1)?.id
  useEffect(() => {
    if (!live || uid === undefined || status !== 'ready' || openId === undefined) return
    let cancelled = false
    // Same folder again (a refresh): keep its list showing. A new folder: show "Reading…".
    const again = shownFolder.current === openId
    if (again) setRefreshing(true)
    else setBusy(true)
    const read = async () => {
      const key = await drive.key(uid)
      if (key === null) throw new GoogleRevoked()
      try {
        return await readFolder(openId, key)
      } catch (caught) {
        if (!(caught instanceof DriveExpired)) throw caught
        return readFolder(openId, (await drive.key(uid, true)) ?? '')
      }
    }
    read().then(
      (folder) => {
        if (cancelled) return
        setItems(folder.items)
        setFolderLink(folder.link)
        setPath((current) => current.map((step, index) => (index === current.length - 1 ? { ...step, name: folder.name } : step)))
        shownFolder.current = openId
        setError('')
        setBusy(false)
        setRefreshing(false)
      },
      (caught: unknown) => {
        if (cancelled) return
        setBusy(false)
        setRefreshing(false)
        if (again && !(caught instanceof GoogleRevoked)) return // a quiet refresh failed: keep the list; the next one may work
        shownFolder.current = null
        setItems([])
        if (caught instanceof GoogleRevoked) {
          void drive.forget(uid)
          setStatus('connect')
          setError('Google Drive access was removed. Connect it again.')
        } else if (caught instanceof DriveFolderMissing) {
          setError('Hearth can’t find that folder. Check the link is to a folder your Google account can open.')
        } else {
          setError('Couldn’t reach Google Drive just now. Try again in a minute.')
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [live, uid, status, openId, reloads])

  // Re-read on its own: every 15 minutes, and when I come back to the tab.
  useEffect(() => {
    if (!live || status !== 'ready') return
    const timer = window.setInterval(refresh, AUTO_REFRESH)
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [live, status, refresh])

  const connect = useCallback(() => {
    if (uid === undefined) return
    setError('')
    setBusy(true)
    drive.connect(uid).then(
      async () => {
        setBusy(false)
        const folderId = (await getDoc(folderDoc(uid))).data()?.folderId
        if (typeof folderId === 'string') {
          setPath(startAt(folderId))
          setLinkedId(folderId)
          setStatus('ready')
        } else setStatus('pickFolder')
      },
      (caught: unknown) => {
        setBusy(false)
        const message = caught instanceof Error ? caught.message : ''
        if (message === 'cancelled') return
        setError(
          message === 'no_refresh'
            ? 'Google didn’t let Hearth stay connected. Remove Hearth at myaccount.google.com/permissions, then connect again.'
            : 'Couldn’t connect Google Drive. Check your connection and try again.',
        )
      },
    )
  }, [uid])

  const chooseFolder = useCallback(
    (link: string) => {
      const folderId = folderIdFromLink(link)
      if (folderId === null || uid === undefined) return false
      setError('')
      void setDoc(folderDoc(uid), { folderId })
      setPath(startAt(folderId))
      setLinkedId(folderId)
      setStatus('ready')
      return true
    },
    [uid],
  )

  const openFolder = useCallback(
    (step: FolderStep) => {
      setPath((current) => [...current, step])
      if (!live) setItems(DEMO_FOLDERS[step.id] ?? []) // the demo's made-up folders
    },
    [live],
  )

  const goTo = useCallback(
    (index: number) => {
      if (!live) setItems(DEMO_FOLDERS[path[index].id] ?? []) // the demo's made-up folders
      setPath(path.slice(0, index + 1))
    },
    [live, path],
  )

  const changeFolder = useCallback(() => {
    if (uid === undefined) return
    void deleteDoc(folderDoc(uid))
    setPath([])
    setLinkedId(null)
    setItems([])
    setFolderLink(null)
    setStatus('pickFolder')
  }, [uid])

  return { mode: live ? 'live' : 'demo', status, path, linkedId, folderLink, items, busy, refreshing, error, connect, chooseFolder, openFolder, goTo, changeFolder, refresh }
}
