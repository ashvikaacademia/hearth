// The Circle page: who is in it, and opening a kid's page (view only).
// In the in-browser demo you add made-up people; signed in, you create and switch real circles.

import { type FormEvent, useState } from 'react'
import type { CircleControls, CircleSummary, ConfirmLink } from '../hearth.ts'
import {
  MAX_NAME_LENGTH,
  MEMBER_ROLES,
  type Member,
  type MemberRole,
  OWNER_ID,
  MAX_AGE,
  ROLE_LABELS,
  ageFromBirthYear,
  birthYearFromAge,
  canSetAgeOf,
  canViewPageOf,
  createMember,
  isAdult,
  cleanRoleName,
  parseAge,
  roleText,
  whyCantLeave,
  whyCantRemove,
} from '../members.ts'
import { ConfirmDialog } from './ConfirmDialog.tsx'
import { EmailLinkDialog } from './EmailLinkDialog.tsx'
import { RoleNameField } from './RoleNameField.tsx'
import { cleanInviteCode } from '../invites.ts'
import { InviteCard } from './InviteCard.tsx'
import { TwinAvatar } from './TwinAvatar.tsx'

interface CircleViewProps {
  me: Member
  members: Member[]
  controls: CircleControls
  canOpenPage: (memberId: string) => boolean // false when that person's data can't be shown yet
  onOpenPage: (memberId: string) => void
}

export function CircleView({ me, members, controls, canOpenPage, onOpenPage }: CircleViewProps) {
  const owner = members.find((member) => member.id === OWNER_ID)

  // Signed in, but not in any circle yet: create one, or join with a code someone gave you.
  if (controls.kind === 'cloud' && controls.currentId === null) {
    return (
      <>
        <CreateCircleCard first onCreate={controls.createCircle} />
        <JoinWithCodeCard />
        <PastCirclesCard pastCircles={controls.pastCircles} onView={controls.switchCircle} />
      </>
    )
  }
  const circleName =
    controls.kind === 'cloud'
      ? [...controls.circles, ...controls.pastCircles].find((c) => c.id === controls.currentId)?.name
      : undefined

  return (
    <>
      {/* Back from the emailed link: one last question, for the circle it was about. */}
      {controls.kind === 'cloud' &&
        controls.confirmLink !== null &&
        ('error' in controls.confirmLink || controls.confirmLink.circleId === controls.currentId) && (
          <ConfirmLinkPrompt
            link={controls.confirmLink}
            onRemove={controls.endCircle}
            onLeave={controls.leaveCircle}
            onDone={controls.clearConfirmLink}
          />
        )}
      <section data-tour="circle" className="card" aria-labelledby="circle-heading">
        <h2 id="circle-heading">{circleName ?? 'Your circle'}</h2>
        <p className="card-subtitle">Everyone here shares chores. Each person keeps their own money and day log.</p>
        <ul className="timeline" aria-label="Circle members">
          {members.map((member) => (
            <li key={member.id} className="timeline-item member-item">
              <TwinAvatar avatar={member.avatar} size={36} />
              <div className="timeline-body">
                <span className="timeline-text">
                  {member.name}
                  {member.id === me.id && ' (you)'}
                </span>
                <span className="timeline-time">
                  {roleText(member)}
                  {member.birthYear && ` · ${ageFromBirthYear(member.birthYear)}`}
                </span>
              </div>
              {/* Whoever made the circle can fix someone's role, e.g. a kid who joined as Parent. */}
              {controls.kind === 'cloud' && !controls.ended && controls.createdByMe && member.id !== me.id && (
                <RoleEditor member={member} onSave={(role, roleName) => controls.setMemberRole(member.id, role, roleName)} />
              )}
              {/* A grown-up sets a Kid's age here. Your own age lives in your Profile. */}
              {controls.kind === 'cloud' && !controls.ended && member.id !== me.id && canSetAgeOf(me, member) && (
                <AgeEditor member={member} onSave={(birthYear) => controls.setMemberBirthYear(member.id, birthYear)} />
              )}
              {/* Grown-ups can remove others, except whoever made the circle. Kids never see this. */}
              {controls.kind === 'cloud' &&
                !controls.ended &&
                isAdult(me) &&
                member.id !== me.id &&
                member.id !== controls.creatorId && (
                <RemoveMemberButton
                  member={member}
                  circleName={circleName ?? 'this circle'}
                  whyNot={whyCantRemove(me, member, members, controls.creatorId)}
                  onRemove={() => controls.removeMember(member.id)}
                />
              )}
              {/* Under 13: a grown-up can let them hide their day log anyway. */}
              {controls.kind === 'cloud' &&
                !controls.ended &&
                isAdult(me) &&
                member.id !== me.id &&
                !isAdult(member) &&
                (member.birthYear ? ageFromBirthYear(member.birthYear) < 13 : true) && (
                  <button
                    type="button"
                    className="remove-button"
                    aria-pressed={member.privacyGranted === true}
                    aria-label={`${member.name} can hide their day log`}
                    onClick={() => void controls.setPrivacyGranted(member.id, !member.privacyGranted)}
                  >
                    {member.privacyGranted ? 'Can hide day log' : 'Can’t hide day log'}
                  </button>
                )}
              {/* A grown-up views a kid's page; anyone views a grown-up's page, if they share it. Kids don't view kids. */}
              {(controls.kind === 'cloud'
                ? member.id !== me.id && (isAdult(member) || isAdult(me))
                : canViewPageOf(me, member)) &&
                canOpenPage(member.id) && (
                <button
                  type="button"
                  className="remove-button"
                  aria-label={`View ${member.name}'s page`}
                  onClick={() => onOpenPage(member.id)}
                >
                  View page
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* A removed circle: kept as history, with a way to take it off my list. */}
      {controls.kind === 'cloud' && controls.ended && (
        <>
          <EndedCircleCard
            circleName={circleName ?? 'This circle'}
            ended={controls.ended}
            onBack={controls.circles.length > 0 ? () => controls.switchCircle(controls.circles[0].id) : undefined}
            onForget={controls.forgetPastCircle}
          />
          <PastCirclesCard
            pastCircles={controls.pastCircles.filter((c) => c.id !== controls.currentId)}
            onView={controls.switchCircle}
          />
        </>
      )}

      {controls.kind === 'cloud' && !controls.ended && (
        <>
          {/* Kids can't invite. Other grown-ups can, unless whoever made the circle turned that off. */}
          {isAdult(me) && (controls.createdByMe || controls.othersCanInvite) && (
            <InviteCard
              circleName={circleName ?? 'your circle'}
              onCreateInvite={controls.createInvite}
              sentInvites={controls.sentInvites}
              onCancelInvite={controls.cancelInvite}
              onSendToEmail={controls.sendInviteToEmail}
              whoInvites={
                controls.createdByMe
                  ? { othersCanInvite: controls.othersCanInvite, onChange: controls.setOthersCanInvite }
                  : undefined
              }
            />
          )}
          {isAdult(me) && !controls.createdByMe && !controls.othersCanInvite && (
            <section className="card">
              <p className="empty-state">
                Only {controls.creatorName} can invite people to {circleName ?? 'this circle'}.
              </p>
            </section>
          )}
          <CreateCircleCard first={false} onCreate={controls.createCircle} />
          <JoinWithCodeCard />
          {/* Kids can't leave, so they don't see this. */}
          {isAdult(me) && (
            <LeaveCircleCard
              circleName={circleName ?? 'this circle'}
              whyNot={whyCantLeave(me, members)}
              onEmailLink={() => controls.emailConfirmLink('leave')}
            />
          )}
          {/* Whoever made the circle turns the shared money book on or off; everyone sees which. */}
          <section className="card" aria-labelledby="shared-setting-heading">
            <h2 id="shared-setting-heading">Shared money</h2>
            {controls.createdByMe ? (
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={controls.sharedBook}
                  onChange={(event) => controls.setSharedBook(event.target.checked)}
                />
                A shared money book for {circleName ?? 'this circle'} (on the Money page)
              </label>
            ) : (
              <p className="hint">
                {controls.sharedBook
                  ? 'This circle has a shared money book, on the Money page.'
                  : `No shared money book. ${controls.creatorName} can turn one on.`}
              </p>
            )}
          </section>
          {/* Whoever made the circle can hand it to another grown-up, e.g. before leaving. */}
          {controls.createdByMe && (
            <HandOverCard
              circleName={circleName ?? 'this circle'}
              grownUps={members.filter((member) => member.id !== me.id && isAdult(member))}
              onHandOver={controls.handOver}
            />
          )}
          {/* Only whoever made the circle can remove it. */}
          {controls.createdByMe && (
            <RemoveCircleCard circleName={circleName ?? 'this circle'} onEmailLink={() => controls.emailConfirmLink('remove')} />
          )}
          <PastCirclesCard pastCircles={controls.pastCircles} onView={controls.switchCircle} />
        </>
      )}

      {/* In the demo, the owner adds made-up people to try things out. */}
      {controls.kind === 'local' && me.id === OWNER_ID && owner && (
        <>
          <OwnerNameCard name={owner.name} onRename={controls.renameOwner} />
          <AddMemberCard onAdd={controls.addMember} />
        </>
      )}
    </>
  )
}

function OwnerNameCard({ name, onRename }: { name: string; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(name)
  const [saved, setSaved] = useState(false)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (draft.trim() === '') return
    onRename(draft.trim().slice(0, MAX_NAME_LENGTH))
    setSaved(true)
  }

  return (
    <section className="card" aria-labelledby="your-name-heading">
      <h2 id="your-name-heading">Your name</h2>
      <p className="card-subtitle">Shown to others, e.g. &ldquo;Mom owes you $5&rdquo;.</p>
      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="owner-name" className="visually-hidden">
          Your name
        </label>
        <div className="entry-row">
          <input
            id="owner-name"
            type="text"
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            onChange={(event) => {
              setDraft(event.target.value)
              setSaved(false)
            }}
          />
          <button type="submit" className="primary-button">
            Save
          </button>
        </div>
        {saved && (
          <p className="hint" role="status">
            Saved.
          </p>
        )}
      </form>
    </section>
  )
}

function AddMemberCard({ onAdd }: { onAdd: (member: Member) => void }) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<MemberRole>('kid')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') {
      setError('Type their name first.')
      return
    }
    onAdd(createMember(name, role))
    setName('')
    setError('')
  }

  return (
    <section className="card" aria-labelledby="add-member-heading">
      <h2 id="add-member-heading">Add someone</h2>
      <form aria-label="New circle member" onSubmit={handleSubmit} noValidate>
        <div className="field-row">
          <div className="field">
            <label htmlFor="member-name">Name</label>
            <input
              id="member-name"
              type="text"
              value={name}
              maxLength={MAX_NAME_LENGTH}
              placeholder="e.g. Sam"
              autoComplete="off"
              aria-invalid={error !== ''}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="field field-fixed">
            <label htmlFor="member-role">Role</label>
            <select id="member-role" value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
              {MEMBER_ROLES.map((option) => (
                <option key={option} value={option}>
                  {ROLE_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          <button type="submit" className="primary-button">
            Add to circle
          </button>
        </div>
      </form>
    </section>
  )
}

// "Create a circle": the first one (family, say), or another (partner, friends).
function CreateCircleCard({
  first,
  onCreate,
}: {
  first: boolean
  onCreate: (name: string, myRole: MemberRole, myRoleName: string | null) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [role, setRole] = useState<MemberRole>('parent') // my role in the new circle
  const [roleName, setRoleName] = useState('') // only with Other
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') {
      setError('Give your circle a name, like "Jain family".')
      return
    }
    setBusy(true)
    try {
      await onCreate(name.trim().slice(0, MAX_NAME_LENGTH), role, role === 'other' ? cleanRoleName(roleName) : null)
      setName('')
      setError('')
    } catch {
      setError('Couldn’t create the circle. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card" aria-labelledby="create-circle-heading">
      <h2 id="create-circle-heading">{first ? 'Create your circle' : 'Create another circle'}</h2>
      <p className="card-subtitle">
        {first
          ? 'A circle is the people you share chores with: your family, a partner, roommates.'
          : 'You can be in more than one, like your family and you and your partner.'}
      </p>
      <form aria-label="New circle" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <label htmlFor="circle-name">Circle name</label>
        <div className="entry-row">
          <input
            id="circle-name"
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            placeholder="e.g. Jain family"
            autoComplete="off"
            aria-invalid={error !== ''}
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" className="primary-button" disabled={busy}>
            Create
          </button>
        </div>
        <label htmlFor="circle-role">Your role in it</label>
        <select id="circle-role" value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
          {MEMBER_ROLES.map((option) => (
            <option key={option} value={option}>
              {ROLE_LABELS[option]}
            </option>
          ))}
        </select>
        {role === 'other' && <RoleNameField id="circle-role-name" value={roleName} onChange={setRoleName} />}
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}

// "Have a code?": for an invite someone read out or texted, instead of a link.
function JoinWithCodeCard() {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const code = cleanInviteCode(typed)
    if (code === null) {
      setError('A code is 8 letters and numbers, like AB3K4KQ7.')
      return
    }
    window.location.hash = `join=${code}` // opens the invite, same as following the link
  }

  return (
    <section className="card" aria-labelledby="join-code-heading">
      <h2 id="join-code-heading">Have a code?</h2>
      <form aria-label="Join with a code" onSubmit={handleSubmit} noValidate>
        <label htmlFor="join-code">Invite code</label>
        <div className="entry-row">
          <input
            id="join-code"
            type="text"
            value={typed}
            placeholder="e.g. AB3K4KQ7"
            autoComplete="off"
            autoCapitalize="characters"
            aria-invalid={error !== ''}
            onChange={(event) => {
              setTyped(event.target.value)
              setError('')
            }}
          />
          <button type="submit" className="primary-button">
            Join
          </button>
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  )
}

// "Age" on a member's row: type their age (or clear it). Only the birth year is saved.
function AgeEditor({ member, onSave }: { member: Member; onSave: (birthYear: number | null) => void }) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(member.birthYear ? String(ageFromBirthYear(member.birthYear)) : '')
  const [error, setError] = useState('')

  if (!open) {
    return (
      <button type="button" className="remove-button" aria-label={`Set ${member.name}'s age`} onClick={() => setOpen(true)}>
        Age
      </button>
    )
  }

  function save(event: FormEvent) {
    event.preventDefault()
    const age = parseAge(draft)
    if (draft.trim() !== '' && age === null) {
      setError(`Type a whole number from 0 to ${MAX_AGE}, or clear it.`)
      return
    }
    onSave(age === null ? null : birthYearFromAge(age))
    setOpen(false)
  }

  return (
    <form className="age-editor" aria-label={`${member.name}'s age`} onSubmit={save} noValidate>
      <label htmlFor={`age-${member.id}`}>Age</label>
      <input
        id={`age-${member.id}`}
        type="text"
        inputMode="numeric"
        value={draft}
        placeholder="e.g. 12"
        onChange={(event) => {
          setDraft(event.target.value)
          setError('')
        }}
      />
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="remove-button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="submit" className="primary-button">
          Save
        </button>
      </div>
    </form>
  )
}

// "Remove" on someone's row: asks first in a popup; if they can't be removed, says why instead.
function RemoveMemberButton({
  member,
  circleName,
  whyNot,
  onRemove,
}: {
  member: Member
  circleName: string
  whyNot: string | null
  onRemove: () => Promise<void>
}) {
  const [asking, setAsking] = useState(false)
  const [message, setMessage] = useState('')
  return (
    <>
      <button
        type="button"
        className="remove-button"
        aria-label={`Remove ${member.name} from ${circleName}`}
        onClick={() => (whyNot ? setMessage(whyNot) : setAsking(true))}
      >
        Remove
      </button>
      {message && (
        <p className="field-error member-message" role="alert">
          {message}
        </p>
      )}
      {asking && (
        <ConfirmDialog
          question={`Remove ${member.name} from ${circleName}?`}
          detail="They’ll lose this circle’s chores. Their own money and day log stay theirs."
          confirmLabel="Yes, remove"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false)
            onRemove().catch(() => setMessage('Couldn’t remove them. Check your connection and try again.'))
          }}
        />
      )}
    </>
  )
}

// "Leave circle": for grown-ups. The last grown-up can't leave while kids are in it.
function LeaveCircleCard({
  circleName,
  whyNot,
  onEmailLink,
}: {
  circleName: string
  whyNot: string | null
  onEmailLink: () => Promise<string>
}) {
  const [step, setStep] = useState<'idle' | 'typeName' | 'email'>('idle')
  return (
    <section className="card" aria-labelledby="leave-heading">
      <h2 id="leave-heading">Leave {circleName}</h2>
      {whyNot ? (
        <p className="hint">{whyNot}</p>
      ) : (
        <>
          <p className="card-subtitle">You&rsquo;ll stop seeing its people and chores. Your own money and day log stay yours.</p>
          <button type="button" className="secondary-button" onClick={() => setStep('typeName')}>
            Leave circle
          </button>
        </>
      )}
      {step === 'typeName' && (
        <ConfirmDialog
          question={`Leave ${circleName}?`}
          detail="To come back, someone will need to invite you again."
          confirmLabel="Next"
          typeToConfirm={circleName}
          onCancel={() => setStep('idle')}
          onConfirm={() => setStep('email')}
        />
      )}
      {step === 'email' && <EmailLinkDialog onSend={onEmailLink} onClose={() => setStep('idle')} />}
    </section>
  )
}

// Whoever made the circle can remove it for everyone. Two checks first: type its name, then
// click a link emailed to you. It then vanishes for everyone and moves to Past circles.
function RemoveCircleCard({ circleName, onEmailLink }: { circleName: string; onEmailLink: () => Promise<string> }) {
  const [step, setStep] = useState<'idle' | 'typeName' | 'email'>('idle')
  return (
    <section className="card" aria-labelledby="remove-circle-heading">
      <h2 id="remove-circle-heading">Remove {circleName}</h2>
      <p className="card-subtitle">
        For everyone in it: it leaves their circle list. Its chores are kept under Past circles to look back on. Everyone&rsquo;s
        own money and day log stay theirs.
      </p>
      <button type="button" className="danger-button" onClick={() => setStep('typeName')}>
        Remove circle
      </button>
      {step === 'typeName' && (
        <ConfirmDialog
          question={`Remove ${circleName} for everyone?`}
          detail="This can’t be undone. Everyone in it gets a note in their Inbox."
          confirmLabel="Next"
          typeToConfirm={circleName}
          onCancel={() => setStep('idle')}
          onConfirm={() => setStep('email')}
        />
      )}
      {step === 'email' && <EmailLinkDialog onSend={onEmailLink} onClose={() => setStep('idle')} />}
    </section>
  )
}

// Opened from the emailed link: signed in again, so ask one last time (or say why the link didn't work).
function ConfirmLinkPrompt({
  link,
  onRemove,
  onLeave,
  onDone,
}: {
  link: NonNullable<ConfirmLink>
  onRemove: () => Promise<void>
  onLeave: () => Promise<void>
  onDone: () => void
}) {
  const [error, setError] = useState('')
  if ('error' in link || error) {
    return (
      <section className="card" role="alert">
        <p className="field-error">{'error' in link ? link.error : error}</p>
        <button type="button" className="secondary-button" onClick={onDone}>
          OK
        </button>
      </section>
    )
  }
  const removing = link.action === 'remove'
  return (
    <ConfirmDialog
      question={removing ? `Signed in again ✓ Remove ${link.circleName} for everyone?` : `Signed in again ✓ Leave ${link.circleName}?`}
      detail={
        removing
          ? 'This can’t be undone. Everyone in it gets a note in their Inbox.'
          : 'To come back, someone will need to invite you again.'
      }
      confirmLabel={removing ? 'Remove circle' : 'Leave circle'}
      onCancel={onDone}
      onConfirm={() => {
        ;(removing ? onRemove() : onLeave()).then(onDone, () =>
          setError(
            removing
              ? 'Couldn’t remove the circle. More than 5 minutes may have passed since the link; ask for a new one.'
              : 'Couldn’t leave. More than 5 minutes may have passed since the link; ask for a new one.',
          ),
        )
      }}
    />
  )
}

// Shown while looking at a removed circle: who removed it and when.
function EndedCircleCard({
  circleName,
  ended,
  onBack,
  onForget,
}: {
  circleName: string
  ended: { at: Date; byName: string }
  onBack?: () => void // back to my current circles, if I have any
  onForget: () => Promise<void>
}) {
  const [error, setError] = useState('')
  const day = ended.at.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  return (
    <section className="card ended-circle" aria-labelledby="ended-heading">
      <h2 id="ended-heading">This circle was removed</h2>
      <p className="card-subtitle">
        {ended.byName} removed {circleName} on {day}. Its chores are kept as history on the Chores page; nothing new can be
        added.
      </p>
      <div className="account-actions">
        {onBack && (
          <button type="button" className="primary-button" onClick={onBack}>
            Back to my circles
          </button>
        )}
        <button
          type="button"
          className="secondary-button"
          onClick={() => onForget().catch(() => setError('Couldn’t update your list. Check your connection and try again.'))}
        >
          Forget it for good
        </button>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

// Removed circles, so their chore history is one tap away.
function PastCirclesCard({ pastCircles, onView }: { pastCircles: CircleSummary[]; onView: (circleId: string) => void }) {
  if (pastCircles.length === 0) return null
  return (
    <section className="card" aria-labelledby="past-circles-heading">
      <h2 id="past-circles-heading">Past circles</h2>
      <p className="card-subtitle">Circles that were removed. Their chores are kept to look back on.</p>
      <ul className="timeline">
        {pastCircles.map((circle) => (
          <li key={circle.id} className="timeline-item">
            <div className="timeline-body">
              <span className="timeline-text">{circle.name}</span>
            </div>
            <button type="button" className="remove-button" aria-label={`View ${circle.name}`} onClick={() => onView(circle.id)}>
              View
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Hand the circle to another grown-up: they then decide who can invite, and can remove it.
function HandOverCard({
  circleName,
  grownUps,
  onHandOver,
}: {
  circleName: string
  grownUps: Member[]
  onHandOver: (toId: string) => Promise<void>
}) {
  const [toId, setToId] = useState(grownUps[0]?.id ?? '')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const to = grownUps.find((member) => member.id === toId) ?? grownUps[0]
  return (
    <section className="card" aria-labelledby="hand-over-heading">
      <h2 id="hand-over-heading">Hand over {circleName}</h2>
      <p className="card-subtitle">
        Give another grown-up your say: who can invite, and removing the circle. Handy before you leave it.
      </p>
      {to === undefined ? (
        <p className="hint">Only to a grown-up in the circle. Invite one first.</p>
      ) : (
        <div className="entry-row">
          <select aria-label="Hand over to" value={to.id} onChange={(event) => setToId(event.target.value)}>
            {grownUps.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name}
              </option>
            ))}
          </select>
          <button type="button" className="secondary-button" onClick={() => setAsking(true)}>
            Hand over
          </button>
        </div>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {asking && to && (
        <ConfirmDialog
          question={`Hand ${circleName} over to ${to.name}?`}
          detail={`${to.name} will decide who can invite and can remove the circle. Only they can hand it back.`}
          confirmLabel="Hand over"
          typeToConfirm={circleName}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false)
            onHandOver(to.id).catch(() => setError('Couldn’t hand it over. Check your connection and try again.'))
          }}
        />
      )}
    </section>
  )
}

// Whoever made the circle can change someone's role (Parent, Kid, Other "Aunt"…).
function RoleEditor({
  member,
  onSave,
}: {
  member: Member
  onSave: (role: MemberRole, roleName: string | null) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [role, setRole] = useState<MemberRole>(member.role)
  const [roleName, setRoleName] = useState(member.roleName ?? '')
  const [error, setError] = useState('')

  if (!open) {
    return (
      <button type="button" className="remove-button" aria-label={`Change ${member.name}'s role`} onClick={() => setOpen(true)}>
        Role
      </button>
    )
  }

  function save(event: FormEvent) {
    event.preventDefault()
    onSave(role, role === 'other' ? cleanRoleName(roleName) : null).then(
      () => setOpen(false),
      () => setError('Couldn’t change it. Check your connection and try again.'),
    )
  }

  return (
    <form className="age-editor" aria-label={`${member.name}'s role`} onSubmit={save} noValidate>
      <label htmlFor={`role-${member.id}`}>Role</label>
      <select id={`role-${member.id}`} value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
        {MEMBER_ROLES.map((option) => (
          <option key={option} value={option}>
            {ROLE_LABELS[option]}
          </option>
        ))}
      </select>
      {role === 'other' && <RoleNameField id={`role-name-${member.id}`} value={roleName} onChange={setRoleName} />}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="remove-button" onClick={() => setOpen(false)}>
          Cancel
        </button>
        <button type="submit" className="primary-button">
          Save
        </button>
      </div>
    </form>
  )
}
