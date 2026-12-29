// Documents: a Google Drive folder, seen from Hearth. Hearth asks Google only for file *names and
// details* (drive.metadata.readonly), never what's inside the files, and keeps only the folder's link.
// Opening, downloading and changing files happen in Google Drive.

export interface DriveItem {
  id: string
  name: string
  kind: string // "PDF", "Image", "Google Doc", "Folder"…
  isFolder: boolean
  modified: Date | null
  link: string // where it opens in Google Drive
}

export class DriveExpired extends Error {} // the 1-hour key ran out: renew and try again
export class DriveFolderMissing extends Error {} // a wrong link, or a folder this account can't see

const FOLDER_MIME = 'application/vnd.google-apps.folder'

/** The folder's id from a pasted Drive link (…/drive/folders/<id>, …/drive/u/0/folders/<id>, ?id=<id>), or null. */
export function folderIdFromLink(link: string): string | null {
  const text = link.trim()
  const match = /\/folders\/([\w-]{10,})/.exec(text) ?? /[?&]id=([\w-]{10,})/.exec(text)
  if (match && /^https:\/\/(drive|docs)\.google\.com\//.test(text)) return match[1]
  return null
}

/** A plain name for a file's type. */
export function kindOf(mimeType: string): string {
  if (mimeType === FOLDER_MIME) return 'Folder'
  if (mimeType === 'application/pdf') return 'PDF'
  if (mimeType.startsWith('image/')) return 'Image'
  if (mimeType.startsWith('video/')) return 'Video'
  if (mimeType === 'application/vnd.google-apps.document') return 'Google Doc'
  if (mimeType === 'application/vnd.google-apps.spreadsheet') return 'Google Sheet'
  if (mimeType === 'application/vnd.google-apps.presentation') return 'Google Slides'
  if (mimeType.includes('word')) return 'Word'
  if (mimeType.includes('sheet') || mimeType.includes('excel')) return 'Spreadsheet'
  return 'File'
}

/** A short badge for a file's type: PDF, IMG, DOC… */
export function badgeOf(kind: string): string {
  const badges: Record<string, string> = {
    PDF: 'PDF',
    Image: 'IMG',
    Video: 'VID',
    'Google Doc': 'DOC',
    Word: 'DOC',
    'Google Sheet': 'XLS',
    Spreadsheet: 'XLS',
    'Google Slides': 'PPT',
  }
  return badges[kind] ?? 'FILE'
}

/** Drive's preview page for a file, shown inside Hearth (…/view or …/edit → …/preview). */
export function previewLink(link: string): string | null {
  try {
    const url = new URL(link)
    if (url.hostname !== 'drive.google.com' && url.hostname !== 'docs.google.com') return null
    url.pathname = url.pathname.replace(/\/(view|edit)$/, '/preview')
    url.search = ''
    return url.pathname.endsWith('/preview') ? url.toString() : null
  } catch {
    return null
  }
}

async function driveGet<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const url = new URL(`https://www.googleapis.com/drive/v3/${path}`)
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value)
  const response = await fetch(url, { headers: { Authorization: `Bearer ${key}` } })
  if (response.status === 401) throw new DriveExpired()
  if (response.status === 404) throw new DriveFolderMissing()
  if (!response.ok) throw new Error(`Google Drive answered ${response.status}`)
  return (await response.json()) as T
}

interface DriveFile {
  id: string
  name: string
  mimeType: string
  modifiedTime?: string
  webViewLink?: string
}

/** A folder's name and what's in it: folders first, then files, by name. */
export async function readFolder(folderId: string, key: string): Promise<{ name: string; link: string; items: DriveItem[] }> {
  const [folder, list] = await Promise.all([
    driveGet<DriveFile>(`files/${encodeURIComponent(folderId)}`, { fields: 'id,name,mimeType,webViewLink' }, key),
    driveGet<{ files: DriveFile[] }>(
      'files',
      {
        q: `'${folderId.replace(/'/g, '')}' in parents and trashed = false`,
        fields: 'files(id,name,mimeType,modifiedTime,webViewLink)',
        orderBy: 'folder,name',
        pageSize: '200',
      },
      key,
    ),
  ])
  if (folder.mimeType !== FOLDER_MIME) throw new DriveFolderMissing()
  return {
    name: folder.name,
    link: folderId === 'root' ? 'https://drive.google.com/drive/my-drive' : (folder.webViewLink ?? `https://drive.google.com/drive/folders/${folderId}`),
    items: list.files.map((file) => ({
      id: file.id,
      name: file.name,
      kind: kindOf(file.mimeType),
      isFolder: file.mimeType === FOLDER_MIME,
      modified: file.modifiedTime ? new Date(file.modifiedTime) : null,
      link: file.webViewLink ?? `https://drive.google.com/file/d/${file.id}/view`,
    })),
  }
}
