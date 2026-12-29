// Everything you see once inside Hearth: header, page switch and the five pages.
// It doesn't care where the data lives; it is handed a Hearth (see hearth.ts).

import { useCallback, useEffect, useMemo, useState } from 'react'
import { type ChoreDraft, choreDraftFromEvent } from '../chores.ts'
import { clearAsked, createMyChore, draftFromMyChore, markAsked } from '../myChores.ts'
import { useMyChores } from '../useMyChores.ts'
import type { Account, Hearth } from '../hearth.ts'
import type { MemberPageData } from '../cloudLedger.ts'
import { ageFromBirthYear, isAdult, roleText } from '../members.ts'
import { SuggestionsContext, buildSuggestionPool } from '../suggestions.ts'
import { type TourPage, markTourDone, tourDone } from '../tour.ts'
import { checkTourAndNoteVisit, pretendLongBreak, saveTourSeen } from '../tourAccount.ts'
import { useInboxAlerts } from '../useInboxAlerts.ts'
import { loadPayHandles, savePayHandles } from '../cloudPay.ts'
import type { PayHandles } from '../payApps.ts'
import { DEMO_PAY_HANDLES, PayHandlesContext } from '../payContext.ts'
import { NotificationPrompt } from './NotificationPrompt.tsx'
import { useGoogleCalendar } from '../useGoogleCalendar.ts'
import { calendarLinkSetUp } from '../googleCalendarLink.ts'
import { hearthServerSetUp } from '../hearthServer.ts'
import { useBankLink } from '../useBankLink.ts'
import { useHash } from '../useHash.ts'
import { useDocuments } from '../useDocuments.ts'
import { checkIsAdmin, loadDirectory, recordVisit } from '../cloudAdmin.ts'
import { AdminView } from './AdminView.tsx'
import { DocumentsView } from './DocumentsView.tsx'
import { AccountCard } from './AccountCard.tsx'
import { AllowanceCard } from './AllowanceCard.tsx'
import { ChoreHistory } from './ChoreHistory.tsx'
import { FairShareCard } from './FairShareCard.tsx'
import { ChoresView } from './ChoresView.tsx'
import { CircleView } from './CircleView.tsx'
import { HistoryView } from './HistoryView.tsx'
import { InboxView } from './InboxView.tsx'
import { MemberPage } from './MemberPage.tsx'
import { MoneyView } from './MoneyView.tsx'
import { MyChoresCard } from './MyChoresCard.tsx'
import { ProfileView } from './ProfileView.tsx'
import { SharedBookCard } from './SharedBookCard.tsx'
import { SiteFooter } from './SiteFooter.tsx'
import { GuidedTour } from './GuidedTour.tsx'
import { SimpleViewToggle } from './SimpleViewToggle.tsx'
import { SkipLink, focusMainContent } from './SkipLink.tsx'
import { ThemeToggle } from './ThemeToggle.tsx'
import { TodayView } from './TodayView.tsx'
import { TwinAvatar } from './TwinAvatar.tsx'

const SAVE_FAILED_MESSAGE =
  'Hearth couldn’t save that. Check your connection, and that you are not in a private window, then try again.'

// Inbox opens from the bell and Profile from the avatar, not from the tabs.
const ALL_VIEWS = ['today', 'money', 'history', 'chores', 'circle', 'documents', 'inbox', 'profile', 'admin'] as const
type View = (typeof ALL_VIEWS)[number]

// Signed in, each page has its own address (#money, #documents…), so Back, refresh and bookmarks work;
// plain hearth-ashvika.web.app is Today. The demo already lives at #demo, so there the page is
// remembered for this tab instead (a refresh lands you back on it; a brand-new tab starts on Today).
const viewFromHash = (hash: string): View => ALL_VIEWS.find((view) => `#${view}` === hash) ?? 'today'
const VIEW_KEY = 'hearth.view'
function rememberedView(): View {
  try {
    const saved = sessionStorage.getItem(VIEW_KEY)
    return ALL_VIEWS.find((view) => view === saved) ?? 'today'
  } catch {
    return 'today' // storage blocked: just start on Today
  }
}
function rememberView(view: View) {
  try {
    sessionStorage.setItem(VIEW_KEY, view)
  } catch {
    // storage blocked: the page just won't be remembered
  }
}
// The pages. On phones they sit in a bar at the bottom, one thumb-tap away, with shorter names
// where a word wouldn't fit ("Docs").
const VIEWS: { id: View; label: string; short?: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'money', label: 'Money' },
  { id: 'history', label: 'History' },
  { id: 'chores', label: 'Chores' },
  { id: 'circle', label: 'Circle' },
  { id: 'documents', label: 'Documents', short: 'Docs' },
]

interface HearthScreensProps {
  hearth: Hearth
  account?: Account // left out in the in-browser demo
  startTour?: boolean // the demo: open with the guided tour
}

export function HearthScreens({ hearth, account, startTour = false }: HearthScreensProps) {
  const live = account !== undefined
  const hash = useHash()
  const [demoView, setDemoView] = useState<View>(rememberedView)
  const chosenView = live ? viewFromHash(hash) : demoView // the page picked; an emailed link opens Circle instead
  // One of my chores on its way to the circle's list: the add form is filled in, and once it's added
  // there it leaves my list.
  const [moving, setMoving] = useState<{ draft: ChoreDraft; mineId: string } | null>(null)
  const [choreNotice, setChoreNotice] = useState('') // "Added “Laundry” …", shown on My chores
  // Go to a page. Signed in: change the address (a new Back step, or replace this one for the tour).
  const showView = useCallback(
    (next: View, replace = false) => {
      if (!live) {
        setDemoView(next)
        rememberView(next)
        return
      }
      if (window.location.hash === `#${next}`) return
      if (replace) {
        window.history.replaceState(null, '', `#${next}`)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      } else window.location.hash = next
    },
    [live],
  )
  function setView(next: View) {
    showView(next)
    setMoving(null) // leaving for another page drops the half-made move
    setChoreNotice('')
  }
  const [pageOf, setPageOf] = useState<string | null>(null) // whose page is open, view only
  const [historyMoneyOnly, setHistoryMoneyOnly] = useState(false) // History opened from Money's link
  const [calendarDay, setCalendarDay] = useState<string | null>(null) // History opened from Today's week strip
  const googleCalendar = useGoogleCalendar(account?.user.uid) // read-only, signed in only; stays connected
  const bank = useBankLink(account && hearthServerSetUp ? account.user.uid : undefined) // read-only, through Plaid
  const myChores = useMyChores(account?.user.uid) // my own chore list: only I see it
  const documents = useDocuments(account?.user.uid) // my Drive folder (names only); the demo shows examples
  // The guided tour: new users (and the demo) see it once; ? at the top or Profile shows it again.
  const tourWho = account?.user.uid ?? 'demo'
  // The demo starts with it; signed in, it waits for the account's answer below, so it never flashes up.
  const [touring, setTouring] = useState(startTour)
  const [welcomeBack, setWelcomeBack] = useState(false) // this tour is because of a 4+ week break
  const uid = account?.user.uid
  useEffect(() => {
    if (uid === undefined) return
    if (tourDone(uid)) saveTourSeen(uid) // seen in this browser: make sure the account knows too
    let current = true
    // Each time Hearth opens: a new account, or back after 4+ weeks away, sees the tour once.
    void checkTourAndNoteVisit(uid).then((due) => {
      if (!current) return
      if (due === 'new' && tourDone(uid)) return // seen in this browser before the account kept it
      if (due !== null) {
        setWelcomeBack(due === 'back')
        setTouring(true)
      } else markTourDone(uid) // seen elsewhere: remember it in this browser as well
    })
    return () => {
      current = false
    }
  }, [uid])
  const openTourPage = useCallback(
    (page: Exclude<TourPage, null>) => {
      showView(page, true) // the tour's page changes aren't Back steps
      setPageOf(null)
    },
    [showView],
  )
  const closeTour = useCallback(() => {
    markTourDone(tourWho)
    if (uid !== undefined) saveTourSeen(uid) // in the account too, for every browser and device
    setTouring(false)
    setWelcomeBack(false) // "Take the tour" later starts with the usual Welcome
    // The card was at the end of the page: put the keyboard back at the start of the page content,
    // but leave the page at the top so the header stays in view.
    window.setTimeout(() => {
      focusMainContent({ scroll: false })
      window.scrollTo({ top: 0 })
    }, 0)
  }, [tourWho, uid])
  const { me, members, circle, todayKey } = hearth
  // Payment apps: mine to edit in Profile, and anyone's for a Pay button (examples in the demo).
  const payMine = useMemo(
    () => (uid === undefined ? undefined : { load: () => loadPayHandles(uid), save: (handles: PayHandles) => savePayHandles(uid, handles) }),
    [uid],
  )
  const loadAnyonesPay = useCallback(
    (personId: string) => (uid === undefined ? Promise.resolve(DEMO_PAY_HANDLES) : loadPayHandles(personId)),
    [uid],
  )
  useInboxAlerts(hearth.inbox?.items, () => setView('inbox')) // a chime or pop-up when something new arrives
  // Can the circle take new chores? (Not with no circle, or once it's been removed.)
  const circleTakesChores = circle.kind !== 'cloud' || (circle.currentId !== null && !circle.ended)
  // Opened from an emailed "confirm it's you" link: go to Circle, where the last question waits.
  const confirmLink = hearth.circle.kind === 'cloud' ? hearth.circle.confirmLink : null
  // The admin page shows only for the admin; anyone else who lands on it (an old saved page) gets Today.
  const [adminUid, setAdminUid] = useState<string | null>(null) // set once the database says this account is the admin
  const isAdmin = uid !== undefined && adminUid === uid
  useEffect(() => {
    if (uid === undefined) return
    checkIsAdmin(uid)
      .then((yes) => setAdminUid(yes ? uid : null))
      .catch(() => setAdminUid(null)) // can't tell (offline): no Admin button
  }, [uid])
  const view: View = confirmLink !== null ? 'circle' : chosenView === 'admin' && !isAdmin ? 'today' : chosenView

  // Keep my line in the admin's user list up to date (name, email, circles, last visit).
  const myName = hearth.profile?.name ?? account?.user.displayName ?? ''
  const circleCount = circle.kind === 'cloud' ? circle.circles.length : 0
  const email = account?.user.email ?? null
  useEffect(() => {
    if (uid === undefined) return
    recordVisit(uid, { name: myName, email, circleCount }).catch(() => {}) // the list is a nice-to-have; never block the app
  }, [uid, email, myName, circleCount])

  // The browser tab says which page you're on, which is also what screen readers announce.
  const pageTitle = view === 'admin' ? 'Admin' : view === 'inbox' ? 'Inbox' : view === 'profile' ? 'Profile' : VIEWS.find((option) => option.id === view)?.label
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} · Hearth` : 'Hearth'
  }, [pageTitle])

  // Everything I've written before, for the autofill chips under each add box.
  const { entries } = hearth.myLedger
  const suggestionPool = useMemo(() => buildSuggestionPool(entries, hearth.chores), [entries, hearth.chores])

  // Signed in, but the database hasn't answered yet (or can't be reached).
  // A kid's page, when a grown-up opens one: watched live, as the kid's privacy allows.
  const pageMember = pageOf === null ? undefined : members.find((member) => member.id === pageOf)
  const pageAge = pageMember?.birthYear ? ageFromBirthYear(pageMember.birthYear) : null
  const watchedPage = useWatchedPage(
    hearth.watchPage,
    pageMember?.id ?? null,
    pageMember ? !isAdult(pageMember) : false,
    pageAge,
    pageMember?.privacyGranted === true,
  )

  if (hearth.status !== 'ready') {
    return (
      <p
        className={`app-shell ${hearth.status === 'failed' ? 'field-error' : 'empty-state'}`}
        role={hearth.status === 'failed' ? 'alert' : 'status'}
      >
        {hearth.status === 'failed'
          ? 'Couldn’t load your Hearth. Check your connection, then reload the page.'
          : 'Loading your Hearth…'}
      </p>
    )
  }

  // The circle picker: my circles, plus a removed one while I'm looking back at it.
  const pastShown = circle.kind === 'cloud' ? circle.pastCircles.find((c) => c.id === circle.currentId) : undefined
  const pickerCircles =
    circle.kind === 'cloud'
      ? [...circle.circles, ...(pastShown ? [{ ...pastShown, name: `${pastShown.name} (removed)` }] : [])]
      : []

  // The in-browser demo has every ledger at hand; signed in, it comes from useWatchedPage.
  const demoLedger = pageMember && !hearth.watchPage ? hearth.ledgerOf(pageMember.id) : null
  const page: MemberPageData | null = hearth.watchPage
    ? watchedPage
    : demoLedger
      ? { state: 'ready', ledger: demoLedger, hidden: [], balanceCents: null }
      : null

  // My own chores' card, placed by the Chores page (see below).
  const myChoresCard = (
    <MyChoresCard
      mine={myChores}
      canMove={isAdult(me) && circleTakesChores}
      notice={choreNotice}
      onMoveToCircle={(chore) => {
        setMoving({ draft: draftFromMyChore(chore), mineId: chore.id })
        setChoreNotice('')
      }}
    />
  )
  // The circle's chore lists show (not a removed circle, and there is one).
  const circleChoresShown = !(circle.kind === 'cloud' && (circle.ended || circle.currentId === null))

  return (
    <div className={touring ? 'app-shell has-tour' : 'app-shell'}>
      {/* For keyboard and screen reader users: jump past the header straight to the page.
          (The demo puts this before its banner instead, so it's always the first thing.) */}
      {account !== undefined && <SkipLink />}
      <header className="topbar">
        {/* The Hearth logo, the same file as the browser-tab icon. */}
        <img className="wordmark-icon" src="/favicon.svg" alt="" />
        <div className="topbar-title">
          <h1>Hearth</h1>
          <p className="tagline">your day, kept</p>
        </div>
        {circle.kind === 'local' ? (
          // Demo only: stands in for real sign-in.
          <label className="signed-in-as" data-tour="signed-in-as">
            <span>Signed in as (demo)</span>
            <select
              value={me.id}
              onChange={(event) => {
                circle.signInAs(event.target.value)
                setPageOf(null)
              }}
            >
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} · {roleText(member)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          pickerCircles.length > 1 && (
            // Several circles (family, partner, friends): pick which one you're looking at.
            <label className="signed-in-as">
              <span>Circle</span>
              <select value={circle.currentId ?? ''} onChange={(event) => circle.switchCircle(event.target.value)}>
                {pickerCircles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )
        )}
        {/* The header's buttons, kept together: on a phone they share one row under the logo. */}
        <div className="topbar-actions">
          {isAdmin && (
            // Only the admin sees this; the database also refuses the list to anyone else.
            <button
              type="button"
              className="inbox-button admin-button"
              aria-pressed={view === 'admin'}
              aria-label="Admin"
              title="Admin"
              onClick={() => {
                setView('admin')
                setPageOf(null)
              }}
            >
              Admin
            </button>
          )}
          {/* "Show me around": the guided tour again. A word, not "?", so nobody has to guess. */}
          <button
            type="button"
            className="inbox-button admin-button"
            aria-label="Help: take the tour"
            title="Take the tour"
            onClick={() => setTouring(true)}
          >
            Help
          </button>
          {/* Light or dark, one tap. */}
          <ThemeToggle />
          <SimpleViewToggle />
          {hearth.inbox && (
            // The Inbox bell, with how many messages are unread.
            <button
              type="button"
              className="inbox-button"
              data-tour="inbox"
              aria-pressed={view === 'inbox'}
              aria-label={hearth.inbox.unread > 0 ? `Inbox, ${hearth.inbox.unread} unread` : 'Inbox'}
              onClick={() => {
                setView('inbox')
                setPageOf(null)
              }}
            >
              <BellIcon />
              {hearth.inbox.unread > 0 && (
                <span className="inbox-count" aria-hidden="true">
                  {hearth.inbox.unread}
                </span>
              )}
            </button>
          )}
          {hearth.profile && (
            // My twin avatar: opens my Profile.
            <button
              type="button"
              className="avatar-button"
              data-tour="profile"
              aria-pressed={view === 'profile'}
              aria-label="Profile"
              onClick={() => {
                setView('profile')
                setPageOf(null)
              }}
            >
              <TwinAvatar avatar={hearth.profile.avatar} size={40} />
            </button>
          )}
        </div>
      </header>

      <nav className="segmented segmented-compact view-switch" aria-label="Page" data-tour="pages">
        {VIEWS.map((option) => (
          <button
            key={option.id}
            type="button"
            data-tour={`page-${option.id}`} // the tour previews each page from its tab
            aria-pressed={view === option.id && pageMember === undefined}
            onClick={() => {
              setView(option.id)
              setPageOf(null)
              setHistoryMoneyOnly(false) // the History tab always starts with everything
              setCalendarDay(null)
            }}
          >
            {option.short ? (
              <>
                {/* Only one of the two shows (the other is display: none, so screen readers skip it too). */}
                <span className="page-name-long">{option.label}</span>
                <span className="page-name-short">{option.short}</span>
              </>
            ) : (
              option.label
            )}
          </button>
        ))}
      </nav>

      {hearth.notice && (
        <p className="hint save-error" role="status">
          {hearth.notice}
        </p>
      )}
      {hearth.saveFailed && (
        <p className="field-error save-error" role="alert">
          {SAVE_FAILED_MESSAGE}
        </p>
      )}

      <PayHandlesContext.Provider value={loadAnyonesPay}>
        <SuggestionsContext.Provider value={suggestionPool}>
          <main id="main-content" tabIndex={-1}>
            {/* Signed in, once per device, after the tour: offer the chime and pop-ups. */}
            {account !== undefined && !touring && <NotificationPrompt />}
            {pageMember && page ? (
              <MemberPage member={pageMember} page={page} todayKey={todayKey} onClose={() => setPageOf(null)} />
            ) : view === 'profile' && hearth.profile ? (
              <ProfileView
                profile={hearth.profile}
                inbox={hearth.inbox}
                isKid={!isAdult(me)} // under 18 or the Kid role: a grown-up sets your age
                onSignOut={account?.signOut}
                accountCard={account && <AccountCard email={hearth.profile.email} />}
                entries={hearth.myLedger.entries}
                // A kid sees the Privacy card, with switches for what their age allows.
                kidAge={isAdult(me) ? undefined : me.birthYear ? ageFromBirthYear(me.birthYear) : null}
                onTakeTour={() => setTouring(true)}
                // import.meta.env.DEV is true only on localhost, so the live site never has this button.
                onPretendLongBreak={import.meta.env.DEV && uid !== undefined ? () => pretendLongBreak(uid) : undefined}
                privacyGranted={me.privacyGranted === true}
                pay={payMine}
              />
            ) : view === 'inbox' && hearth.inbox ? (
              <InboxView
                inbox={hearth.inbox}
                // Nobody to ask in a removed circle: it's history only.
                others={circle.kind === 'cloud' && circle.ended ? [] : members.filter((member) => member.id !== me.id)}
              />
            ) : view === 'money' ? (
              <>
                <MoneyView
                  me={me}
                  members={members}
                  ledger={hearth.myLedger}
                  chores={hearth.chores}
                  today={hearth.today}
                  onChangeLedger={hearth.updateMyLedger}
                  onPayChoreDebt={hearth.payChoreDebt}
                  onOpenMoneyHistory={() => {
                    setHistoryMoneyOnly(true)
                    setView('history')
                  }}
                  bank={account && hearthServerSetUp ? bank : undefined} // never in the demo
                />
                {/* The circle's shared money book, when whoever made the circle turned it on. */}
                {circle.kind === 'cloud' && circle.sharedBook && !circle.ended && (
                  <SharedBookCard
                    key={circle.currentId}
                    circleName={circle.circles.find((c) => c.id === circle.currentId)?.name ?? 'Circle'}
                    me={me}
                    members={members}
                    entries={circle.shared}
                    onAdd={circle.addShared}
                    onRemove={circle.removeShared}
                  />
                )}
                {/* Allowance: grown-ups give one; kids see what they get. */}
                {circle.kind === 'cloud' && circle.currentId !== null && !circle.ended && (
                  <AllowanceCard
                    me={me}
                    members={members}
                    allowances={circle.allowances}
                    todayKey={todayKey}
                    onStart={circle.startAllowance}
                    onStop={circle.stopAllowance}
                  />
                )}
              </>
            ) : view === 'history' ? (
              <HistoryView
                key={historyMoneyOnly ? 'money' : (calendarDay ?? 'all')} // a new key starts the page fresh with the right filter
                startWithMoneyOnly={historyMoneyOnly}
                startOnDay={calendarDay ?? undefined}
                googleCalendar={account && calendarLinkSetUp ? googleCalendar : undefined} // hidden until the server is set up
                onMakeChore={(event) => {
                  // A Google event becomes one of my chores, for anyone (no circle needed).
                  const { title, dueAt } = choreDraftFromEvent(event)
                  const chore = createMyChore(title, dueAt ? new Date(dueAt).toISOString() : undefined)
                  if (chore) myChores.save(chore)
                  setView('chores')
                  setChoreNotice(`Added “${title}” from Google Calendar.`) // after setView, which clears it
                }}
                entries={hearth.myLedger.entries}
                chores={hearth.chores}
                rules={hearth.myLedger.rules}
                choreRepeats={hearth.choreRepeats}
                todayKey={todayKey}
                onRemove={(entryId) =>
                  hearth.updateMyLedger((ledger) => ({ ...ledger, entries: ledger.entries.filter((e) => e.id !== entryId) }))
                }
                onAdd={(added) => hearth.updateMyLedger((ledger) => ({ ...ledger, entries: [...ledger.entries, ...added] }))}
              />
            ) : view === 'chores' ? (
              <>
                {/* My own chores: anyone can add to them, with or without a circle. With a circle, they come
                    after what needs me (requests, approvals); without one, they're first. */}
                {!circleChoresShown && myChoresCard}
                {circle.kind === 'cloud' && circle.ended ? (
                  // A removed circle: its chores, read-only.
                  <ChoreHistory
                    circleName={circle.circles.find((c) => c.id === circle.currentId)?.name ?? 'This circle'}
                    members={members}
                    chores={hearth.chores}
                  />
                ) : circle.kind === 'cloud' && circle.currentId === null ? (
                  <section className="card">
                    <h2>Circle chores</h2>
                    <p className="empty-state">Shared chores live in a circle. Create or join one on the Circle page.</p>
                    <button type="button" className="secondary-button" onClick={() => setView('circle')}>
                      Go to Circle
                    </button>
                  </section>
                ) : (
                  <>
                    {circle.kind === 'cloud' && (
                      <FairShareCard
                        me={me}
                        members={members}
                        chores={hearth.chores}
                        todayKey={todayKey}
                        perWeek={circle.choresPerWeek}
                        canSet={circle.createdByMe}
                        onSet={circle.setChoresPerWeek}
                      />
                    )}
                    <ChoresView
                      me={me}
                      members={members}
                      chores={hearth.chores}
                      repeats={hearth.choreRepeats}
                      todayKey={todayKey}
                      onChangeChores={hearth.changeChores}
                      onAddChores={hearth.addChores}
                      mineCard={myChoresCard}
                      onStopRepeat={hearth.stopChoreRepeat}
                      draft={moving?.draft ?? null}
                      onDraftAdded={() => {
                        if (moving) myChores.remove(moving.mineId) // it's on the circle's list now
                        setChoreNotice(moving ? `Moved “${moving.draft.title}” to the circle.` : '')
                        setMoving(null)
                      }}
                      onMoveToMine={(chore) => {
                        const mine = createMyChore(chore.title, chore.dueAt)
                        if (!mine) return
                        myChores.save(mine)
                        hearth.changeChores(hearth.chores.filter((other) => other.id !== chore.id))
                        setChoreNotice(`Moved “${chore.title}” to your chores.`)
                      }}
                      mine={myChores.chores}
                      onAskedMine={(asked, name) => asked.forEach((chore) => myChores.save(markAsked(chore, name)))}
                      // Taken back: my chore of the same name, tagged "asked {name}", goes back to normal.
                      onTookBack={(request, name) =>
                        myChores.chores
                          .filter((mine) => mine.askedTo === name && mine.title === request.title)
                          .forEach((mine) => myChores.save(clearAsked(mine)))
                      }
                    />
                  </>
                )}
              </>
            ) : view === 'documents' ? (
              <DocumentsView docs={documents} />
            ) : view === 'admin' ? (
              <AdminView load={loadDirectory} />
            ) : view === 'circle' ? (
              <CircleView
                me={me}
                members={members}
                controls={circle}
                canOpenPage={(memberId) => hearth.watchPage !== undefined || hearth.ledgerOf(memberId) !== null}
                onOpenPage={setPageOf}
              />
            ) : (
              <TodayView
                ledger={hearth.myLedger}
                today={hearth.today}
                onChangeLedger={hearth.updateMyLedger}
                onOpenMoney={() => setView('money')}
                onOpenCalendar={(day) => {
                  setHistoryMoneyOnly(false)
                  setCalendarDay(day)
                  setView('history')
                }}
              />
            )}
          </main>
        </SuggestionsContext.Provider>
      </PayHandlesContext.Provider>

      {touring && <GuidedTour signedIn={account !== undefined} welcomeBack={welcomeBack} onOpenPage={openTourPage} onClose={closeTour} />}

      <footer>
        {account && (
          <p className="account-line">
            Signed in as {hearth.profile?.name ?? account.user.email} ·{' '}
            <button type="button" className="link-button" onClick={account.signOut}>
              Sign out
            </button>
          </p>
        )}
        <p className="account-line">
          {account
            ? 'Your money, day log, circles and chores are saved to your account.'
            : 'Your entries stay on this device, in this browser.'}
        </p>
        <SiteFooter />
      </footer>
    </div>
  )
}

// An outlined bell, drawn in the ink colour so it matches Hearth's line drawings.
function BellIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 16 V11 a6 6 0 0 1 12 0 V16 l1.5 2 H4.5 Z" />
      <path d="M10 20.5 a2 2 0 0 0 4 0" />
      <path d="M12 3 V5" />
    </svg>
  )
}

// Watches one kid's page while it's open (signed in only). watch is a fixed function, so this
// starts again only when a different page is opened or the kid's age changes.
function useWatchedPage(
  watch: Hearth['watchPage'],
  memberId: string | null,
  kid: boolean,
  age: number | null,
  granted: boolean,
): MemberPageData {
  const [page, setPage] = useState<MemberPageData>({ state: 'loading' })
  useEffect(() => {
    if (!watch || memberId === null) return
    return watch(memberId, kid, age, granted, setPage)
  }, [watch, memberId, kid, age, granted])
  return page
}
