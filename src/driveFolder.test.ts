import { afterEach, expect, test, vi } from 'vitest'
import { DriveFolderMissing, badgeOf, folderIdFromLink, kindOf, previewLink, readFolder } from './driveFolder.ts'

afterEach(() => vi.unstubAllGlobals())

test('a folder link gives its id; other links don’t', () => {
  expect(folderIdFromLink('https://drive.google.com/drive/folders/1AbC_def-GHIjklmnop?usp=sharing')).toBe('1AbC_def-GHIjklmnop')
  expect(folderIdFromLink(' https://drive.google.com/drive/u/0/folders/1AbC_def-GHIjklmnop ')).toBe('1AbC_def-GHIjklmnop')
  expect(folderIdFromLink('https://drive.google.com/open?id=1AbC_def-GHIjklmnop')).toBe('1AbC_def-GHIjklmnop')
  expect(folderIdFromLink('https://evil.example/drive/folders/1AbC_def-GHIjklmnop')).toBeNull()
  expect(folderIdFromLink('my documents')).toBeNull()
})

test('file types get plain names, and previews stay on Google', () => {
  expect(kindOf('application/pdf')).toBe('PDF')
  expect(kindOf('image/jpeg')).toBe('Image')
  expect(kindOf('application/vnd.google-apps.document')).toBe('Google Doc')
  expect([badgeOf('Image'), badgeOf('Google Doc'), badgeOf('File')]).toEqual(['IMG', 'DOC', 'FILE'])
  expect(previewLink('https://drive.google.com/file/d/abc123/view?usp=drivesdk')).toBe('https://drive.google.com/file/d/abc123/preview')
  expect(previewLink('https://docs.google.com/document/d/abc123/edit?usp=drivesdk')).toBe('https://docs.google.com/document/d/abc123/preview')
  expect(previewLink('https://evil.example/file/d/abc/view')).toBeNull()
})

test('a folder is read with only names and details, folders first', async () => {
  const fetch = vi.fn((url: URL) =>
    Promise.resolve({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve(
          String(url).includes('/files/')
            ? { id: 'f1', name: 'Important papers', mimeType: 'application/vnd.google-apps.folder', webViewLink: 'https://drive.google.com/drive/folders/f1' }
            : {
                files: [
                  { id: 's1', name: 'Identity', mimeType: 'application/vnd.google-apps.folder' },
                  { id: 'p1', name: '2026-08-15 Lease – Apartment 4B.pdf', mimeType: 'application/pdf', modifiedTime: '2026-08-15T10:00:00Z', webViewLink: 'https://drive.google.com/file/d/p1/view' },
                ],
              },
        ),
    } as Response),
  )
  vi.stubGlobal('fetch', fetch)
  const folder = await readFolder('f1', 'key')
  expect(folder.name).toBe('Important papers')
  expect(folder.items.map((item) => [item.name, item.kind])).toEqual([
    ['Identity', 'Folder'],
    ['2026-08-15 Lease – Apartment 4B.pdf', 'PDF'],
  ])
  // Only names and details are asked for: never the files' contents.
  const listUrl = String(fetch.mock.calls[1][0])
  expect(listUrl).toContain('fields=files')
  expect(listUrl).not.toContain('alt=media')
})

test('a link that isn’t a folder says so', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) } as Response)))
  await expect(readFolder('nope', 'key')).rejects.toBeInstanceOf(DriveFolderMissing)
})
