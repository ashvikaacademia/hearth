// The Documents tab: pasting a folder link, and what a non-folder link says.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Documents } from '../useDocuments.ts'
import { DocumentsView } from './DocumentsView.tsx'

afterEach(cleanup)

const picking = (chooseFolder: (link: string) => boolean): Documents => ({
  mode: 'live',
  status: 'pickFolder',
  path: [],
  linkedId: null,
  folderLink: null,
  items: [],
  busy: false,
  refreshing: false,
  error: '',
  connect: vi.fn(),
  chooseFolder,
  openFolder: vi.fn(),
  goTo: vi.fn(),
  changeFolder: vi.fn(),
  refresh: vi.fn(),
})

test('a link that isn’t a Drive folder is turned away with what one looks like', async () => {
  const user = userEvent.setup()
  render(<DocumentsView docs={picking(() => false)} />)
  await user.type(screen.getByLabelText('Folder link'), 'https://example.com/my-docs')
  await user.click(screen.getByRole('button', { name: 'Show my folder' }))
  expect(screen.getByRole('alert').textContent).toContain('drive.google.com/drive/folders/')
})

test('a folder link is handed on to be shown', async () => {
  const user = userEvent.setup()
  const chooseFolder = vi.fn(() => true)
  render(<DocumentsView docs={picking(chooseFolder)} />)
  await user.type(screen.getByLabelText('Folder link'), 'https://drive.google.com/drive/folders/1AbC_def-GHIjklmnop')
  await user.click(screen.getByRole('button', { name: 'Show my folder' }))
  expect(chooseFolder).toHaveBeenCalledWith('https://drive.google.com/drive/folders/1AbC_def-GHIjklmnop')
})
