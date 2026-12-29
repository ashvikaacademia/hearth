// The circle's shared chores: adults add to the chore list (once or repeating); anyone claims a chore, marks
// it done, and adults approve it. Anyone can also ask one person in the circle to do something (a request).
// (My own chores are a separate list: MyChoresCard.) Grown-ups can move an open chore they added to their own list.

import { type ComponentProps, type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'
import { CapitalsSwitch } from './CapitalsSwitch.tsx'
import {
  type Chore,
  type RepeatingChore,
  acceptRequest,
  approveChore,
  choreTimes,
  claimChore,
  createChore,
  createRequest,
  doRequestMyself,
  declineRequest,
  isOverdue,
  markChoreDone,
  type ChoreDraft,
} from '../chores.ts'
import { MAX_TEXT_LENGTH, PAYMENT_MODES, type PaymentMode, formatCents, parseAmountToCents } from '../entries.ts'
import { type Member, isAdult, memberName } from '../members.ts'
import {
  BAD_REPEAT_EVERY_MESSAGE,
  type RepeatUnit,
  describeSchedule,
  isValidDateKey,
  parseRepeatEvery,
} from '../recurring.ts'
import type { MyChore } from '../myChores.ts'
import { RepeatEveryField } from './RepeatEveryField.tsx'
import { Twin } from './Twin.tsx'
import { useSuggestionPool } from '../suggestions.ts'
import { SuggestionChips } from './SuggestionChips.tsx'
import { ChoreLineForm } from './ChoreLineForm.tsx'

interface ChoresViewProps {
  me: Member
  members: Member[]
  chores: Chore[]
  repeats: RepeatingChore[]
  todayKey: string // YYYY-MM-DD, the default start for a repeating chore
  onChangeChores: (chores: Chore[]) => void
  onAddChores: (oneOffs: Chore[], repeats: RepeatingChore[]) => void // several at once, in one save
  onStopRepeat: (repeatId: string) => void
  mineCard?: ReactNode // my own chores (MyChoresCard): after what needs me, before the circle's lists
  draft?: ChoreDraft | null // moving one of my chores here: the add form starts filled in
  onDraftAdded?: () => void // the moved chore was added here, so it leaves my list
  onMoveToMine?: (chore: Chore) => void // a grown-up moves an open chore they added to their own list
  mine?: MyChore[] // my own chores, to tick in Ask someone
  onAskedMine?: (chores: MyChore[], name: string) => void // I asked someone to do these: tag them "asked {name}"
  onTookBack?: (chore: Chore, name: string) => void // a request taken back: untag my chore "asked {name}"
}

export function ChoresView({
  me,
  members,
  chores,
  repeats,
  todayKey,
  onChangeChores,
  onAddChores,
  onStopRepeat,
  mineCard,
  draft = null,
  onDraftAdded,
  onMoveToMine,
  mine = [],
  onAskedMine,
  onTookBack,
}: ChoresViewProps) {
  // Replaces one chore with its updated version.
  const update = (changed: Chore) => onChangeChores(chores.map((chore) => (chore.id === changed.id ? changed : chore)))
  const nameOf = (id: string | null) => (id === me.id ? 'you' : memberName(members, id ?? ''))

  const open = chores.filter((chore) => chore.status === 'open')
  const inProgress = chores.filter((chore) => chore.status === 'claimed')
  const waiting = chores.filter((chore) => chore.status === 'waiting')
  const requestsForMe = chores.filter((chore) => chore.status === 'requested' && chore.requestedTo === me.id)
  const myRequests = chores.filter(
    (chore) => (chore.status === 'requested' || chore.status === 'declined') && chore.createdBy === me.id,
  )
  const finished = chores.filter((chore) => chore.status === 'owed' || chore.status === 'done').slice(-10).reverse()
  // "every day" etc. for chores that came from a repeating chore.
  const scheduleOf = (chore: Chore) => {
    const repeat = repeats.find((r) => r.id === chore.repeatId)
    return repeat ? describeSchedule(repeat).split(' from ')[0] : null
  }

  // What needs me goes first: requests to answer, and chores I can approve. Forms come after the lists.
  const approvalsFirst = isAdult(me) && waiting.some((chore) => chore.claimedBy !== me.id)
  const waitingList = (
      <ChoreList title="Waiting for a check" emptyText="Nothing waiting." chores={waiting}>
        {(chore) => (
          <>
            <ChoreText chore={chore} schedule={scheduleOf(chore)} detail={`done by ${nameOf(chore.claimedBy)}`} />
            {/* Any adult except the person who did it can approve. */}
            {isAdult(me) && chore.claimedBy !== me.id ? (
              <button type="button" className="remove-button" onClick={() => update(approveChore(chore))}>
                Approve
              </button>
            ) : (
              <span className="chore-status">Waiting</span>
            )}
          </>
        )}
      </ChoreList>
  )

  return (
    <>
      {requestsForMe.length > 0 && (
        <ChoreList title="Requests for you" emptyText="" chores={requestsForMe}>
          {(chore) => (
            <>
              <ChoreText chore={chore} schedule={null} detail={`asked by ${nameOf(chore.createdBy)}`} />
              <button type="button" className="remove-button" onClick={() => update(acceptRequest(chore))}>
                Accept
              </button>
              <button type="button" className="remove-button" onClick={() => update(declineRequest(chore))}>
                Decline
              </button>
            </>
          )}
        </ChoreList>
      )}

      {approvalsFirst && waitingList}

      {mineCard}

      <ChoreList
        title="Open"
        emptyText="No open chores."
        chores={open}
        // Chores waiting: nudge. Nothing left and some finished: celebrate.
        twin={
          open.length === 0 && finished.length > 0
            ? { holding: 'checklist', caption: 'Twin, all done!' }
            : { holding: 'sponge', caption: 'Twin, dishes?' }
        }
      >
        {(chore) => (
          <>
            <ChoreText chore={chore} schedule={scheduleOf(chore)} detail={`added by ${nameOf(chore.createdBy)}`} />
            <button type="button" className="remove-button" onClick={() => update(claimChore(chore, me.id))}>
              Claim
            </button>
            {isAdult(me) && <CheckToggle chore={chore} onChange={update} />}
            {isAdult(me) && chore.createdBy === me.id && !chore.repeatId && onMoveToMine && (
              <button
                type="button"
                className="remove-button"
                aria-label={`Move "${chore.title}" to my chores`}
                onClick={() => onMoveToMine(chore)}
              >
                Move to mine
              </button>
            )}
            {chore.createdBy === me.id && (
              <button
                type="button"
                className="remove-button"
                aria-label={`Delete "${chore.title}"`}
                onClick={() => onChangeChores(chores.filter((c) => c.id !== chore.id))}
              >
                Delete
              </button>
            )}
          </>
        )}
      </ChoreList>

      <ChoreList title="In progress" emptyText="Nothing in progress." chores={inProgress}>
        {(chore) => (
          <>
<ChoreText
              chore={chore}
              schedule={scheduleOf(chore)}
              detail={
                chore.requestedTo
                  ? `asked by ${nameOf(chore.createdBy)} · ${nameOf(chore.claimedBy)} ${chore.claimedBy === me.id ? 'are' : 'is'} doing it`
                  : `${nameOf(chore.claimedBy)} ${chore.claimedBy === me.id ? 'are' : 'is'} doing it`
              }
            />
            {chore.claimedBy === me.id && (
              <button type="button" className="remove-button" onClick={() => update(markChoreDone(chore))}>
                Done
              </button>
            )}
            {isAdult(me) && <CheckToggle chore={chore} onChange={update} />}
          </>
        )}
      </ChoreList>

      {isAdult(me) && (
        <AddChoreCard
          key={draft ? `${draft.title}|${draft.dueAt}` : 'blank'} // a new draft starts the form fresh
          draft={draft}
          me={me}
          todayKey={todayKey}
          onAdd={(oneOffs, repeats) => {
            onAddChores(oneOffs, repeats)
            if (draft) onDraftAdded?.()
          }}
        />
      )}

      <AskSomeoneCard
        me={me}
        members={members}
        mine={mine.filter((chore) => !chore.done)}
        onSend={(requests) => onChangeChores([...chores, ...requests])}
        onAskedMine={onAskedMine}
      />

      {myRequests.length > 0 && (
        <ChoreList title="Your requests" emptyText="" chores={myRequests}>
          {(chore) => (
            <>
              <ChoreText chore={chore} schedule={null} detail={`to ${nameOf(chore.requestedTo ?? null)}`} />
              {chore.status === 'requested' ? (
                <>
                  <span className="chore-status">Waiting for {nameOf(chore.requestedTo ?? null)}</span>
                  {/* Changed my mind: either way, the request leaves their Inbox (useCloudHearth). */}
                  <button type="button" className="secondary-button" onClick={() => update(doRequestMyself(chore))}>
                    I&rsquo;ll do it
                  </button>
                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`Take back "${chore.title}"`}
                    onClick={() => {
                      onChangeChores(chores.filter((c) => c.id !== chore.id))
                      onTookBack?.(chore, nameOf(chore.requestedTo ?? null))
                    }}
                  >
                    Take back
                  </button>
                </>
              ) : (
                <>
                  <span className="chore-status">{nameOf(chore.requestedTo ?? null)} declined</span>
                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`Clear "${chore.title}"`}
                    onClick={() => onChangeChores(chores.filter((c) => c.id !== chore.id))}
                  >
                    Clear
                  </button>
                </>
              )}
            </>
          )}
        </ChoreList>
      )}

      {!approvalsFirst && waitingList}

      <ChoreList title="Finished" emptyText="Nothing finished yet." chores={finished}>
        {(chore) => (
          <>
            <ChoreText chore={chore} schedule={scheduleOf(chore)} detail={`done by ${nameOf(chore.claimedBy)}`} />
            <span className="chore-status">{chore.status === 'owed' ? 'Not paid yet' : 'Finished'}</span>
          </>
        )}
      </ChoreList>

      {repeats.length > 0 && (
        <section className="card" aria-label="Repeating chores">
          <h2>Repeating chores</h2>
          <p className="card-subtitle">A fresh copy appears in Open on each due date.</p>
          <ul className="timeline">
            {repeats.map((repeat) => (
              <li key={repeat.id} className="timeline-item">
                <div className="timeline-body">
                  <span className="timeline-text">{repeat.title}</span>
                  <span className="timeline-time">
                    {repeat.incentiveCents > 0 && `${formatCents(repeat.incentiveCents)} · `}
                    {describeSchedule(repeat)} · added by {nameOf(repeat.createdBy)}
                  </span>
                </div>
                {repeat.createdBy === me.id && (
                  <button
                    type="button"
                    className="remove-button"
                    aria-label={`Stop repeating "${repeat.title}"`}
                    onClick={() => onStopRepeat(repeat.id)}
                  >
                    Stop
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

interface ChoreListProps {
  title: string
  emptyText: string
  chores: Chore[]
  children: (chore: Chore) => ReactNode // what to draw inside each row
  twin?: ComponentProps<typeof Twin> // shown in the card's corner, if given
}

function ChoreList({ title, emptyText, chores, children, twin }: ChoreListProps) {
  return (
    <section className="card" aria-label={title} data-tour={title === 'Open' ? 'chore-lists' : undefined}>
      <div className="card-head-with-twin">
        <h2>{title}</h2>
        {twin && <Twin {...twin} />}
      </div>
      {chores.length === 0 ? (
        <p className="empty-state">{emptyText}</p>
      ) : (
        <ul className="timeline">
          {chores.map((chore) => (
            <li key={chore.id} className="timeline-item">
              {children(chore)}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ChoreText({ chore, detail, schedule }: { chore: Chore; detail: string; schedule: string | null }) {
  const [now] = useState(() => new Date()) // fixed while the page is open
  const extras = [
    chore.incentiveCents > 0 ? formatCents(chore.incentiveCents) : null,
    chore.needsCheck ? 'needs a check' : null,
    chore.autoPay ? `pays automatically by ${chore.autoPay}` : null,
    schedule, // e.g. "every day"
  ]
  const times = choreTimes(chore, now) // "due 7:00 PM", "claimed 3:10 PM · done 5:20 PM"
  return (
    <div className="timeline-body">
      <span className="timeline-text">{chore.title}</span>
      <span className="timeline-time">{[...extras.filter(Boolean), detail].join(' · ')}</span>
      {times && <span className={isOverdue(chore, now) ? 'timeline-time chore-overdue' : 'timeline-time'}>{times}</span>}
    </div>
  )
}

interface AddChoreCardProps {
  me: Member
  todayKey: string
  onAdd: (oneOffs: Chore[], repeats: RepeatingChore[]) => void
  draft: ChoreDraft | null
}

function AddChoreCard({ me, todayKey, onAdd, draft }: AddChoreCardProps) {
  // One line first ("dishes $2 friday, trash every day"); the detailed form under More options.
  // Moving one of my chores here opens the detailed form, already filled in.
  const [showMore, setShowMore] = useState(draft !== null)
  const [title, setTitle] = useState(draft?.title ?? '')
  const pool = useSuggestionPool() // past chore names, for autofill
  const capitals = useFirstWordCapitals() // the shared "Capitalise the first word" switch
  const [incentive, setIncentive] = useState('') // empty = no incentive
  const [needsCheck, setNeedsCheck] = useState(true)
  const [autoPay, setAutoPay] = useState<PaymentMode | null>(null) // null = pay by hand with Mark paid
  const [repeats, setRepeats] = useState(false) // false = a one-off chore
  const [every, setEvery] = useState('1')
  const [unit, setUnit] = useState<RepeatUnit>('day')
  const [startDate, setStartDate] = useState(todayKey)
  // Optional due time: a day and time for a one-off ("2026-11-18T19:00"), a time of day for a repeat ("19:00").
  const [dueAt, setDueAt] = useState(draft?.dueAt ?? '')
  const [dueTime, setDueTime] = useState('')
  const [errors, setErrors] = useState({ title: '', incentive: '', every: '', start: '' })
  // Opened from a Google event: bring this card into view, since other cards sit above it.
  const cardRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (draft) cardRef.current?.scrollIntoView({ block: 'start' })
  }, [draft])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const incentiveCents = incentive.trim() === '' ? 0 : parseAmountToCents(incentive)
    const everyNumber = parseRepeatEvery(every)
    const nextErrors = {
      title: title.trim() === '' ? 'Name the chore first.' : '',
      incentive: incentiveCents === null ? 'Leave it empty, or enter an amount like 5 or 2.50.' : '',
      every: repeats && everyNumber === null ? BAD_REPEAT_EVERY_MESSAGE : '',
      start: repeats && !isValidDateKey(startDate) ? 'Pick a start date.' : '',
    }
    setErrors(nextErrors)
    if (Object.values(nextErrors).some(Boolean) || incentiveCents === null) return

    const details = {
      title: title.trim(),
      incentiveCents,
      needsCheck,
      createdBy: me.id,
      ...(autoPay && incentiveCents > 0 ? { autoPay } : {}),
    }
    if (repeats && everyNumber !== null) {
      onAdd([], [{
        id: crypto.randomUUID(),
        ...details,
        every: everyNumber,
        unit,
        startDate,
        filledThrough: null,
        ...(dueTime ? { dueTime } : {}),
      }])
    } else {
      onAdd([createChore({ ...details, ...(dueAt ? { dueAt: new Date(dueAt).toISOString() } : {}) }, new Date())], [])
    }
    // Back to the defaults, ready for the next chore.
    setTitle('')
    setIncentive('')
    setNeedsCheck(true)
    setRepeats(false)
    setEvery('1')
    setUnit('day')
    setStartDate(todayKey)
    setDueAt('')
    setDueTime('')
    setAutoPay(null)
  }

  return (
    <section ref={cardRef} data-tour="add-chore" className="card" aria-labelledby="add-chore-heading">
      <h2 id="add-chore-heading">Add to the circle&rsquo;s chore list</h2>
      {draft && <p className="hint">Moving from My chores. Choose the pay and check, then press Add.</p>}
      {!draft && (
        <ChoreLineForm
          idPrefix="chore-line"
          placeholder="e.g. dishes $2 friday, trash every day"
          tip="Pay, a day, “every day” or “no check”. Commas add several."
          onAdd={(parsed, now) => {
            // Each line becomes a one-off chore or a repeating one, all saved together.
            const oneOffs: Chore[] = []
            const repeats: RepeatingChore[] = []
            for (const item of parsed) {
              const details = { title: capitals.fix(item.title), incentiveCents: item.incentiveCents, needsCheck: item.needsCheck, createdBy: me.id }
              if (item.repeat) repeats.push({ id: crypto.randomUUID(), ...details, ...item.repeat, filledThrough: null })
              else oneOffs.push(createChore({ ...details, ...(item.dueAt ? { dueAt: item.dueAt } : {}) }, now))
            }
            onAdd(oneOffs, repeats)
          }}
          titleFix={capitals.fix}
        />
      )}
      <button
        type="button"
        className="link-button small-link more-options-toggle"
        aria-expanded={showMore}
        onClick={() => setShowMore(!showMore)}
      >
        {showMore ? 'Fewer options' : 'More options'}
      </button>
      {showMore && (
        <form aria-label="New chore" onSubmit={handleSubmit} noValidate>
          <div className="field-row">
            <div className="field">
              <label htmlFor="chore-title">Chore</label>
              <input
                id="chore-title"
                type="text"
                value={title}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="e.g. dishes"
                autoComplete="off"
                // Let the browser and phone keyboard underline typos, autocorrect; capitals.fix does the capital, unless switched off.
                spellCheck
                autoCorrect="on"
                autoCapitalize={capitals.on ? 'sentences' : 'off'}
                aria-invalid={errors.title !== ''}
                onChange={(event) => setTitle(capitals.fix(event.target.value))}
              />
              <SuggestionChips typed={title} options={pool.chores} onPick={(picked) => setTitle(capitals.fix(picked))} />
            </div>
            <div className="field">
              <label htmlFor="chore-incentive">Pays ($)</label>
              <input
                id="chore-incentive"
                type="text"
                inputMode="decimal"
                value={incentive}
                placeholder="Leave empty for no pay"
                autoComplete="off"
                aria-invalid={errors.incentive !== ''}
                onChange={(event) => setIncentive(event.target.value)}
              />
            </div>
          </div>
          {[errors.title, errors.incentive].filter(Boolean).map((message) => (
            <p key={message} className="field-error" role="alert">
              {message}
            </p>
          ))}
          <span className="field-label" id="chore-often-label">
            How often?
          </span>
          <div className="segmented segmented-small" role="group" aria-labelledby="chore-often-label">
            <button type="button" aria-pressed={!repeats} onClick={() => setRepeats(false)}>
              Once
            </button>
            <button type="button" aria-pressed={repeats} onClick={() => setRepeats(true)}>
              Repeats
            </button>
          </div>
          {repeats && (
            <>
              <RepeatEveryField
                idPrefix="chore"
                every={every}
                unit={unit}
                error={errors.every}
                onEveryChange={setEvery}
                onUnitChange={setUnit}
              />
              <div className="field-row">
                <div className="field">
                  <label htmlFor="chore-start">Starts</label>
                  <input
                    id="chore-start"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                  />
                </div>
              </div>
              {errors.start && (
                <p className="field-error" role="alert">
                  {errors.start}
                </p>
              )}
            </>
          )}
          {/* Optional: when it should be done by. It's highlighted on Chores once it's late. */}
          <div className="field-row">
            <div className="field">
              {repeats ? (
                <>
                  <label htmlFor="chore-due-time">Due by (optional)</label>
                  <input id="chore-due-time" type="time" value={dueTime} onChange={(event) => setDueTime(event.target.value)} />
                </>
              ) : (
                <>
                  <label htmlFor="chore-due">Due (optional)</label>
                  <input id="chore-due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
                </>
              )}
            </div>
          </div>
          <label className="checkbox-label">
            <input type="checkbox" checked={needsCheck} onChange={(event) => setNeedsCheck(event.target.checked)} />
            Needs my check before it counts
          </label>
          {/* With pay: record it in both people's money automatically once it's done (and checked). */}
          {incentive.trim() !== '' && (
            <div className="autopay">
              <label className="checkbox-label">
                <input type="checkbox" checked={autoPay !== null} onChange={(event) => setAutoPay(event.target.checked ? 'Venmo' : null)} />
                Record the pay automatically when it&rsquo;s done
              </label>
              {autoPay !== null && (
                <select aria-label="Paid by" value={autoPay} onChange={(event) => setAutoPay(event.target.value as PaymentMode)}>
                  {PAYMENT_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
          <CapitalsSwitch />
          <div className="form-actions">
            <button type="submit" className="primary-button">
              Add chore
            </button>
          </div>
        </form>
      )}
    </section>
  )
}

// "Ask someone": send one person in the circle a request, like "bake cookies for my bake sale".
function AskSomeoneCard({
  me,
  members,
  mine,
  onSend,
  onAskedMine,
}: {
  me: Member
  members: Member[]
  mine: MyChore[] // my unfinished chores: tick any to ask for them too
  onSend: (requests: Chore[]) => void
  onAskedMine?: (chores: MyChore[], name: string) => void
}) {
  const others = members.filter((member) => member.id !== me.id)
  const [title, setTitle] = useState('')
  const pool = useSuggestionPool() // past chore names, for autofill
  const capitals = useFirstWordCapitals() // the shared "Capitalise the first word" switch
  const [to, setTo] = useState(others[0]?.id ?? '')
  const [ticked, setTicked] = useState<string[]>([]) // ids of my chores ticked to ask for
  const [error, setError] = useState('')
  const [sent, setSent] = useState('')

  function toggle(id: string) {
    setTicked((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]))
    setSent('')
    setError('')
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const picked = mine.filter((chore) => ticked.includes(chore.id))
    if (title.trim() === '' && picked.length === 0) {
      setError(mine.length > 0 ? 'Type what you’re asking for, or tick one of your chores.' : 'Type what you’re asking for first.')
      return
    }
    const recipient = others.find((member) => member.id === to) ?? others[0]
    // One request for the typed one (if any), and one for each ticked chore, keeping its due time.
    const requests = [
      ...(title.trim() ? [createRequest(title, me.id, recipient.id)] : []),
      ...picked.map((chore) => createRequest(chore.title, me.id, recipient.id, new Date(), chore.dueAt)),
    ]
    onSend(requests)
    if (picked.length > 0) onAskedMine?.(picked, recipient.name)
    setSent(requests.length === 1 ? `Sent to ${recipient.name}.` : `Sent ${requests.length} requests to ${recipient.name}.`)
    setTitle('')
    setTicked([])
    setError('')
  }

  return (
    <section data-tour="ask-someone" className="card" aria-labelledby="ask-heading">
      <h2 id="ask-heading">Ask someone</h2>
      <p className="card-subtitle">A friendly request, like &ldquo;bake cookies for my bake sale&rdquo;.</p>
      {others.length === 0 ? (
        <p className="empty-state">Add people to your circle first, on the Circle page.</p>
      ) : (
        <form aria-label="New request" onSubmit={handleSubmit} noValidate>
          <div className="field-row">
            <div className="field">
              <label htmlFor="ask-title">What do you need?</label>
              <input
                id="ask-title"
                type="text"
                value={title}
                maxLength={MAX_TEXT_LENGTH}
                placeholder="e.g. bake cookies for my bake sale"
                autoComplete="off"
                // Let the browser and phone keyboard underline typos, autocorrect; capitals.fix does the capital, unless switched off.
                spellCheck
                autoCorrect="on"
                autoCapitalize={capitals.on ? 'sentences' : 'off'}
                aria-invalid={error !== ''}
                onChange={(event) => {
                  setTitle(capitals.fix(event.target.value))
                  setSent('')
                  setError('')
                }}
              />
              <SuggestionChips typed={title} options={pool.chores} onPick={(picked) => setTitle(capitals.fix(picked))} />
            </div>
            <div className="field field-fixed">
              <label htmlFor="ask-to">Ask</label>
              <select id="ask-to" value={to} onChange={(event) => setTo(event.target.value)}>
                {others.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {/* My own chores, to ask for in one go. They stay on my list, tagged "asked …". */}
          {mine.length > 0 && (
            <fieldset className="ask-mine">
              <legend>Or tick some of my chores</legend>
              {mine.map((chore) => (
                <label key={chore.id} className="checkbox-label">
                  <input type="checkbox" checked={ticked.includes(chore.id)} onChange={() => toggle(chore.id)} />
                  {chore.title}
                  {chore.askedTo && <span className="hint"> · asked {chore.askedTo}</span>}
                </label>
              ))}
            </fieldset>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="primary-button">
              {ticked.length + (title.trim() ? 1 : 0) > 1 ? 'Send requests' : 'Send request'}
            </button>
            {sent && (
              <span className="hint" role="status">
                {sent}
              </span>
            )}
          </div>
        </form>
      )}
    </section>
  )
}

// Grown-ups can switch "needs a check" on or off while a chore is still open or being done
// (some chores don't need checking). The rules allow only this one change.
function CheckToggle({ chore, onChange }: { chore: Chore; onChange: (chore: Chore) => void }) {
  return (
    <button
      type="button"
      className="remove-button"
      aria-pressed={chore.needsCheck}
      aria-label={`${chore.title} needs a check`}
      onClick={() => onChange({ ...chore, needsCheck: !chore.needsCheck })}
    >
      {chore.needsCheck ? 'Check: on' : 'Check: off'}
    </button>
  )
}
