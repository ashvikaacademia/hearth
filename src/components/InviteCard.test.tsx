import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import type { Invite } from '../invites.ts'
import { InviteCard } from './InviteCard.tsx'

afterEach(cleanup)

const noCancel = () => Promise.resolve()

const fresh: Invite = {
  code: 'AB34KQ',
  circleId: 'c1',
  circleName: 'friends',
  suggestedRole: 'friend',
  suggestedRoleName: null,
  suggestedBirthYear: null,
  createdBy: 'ashvika',
  invitedByName: 'Ashvika',
  expiresAt: new Date(Date.now() + 86_400_000),
  usedBy: null,
  usedByName: null,
  answer: null,
}

test('an invite’s code vanishes once it is answered, and a decline shows no name', async () => {
  const create = () => Promise.resolve(fresh)
  const { rerender } = render(<InviteCard circleName="friends" onCreateInvite={create} sentInvites={[]} onCancelInvite={noCancel} />)
  await userEvent.setup().click(screen.getByRole('button', { name: 'Invite' }))
  expect(await screen.findByLabelText('Invite code AB34KQ')).toBeTruthy()

  // The live list reports it declined: the code and its buttons go, and the list just says "Declined".
  const declined = { ...fresh, usedBy: 'jake', answer: 'declined' as const }
  rerender(<InviteCard circleName="friends" onCreateInvite={create} sentInvites={[declined]} onCancelInvite={noCancel} />)
  expect(screen.queryByLabelText('Invite code AB34KQ')).toBeNull()
  expect(screen.getByRole('button', { name: 'Invite' })).toBeTruthy()
  expect(screen.getByRole('list', { name: 'Invites you sent' }).textContent).toContain('Declined')
  expect(screen.getByRole('list', { name: 'Invites you sent' }).textContent).not.toContain('jake')
})

test('whoever made the circle can switch off other grown-ups inviting; others never see the switch', async () => {
  const onChange = vi.fn()
  const create = () => Promise.resolve(fresh)
  render(
    <InviteCard
      circleName="friends"
      onCreateInvite={create}
      sentInvites={[]}
      onCancelInvite={noCancel}
      whoInvites={{ othersCanInvite: true, onChange }}
    />,
  )
  await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Other grown-ups can invite people too' }))
  expect(onChange).toHaveBeenCalledWith(false)
  cleanup()

  render(<InviteCard circleName="friends" onCreateInvite={create} sentInvites={[]} onCancelInvite={noCancel} />)
  expect(screen.queryByRole('checkbox', { name: /can invite/ })).toBeNull()
})

test('a waiting invite can be cancelled, after a “can’t be undone”-style check; then its code goes', async () => {
  const user = userEvent.setup()
  const onCancelInvite = vi.fn(() => Promise.resolve())
  const create = () => Promise.resolve(fresh)
  render(<InviteCard circleName="friends" onCreateInvite={create} sentInvites={[fresh]} onCancelInvite={onCancelInvite} />)
  await user.click(screen.getByRole('button', { name: 'Invite' }))
  expect(await screen.findByLabelText('Invite code AB34KQ')).toBeTruthy()

  await user.click(screen.getByRole('button', { name: 'Cancel invite AB34KQ' }))
  await user.click(screen.getByRole('button', { name: 'Yes, cancel it' }))
  expect(onCancelInvite).toHaveBeenCalledWith('AB34KQ')
  expect(screen.queryByLabelText('Invite code AB34KQ')).toBeNull()
})

test('a new invite can be sent to someone’s Hearth Inbox by email, and it never says whether they have Hearth', async () => {
  const user = userEvent.setup()
  const onSendToEmail = vi.fn(() => Promise.resolve())
  render(
    <InviteCard circleName="friends" onCreateInvite={() => Promise.resolve(fresh)} sentInvites={[]} onCancelInvite={noCancel} onSendToEmail={onSendToEmail} />,
  )
  await user.click(screen.getByRole('button', { name: 'Invite' }))
  const box = await screen.findByLabelText('Already on Hearth? Send it to their Inbox')
  await user.type(box, 'not-an-email')
  await user.click(screen.getByRole('button', { name: 'Send' }))
  expect(screen.getByRole('alert').textContent).toBe('Type their email address.')
  await user.clear(box)
  await user.type(box, 'Sam@Example.com')
  await user.click(screen.getByRole('button', { name: 'Send' }))
  expect(onSendToEmail).toHaveBeenCalledWith(fresh, 'Sam@Example.com')
  expect(await screen.findByText(/If Sam@Example.com uses Hearth, it’s in their Inbox now. If not, send the link another way./)).toBeTruthy()
})
