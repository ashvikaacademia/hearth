// Opened from an invite link (or a typed code): "Join Jain family?", with your role to pick,
// then Accept or Decline.

import { useEffect, useState } from 'react'
import { acceptInvite, declineInvite, findInvite, myCircleIds } from '../cloudInvites.ts'
import type { Account } from '../hearth.ts'
import type { Invite } from '../invites.ts'
import { loadMyBirthYear } from '../cloudCircle.ts'
import { MAX_AGE, MEMBER_ROLES, type MemberRole, ROLE_LABELS, ageFromBirthYear, birthYearFromAge, cleanRoleName, parseAge } from '../members.ts'
import { RoleNameField } from './RoleNameField.tsx'
import { SiteFooter } from './SiteFooter.tsx'
import { Twin } from './Twin.tsx'

interface JoinCircleScreenProps {
  code: string
  account: Account
  onDone: () => void // back into Hearth (after joining, or declining)
}

type Lookup =
  | { state: 'loading' }
  | { state: 'missing' } // no such code
  | { state: 'expired'; invite: Invite }
  | { state: 'used'; invite: Invite } // someone already accepted or declined it
  | { state: 'alreadyIn'; invite: Invite }
  | { state: 'ready'; invite: Invite }
  | { state: 'failed' }

export function JoinCircleScreen({ code, account, onDone }: JoinCircleScreenProps) {
  const uid = account.user.uid
  const [lookup, setLookup] = useState<Lookup>({ state: 'loading' })
  const [role, setRole] = useState<MemberRole | null>(null) // null = still the suggested one
  const [age, setAge] = useState('') // my own age, optional (not asked on a Kid invite)
  const [roleName, setRoleName] = useState<string | null>(null) // null = still the suggested one
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  // Look the code up once, and check whether I'm already in that circle.
  useEffect(() => {
    let cancelled = false
    Promise.all([findInvite(code), myCircleIds(uid)])
      .then(([invite, circleIds]) => {
        if (cancelled) return
        if (invite === null) setLookup({ state: 'missing' })
        else if (circleIds.includes(invite.circleId)) setLookup({ state: 'alreadyIn', invite })
        else if (invite.usedBy !== null) setLookup({ state: 'used', invite })
        else if (invite.expiresAt.getTime() < Date.now()) setLookup({ state: 'expired', invite })
        else setLookup({ state: 'ready', invite })
      })
      .catch(() => {
        if (!cancelled) setLookup({ state: 'failed' })
      })
    return () => {
      cancelled = true
    }
  }, [code, uid])

  // My age from my Profile fills the box in, so I don't type it for every circle.
  useEffect(() => {
    let cancelled = false
    loadMyBirthYear(uid)
      .then((birthYear) => {
        if (!cancelled && birthYear !== null) setAge((typed) => (typed === '' ? String(ageFromBirthYear(birthYear)) : typed))
      })
      .catch(() => {}) // no Profile age: the box just stays empty
    return () => {
      cancelled = true
    }
  }, [uid])

  const myName = account.user.displayName ?? account.user.email ?? 'Someone'

  async function accept(invite: Invite) {
    const myAge = parseAge(age)
    if (invite.suggestedRole !== 'kid' && age.trim() !== '' && myAge === null) {
      setError(`Type your age as a whole number from 0 to ${MAX_AGE}, or leave it empty.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const chosen = role ?? invite.suggestedRole
      await acceptInvite(
        uid,
        myName,
        chosen,
        myAge === null ? null : birthYearFromAge(myAge),
        invite,
        chosen === 'other' ? cleanRoleName(roleName ?? invite.suggestedRoleName ?? '') : null,
      )
      onDone()
    } catch {
      setError('Couldn’t join. The invite may have run out or been used, or its circle was removed; ask for a new one.')
      setBusy(false)
    }
  }

  // Declining uses the invite up too, so the same link can't be opened again later to join.
  async function decline(invite: Invite) {
    setBusy(true)
    setError('')
    try {
      await declineInvite(uid, invite)
      onDone()
    } catch {
      setError('Couldn’t decline. Check your connection and try again.')
      setBusy(false)
    }
  }

  return (
    <div className="auth-shell">
      <main className="auth-column">
        <Twin holding="cookie" caption="Twin, someone wants you in!" size={110} animated />
        <section className="card auth-card join-card" aria-live="polite">
          {lookup.state === 'loading' && <p className="empty-state">Checking your invite…</p>}
          {lookup.state === 'failed' && (
            <p className="field-error" role="alert">
              Couldn’t check the invite. Check your connection and reload the page.
            </p>
          )}
          {lookup.state === 'missing' && (
            <p className="empty-state">That invite doesn’t work. The code may be mistyped, the invite cancelled, or its circle removed. Check it, or ask for a new one.</p>
          )}
          {lookup.state === 'expired' && (
            <p className="empty-state">
              This invite to {lookup.invite.circleName} has run out. Ask {lookup.invite.invitedByName} for a new one.
            </p>
          )}
          {lookup.state === 'used' && (
            <p className="empty-state">
              This invite to {lookup.invite.circleName} has already been used. Ask {lookup.invite.invitedByName} for a new
              one.
            </p>
          )}
          {lookup.state === 'alreadyIn' && (
            <p className="empty-state">You’re already in {lookup.invite.circleName}.</p>
          )}
          {lookup.state === 'ready' && (
            <>
              <h1 className="auth-heading">Join {lookup.invite.circleName}?</h1>
              <p className="card-subtitle">{lookup.invite.invitedByName} invited you.</p>
              {lookup.invite.suggestedRole === 'kid' ? (
                // A Kid invite: the role and age come from the inviter and can't be changed here.
                <p className="hint">
                  You&rsquo;ll join as a Kid
                  {lookup.invite.suggestedBirthYear !== null &&
                    `, age ${ageFromBirthYear(lookup.invite.suggestedBirthYear)} (set by ${lookup.invite.invitedByName})`}
                  .
                </p>
              ) : (
                <>
                  <label htmlFor="join-role">Your role</label>
                  <select
                    id="join-role"
                    value={role ?? lookup.invite.suggestedRole}
                    onChange={(event) => setRole(event.target.value as MemberRole)}
                  >
                    {MEMBER_ROLES.map((option) => (
                      <option key={option} value={option}>
                        {ROLE_LABELS[option]}
                        {option === lookup.invite.suggestedRole ? ' (suggested)' : ''}
                      </option>
                    ))}
                  </select>
                  {(role ?? lookup.invite.suggestedRole) === 'other' && (
                    <RoleNameField
                      id="join-role-name"
                      value={roleName ?? lookup.invite.suggestedRoleName ?? ''}
                      onChange={setRoleName}
                    />
                  )}
                  <label htmlFor="join-age">Your age (optional)</label>
                  <input
                    id="join-age"
                    type="text"
                    inputMode="numeric"
                    value={age}
                    placeholder="e.g. 34"
                    onChange={(event) => {
                      setAge(event.target.value)
                      setError('')
                    }}
                  />
                  <p className="hint">Only you can change it. Under 18 counts as a kid in Hearth.</p>
                </>
              )}
              {error && (
                <p className="field-error" role="alert">
                  {error}
                </p>
              )}
              <button
                type="button"
                className="primary-button full-width auth-submit"
                disabled={busy}
                onClick={() => void accept(lookup.invite)}
              >
                Accept
              </button>
              <button
                type="button"
                className="secondary-button full-width"
                disabled={busy}
                onClick={() => void decline(lookup.invite)}
              >
                Decline
              </button>
            </>
          )}
          {lookup.state !== 'ready' && lookup.state !== 'loading' && (
            <button type="button" className="secondary-button full-width" onClick={onDone}>
              Go to Hearth
            </button>
          )}
        </section>
      </main>
      <footer>
        <SiteFooter />
      </footer>
    </div>
  )
}
