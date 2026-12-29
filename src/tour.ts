// The guided tour: one short step per part of Hearth. Each step opens the right page and
// highlights the part it's about (marked with data-tour="…" in the screens). Steps whose part
// isn't on screen (no Inbox in the demo, no shared book until it's turned on) are skipped.
// Every new user sees it once; "Take the tour" (Profile, or Help at the top) shows it again.

export type TourPage = 'today' | 'money' | 'history' | 'chores' | 'circle' | 'documents' | null // null = stay on this page

export interface TourStep {
  target: string // the data-tour name of the part to highlight
  page: TourPage
  title: string
  text: string
  only?: 'signedIn' | 'demo' // a part that exists only when signed in, or only in the demo
}

// Short on purpose: one card per page, plus the few things people would otherwise miss.
export const TOUR_STEPS: TourStep[] = [
  { target: 'pages', page: 'today', title: 'Welcome to Hearth', text: 'Your day, your money and your family’s chores, in one calm place. These are the pages; here’s a quick look at each, under a minute. Using a keyboard? Tab moves, Enter presses, Esc closes.' },
  { target: 'quick-add', page: 'today', title: 'Add in one line', text: 'Type it the way you’d say it: “coffee 4.50 venmo, gym 7am, uber 8 yesterday”. Hearth sorts out money, things you did, and when. If it guesses wrong, tap “Meant $12?” before Add.' },
  { target: 'week-strip', page: 'today', title: 'Your week', text: 'Dots show which days have things; tap a day for your calendar. Your balance just above opens Money.' },
  { target: 'page-money', page: 'money', title: 'Money', text: 'Your balance, who owes whom, repeating bills like rent, and bank statements, read only on your device.' },
  { target: 'history', page: 'history', title: 'History', text: 'Everything you’ve logged, as a list or a calendar. Add to any day, or plan ahead.' },
  { target: 'page-chores', page: 'chores', title: 'Chores', text: 'What needs you comes first: requests to answer and chores to approve. Then claim a chore, mark it done, or ask someone for help.' },
  { target: 'page-circle', page: 'circle', title: 'Circle', text: 'The people you share chores with, like family or roommates: invite them, and set roles and ages. Your money and day log stay yours.' },
  { target: 'signed-in-as', page: null, title: 'Try being someone else', text: 'In this demo, switch to Sam here to see a kid’s view: claim a chore, or ask Alex for something.', only: 'demo' },
  { target: 'inbox', page: null, title: 'Inbox', text: 'Requests, money asks, invites and circle news, all in one place.', only: 'signedIn' },
  { target: 'documents', page: 'documents', title: 'Documents', text: 'Link a Google Drive folder to see your documents here (only you can), with tips for keeping them safe.' },
  { target: 'theme', page: null, title: 'Help, Dark and Simple', text: 'Help shows this tour again. Dark switches light and dark. Simple hides pictures and motion for a calmer screen.' },
  { target: 'profile', page: null, title: 'Your Profile', text: 'Your name and avatar, what you share or hide, installing Hearth on your phone, and downloading your data.', only: 'signedIn' },
]

// The first card after 4+ weeks away (see tourAccount.ts), instead of "Welcome to Hearth".
export const WELCOME_BACK = {
  title: 'Welcome back',
  text: 'It’s been a few weeks. Here’s a quick refresher of each page, about a minute. Skip it anytime.',
}

/** The steps for where the tour runs: the demo, or signed in; welcomeBack after a long break. */
export function tourSteps(signedIn: boolean, welcomeBack = false): TourStep[] {
  const steps = TOUR_STEPS.filter((step) => step.only === undefined || step.only === (signedIn ? 'signedIn' : 'demo'))
  if (!welcomeBack) return steps
  const [first, ...rest] = steps
  return [{ ...first, ...WELCOME_BACK }, ...rest] // same card and page, new words
}

const seenKey = (who: string) => `hearth.tourDone.${who}`

/** Has this person (or this browser, for the demo) finished or skipped the tour? */
export function tourDone(who: string): boolean {
  try {
    return localStorage.getItem(seenKey(who)) === 'yes'
  } catch {
    return true // storage blocked: don't keep showing it
  }
}

export function markTourDone(who: string) {
  try {
    localStorage.setItem(seenKey(who), 'yes')
  } catch {
    // storage blocked: it may show again next time
  }
}
