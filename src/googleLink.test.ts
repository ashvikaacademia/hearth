import { beforeEach, describe, expect, it, vi } from 'vitest'

// No real database or server: one account (Ava) has a Google link, the other (Ben) has none.
vi.mock('./firebase.ts', () => ({ db: {} }))
vi.mock('./hearthServer.ts', () => ({
  hearthServerSetUp: true,
  askHearthServer: vi.fn(async () => ({ status: 200, answer: { accessToken: 'ava-fresh-key', expiresIn: 3600 } })),
}))
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async (path: string) => ({ data: () => (path.startsWith('users/ava/') ? { sealed: 'v1.locked' } : undefined) }),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  serverTimestamp: () => 'now',
}))

const { googleLink } = await import('./googleLink.ts')

describe('the cached Google key belongs to one account', () => {
  beforeEach(() => sessionStorage.clear())

  it('whoever signs in next on the same tab never gets the last person’s key', async () => {
    const drive = googleLink('googleDrive', 'drive.metadata.readonly')
    expect(await drive.key('ava')).toBe('ava-fresh-key') // Ava's key, now cached in this tab
    expect(await drive.key('ava')).toBe('ava-fresh-key')
    expect(await drive.key('ben')).toBeNull() // Ben never linked Drive: nothing, not Ava's key
  })
})
