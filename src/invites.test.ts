import { expect, test } from 'vitest'
import { cleanInviteCode, codeFromHash, inviteEmailLink, inviteLink, inviteStatusText, inviteTextLink, newInviteCode } from './invites.ts'

test('new codes are 6 easy-to-read characters', () => {
  for (let i = 0; i < 50; i++) expect(newInviteCode()).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{8}$/)
})

test('typed codes are tidied; impossible ones are refused', () => {
  expect(cleanInviteCode(' ab3 4kq ')).toBe('AB34KQ')
  expect(cleanInviteCode('AB-34KQ')).toBe('AB34KQ')
  expect(cleanInviteCode('AB34K')).toBeNull() // too short
  expect(cleanInviteCode('ab3k-4kq7')).toBe('AB3K4KQ7') // the new 8-letter codes
  expect(cleanInviteCode('AB3K4KQ')).toBeNull() // 7: neither old nor new
  expect(cleanInviteCode('AB340Q')).toBeNull() // 0 is never used
})

test('the link carries the code, and the code can be read back from it', () => {
  const link = inviteLink('AB34KQ', 'https://hearth-ashvika.web.app')
  expect(link).toBe('https://hearth-ashvika.web.app/#join=AB34KQ')
  expect(codeFromHash('#join=AB34KQ')).toBe('AB34KQ')
  expect(codeFromHash('#privacy')).toBeNull()
})

test('the email opens with a subject and the invite written out', () => {
  const email = inviteEmailLink({ circleName: 'Jain family', invitedByName: 'Ashvika', code: 'AB34KQ' }, 'https://x/#join=AB34KQ')
  expect(decodeURIComponent(email)).toContain('subject=Join Jain family on Hearth')
  expect(decodeURIComponent(email)).toContain('Ashvika invited you to join "Jain family"')
})

test('an invite’s status says who answered, or that it is still waiting or ran out', () => {
  const now = new Date('2026-11-08T12:00:00')
  const later = new Date('2026-11-10T12:00:00')
  expect(inviteStatusText({ answer: 'accepted', usedByName: 'Sam', expiresAt: later }, now)).toBe('Accepted by Sam')
  expect(inviteStatusText({ answer: 'declined', usedByName: null, expiresAt: later }, now)).toBe('Declined')
  expect(inviteStatusText({ answer: null, usedByName: null, expiresAt: later }, now)).toBe('Waiting for an answer')
  expect(inviteStatusText({ answer: null, usedByName: null, expiresAt: now }, later)).toBe('Ran out unused')
})

test('a text-message invite opens Messages with the invite written out', () => {
  const link = inviteTextLink({ circleName: 'Jain family', invitedByName: 'Mom', code: 'AB34KQ' }, 'https://hearth-ashvika.web.app/#join=AB34KQ')
  expect(link.startsWith('sms:?&body=')).toBe(true)
  expect(decodeURIComponent(link)).toContain('AB34KQ')
})
