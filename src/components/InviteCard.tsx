// "Invite someone" on the Circle page: pick a suggested role, get a code and a link,
// and send it however you like (share sheet, copy, or your own email app).

import { type FormEvent, useState } from 'react'
import {
  type Invite,
  inviteEmailLink,
  inviteLink,
  inviteMessage,
  inviteStatus,
  inviteStatusText,
  inviteTextLink,
} from '../invites.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import {
  MAX_AGE,
  MEMBER_ROLES,
  type MemberRole,
  ROLE_LABELS,
  ageFromBirthYear,
  birthYearFromAge,
  cleanRoleName,
  parseAge,
  roleText,
} from '../members.ts'
import { RoleNameField } from './RoleNameField.tsx'

interface InviteCardProps {
  circleName: string
  onCreateInvite: (suggestedRole: MemberRole, suggestedBirthYear: number | null, suggestedRoleName: string | null) => Promise<Invite>
  sentInvites: Invite[] // newest first; updates live when someone answers
  onCancelInvite: (code: string) => Promise<void>
  // Only for whoever made the circle: may other grown-ups invite people too?
  whoInvites?: { othersCanInvite: boolean; onChange: (on: boolean) => void }
  onSendToEmail?: (invite: Invite, email: string) => Promise<void> // straight to their Hearth Inbox
}

const SENT_SHOWN = 5 // the latest few are enough

export function InviteCard({ circleName, onCreateInvite, sentInvites, onCancelInvite, whoInvites, onSendToEmail }: InviteCardProps) {
  const [role, setRole] = useState<MemberRole>('kid')
  const [age, setAge] = useState('') // typed age, or empty for not set
  const [roleName, setRoleName] = useState('') // only with Other
  const [invite, setInvite] = useState<Invite | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const typedAge = parseAge(age)
    if (role === 'kid' && age.trim() !== '' && typedAge === null) {
      setError(`Type an age as a whole number from 0 to ${MAX_AGE}, or leave it empty.`)
      return
    }
    setBusy(true)
    setError('')
    try {
      const kidAge = role === 'kid' ? typedAge : null // only a Kid invite carries an age
      setInvite(
        await onCreateInvite(role, kidAge === null ? null : birthYearFromAge(kidAge), role === 'other' ? cleanRoleName(roleName) : null),
      )
      setCopied(false)
    } catch {
      setError('Couldn’t make an invite. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  // Once someone answers the invite on screen, it's used up: hide its code and buttons.
  // (sentInvites updates live, so this happens without a reload.)
  // Once someone answers the invite on screen, hide its code and buttons (the live list says how it went).
  const answered = invite !== null && sentInvites.some((sent) => sent.code === invite.code && sent.answer !== null)
  const shownInvite = answered ? null : invite
  // Cancelling the invite on screen hides it too.
  async function cancel(code: string) {
    await onCancelInvite(code)
    if (invite?.code === code) setInvite(null)
  }
  const link = shownInvite ? inviteLink(shownInvite.code, window.location.origin) : ''
  // The phone's own share sheet (Messages, WhatsApp…), where the browser has one.
  const canShare = typeof navigator.share === 'function'

  return (
    <section data-tour="invite" className="card" aria-labelledby="invite-heading">
      <h2 id="invite-heading">Invite someone to {circleName}</h2>
      <p className="card-subtitle">They&rsquo;ll get a link and a code. They can change the role when they join.</p>
      {whoInvites && (
        <label className="checkbox-label capitals-switch">
          <input
            type="checkbox"
            checked={whoInvites.othersCanInvite}
            onChange={(event) => whoInvites.onChange(event.target.checked)}
          />
          Other grown-ups can invite people too
        </label>
      )}
      <form aria-label="New invite" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label htmlFor="invite-role">Suggested role</label>
        <select id="invite-role" value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
          {MEMBER_ROLES.map((option) => (
            <option key={option} value={option}>
              {ROLE_LABELS[option]}
            </option>
          ))}
        </select>
        {role === 'other' && <RoleNameField id="invite-role-name" value={roleName} onChange={setRoleName} />}
        {/* A Kid's age is set here by the inviter (only the birth year is saved, and it goes up by itself
            each January). Anyone else sets their own age, so there's no box for them. */}
        {role === 'kid' && (
          <>
            <label htmlFor="invite-age">Kid&rsquo;s age (optional)</label>
            <input
              id="invite-age"
              type="text"
              inputMode="numeric"
              value={age}
              placeholder="e.g. 12"
              aria-describedby="invite-age-hint"
              onChange={(event) => setAge(event.target.value)}
            />
          </>
        )}
        <div className="form-actions">
          <button type="submit" className="primary-button" disabled={busy}>
            {shownInvite ? 'New code' : 'Invite'}
          </button>
        </div>
        {role === 'kid' && (
          <p id="invite-age-hint" className="hint">
            They join as a Kid and can&rsquo;t change their age. Other people set their own age.
          </p>
        )}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>

      {shownInvite && (
        <div className="invite-result">
          <p className="invite-code" aria-label={`Invite code ${shownInvite.code}`}>
            {shownInvite.code}
          </p>
          <p className="hint">
            Works once, for one person, within 7 days. Suggested role: {roleText({ role: shownInvite.suggestedRole, roleName: shownInvite.suggestedRoleName })}
            {shownInvite.suggestedBirthYear !== null && `, age ${ageFromBirthYear(shownInvite.suggestedBirthYear)}`}.
          </p>
          <div className="form-actions invite-actions">
            {canShare && (
              <button
                type="button"
                className="primary-button"
                onClick={() =>
                  void navigator
                    .share({ title: `Join ${shownInvite.circleName} on Hearth`, text: inviteMessage(shownInvite, link), url: link })
                    .catch(() => {}) // closing the share sheet isn't an error
                }
              >
                Share
              </button>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() =>
                void navigator.clipboard.writeText(link).then(
                  () => setCopied(true),
                  () => setError('Couldn’t copy. Select the code above and copy it instead.'),
                )
              }
            >
              {copied ? 'Copied!' : 'Copy link'}
            </button>
            <a className="secondary-button" href={inviteEmailLink(shownInvite, link)}>
              Email
            </a>
            {/* Opens Messages with the invite written out; you choose the person by their phone number. */}
            <a className="secondary-button" href={inviteTextLink(shownInvite, link)}>
              Text
            </a>
          </div>
          {onSendToEmail && <SendToInbox key={shownInvite.code} invite={shownInvite} onSend={onSendToEmail} />}
        </div>
      )}

      {sentInvites.length > 0 && <SentInvites invites={sentInvites.slice(0, SENT_SHOWN)} onCancel={cancel} />}
    </section>
  )
}

// "Invites you sent": each code with where it stands, e.g. "AB34KQ · Kid · Accepted by Sam".
// A waiting invite has Cancel, which asks first; after that its link and code stop working.
function SentInvites({ invites, onCancel }: { invites: Invite[]; onCancel: (code: string) => Promise<void> }) {
  const [now] = useState(() => new Date()) // fixed while the page is open, so it renders the same each time
  const [asking, setAsking] = useState<string | null>(null) // code whose "Cancel?" popup is open
  const [error, setError] = useState('')
  return (
    <div className="sent-invites">
      <h3>Invites you sent</h3>
      <ul aria-label="Invites you sent">
        {invites.map((invite) => (
          <li key={invite.code}>
            <span className="sent-invite-code">{invite.code}</span>
            <span className="hint">{roleText({ role: invite.suggestedRole, roleName: invite.suggestedRoleName })}</span>
            <span className={`invite-status status-${inviteStatus(invite, now)}`}>{inviteStatusText(invite, now)}</span>
            {inviteStatus(invite, now) === 'waiting' && (
              <button
                type="button"
                className="remove-button"
                aria-label={`Cancel invite ${invite.code}`}
                onClick={() => setAsking(invite.code)}
              >
                Cancel
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {asking !== null && (
        <ConfirmDialog
          question={`Cancel invite ${asking}?`}
          detail="Its link and code will stop working. You can always make a new one."
          confirmLabel="Yes, cancel it"
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            const code = asking
            setAsking(null)
            setError('')
            onCancel(code).catch(() => setError('Couldn’t cancel it. Check your connection and try again.'))
          }}
        />
      )}
    </div>
  )
}

// "Already on Hearth? Send it to their Inbox": the invite appears in their Inbox if someone with
// that (verified) email has Hearth. Either way it says the same, so emails can't be used to find out who has an account.
function SendToInbox({ invite, onSend }: { invite: Invite; onSend: (invite: Invite, email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const typed = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return setError('Type their email address.')
    setError('')
    onSend(invite, typed).then(
      () => {
        setSentTo(typed)
        setEmail('')
      },
      () => setError('Couldn’t send it. Check your connection and try again.'),
    )
  }

  return (
    <form className="send-to-inbox" aria-label="Send to their Hearth Inbox" onSubmit={handleSubmit} noValidate>
      <label htmlFor="invite-email">Already on Hearth? Send it to their Inbox</label>
      <div className="entry-row">
        <input
          id="invite-email"
          type="email"
          value={email}
          autoComplete="off"
          placeholder="their email"
          onChange={(event) => setEmail(event.target.value)}
        />
        <button type="submit" className="secondary-button">
          Send
        </button>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {sentTo && (
        <p className="hint" role="status">
          Sent. If {sentTo} uses Hearth, it&rsquo;s in their Inbox now. If not, send the link another way.
        </p>
      )}
    </form>
  )
}
