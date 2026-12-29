# Hearth

**Log your day, your money and your household's chores in one line of plain English.**

[Open Hearth](https://hearth-ashvika.web.app) · [Try the demo, no account needed](https://hearth-ashvika.web.app/#demo)

Type `lunch 12, uber $8 yesterday` and Hearth works out what happened, when, and what it cost. I built it to
replace the Google Sheet I kept for this. It also has shared circles for families and roommates, with chores,
pay and approvals. Hearth records money; it never moves it.

## How it was built

I directed the project and Claude Code wrote the code. I decided what to build, said what "done" looked like
for each feature, made the privacy and product choices, and tried features in the running app. The reasons,
the wrong turns and the fixes are written down as they happened:

- [PLAN.md](PLAN.md): every significant decision and why, and the problems that took real effort
- [HOW_IT_WORKS.md](HOW_IT_WORKS.md): each feature, with the key lines of code
- [CHECKS.md](CHECKS.md): what I check by hand, including what I haven't checked yet

## What's interesting inside

- **Privacy enforced by the database, not the screen.** Who may read or change what depends on a person's
  role, their age and what they chose to share. The rules live in [firestore.rules](firestore.rules), and 57
  tests attack them against a local test database.
- **Plain-English entry without AI.** Small, tested parsers read times, amounts, days and repeats, and show a
  preview before anything is saved: [quickEntry.ts](src/quickEntry.ts), [choreLine.ts](src/choreLine.ts).
- **No secrets in the browser.** A small server holds the Google keys, and encrypts each person's link so it
  only works for their account.
- **Accessible by design.** Automated WCAG 2.2 AA checks run on every page, light and dark, in Chromium,
  Firefox, WebKit and an iPhone-sized screen.

## A security problem I found and fixed

A safety check in December 2026 found that the temporary Google key was saved in the browser tab without
saying whose it was. If one person signed out and another signed in on the same tab, the second could have
used the first one's Google connection until the key expired (about an hour). Now each key is saved under its
owner's account ID, signing out clears it along with the browser's copy of the data, and a test checks that
one account can't read another's key: [googleLink.ts](src/googleLink.ts).

The same check led to longer invite codes, tighter database rules and updates to packages with known problems.

## Built with

TypeScript, React and Vite · Firebase (sign-in, Firestore, hosting) · Vercel (server) · Vitest and Playwright

---

# Running it yourself

## Requirements

[Node.js](https://nodejs.org) 22 or newer.

## Firebase settings

Hearth signs people in with Firebase (project `hearth-ashvika`). Its web
settings live in `.env.local`, which git ignores. To create it on a new
computer:

```bash
cp .env.example .env.local
npx firebase login
npx firebase apps:sdkconfig WEB --project hearth-ashvika
```

Copy each value from the last command into the matching line of `.env.local`.

Who can read and write what in the database is set in `firestore.rules`.
After changing it, publish it with:

```bash
npx firebase deploy --only firestore:rules
```

Before deploying rule changes, run the attacks on the rules against Firebase's
local test database (it never touches the real one). It needs Java
(`brew install openjdk`):

```bash
PATH=/opt/homebrew/opt/openjdk/bin:$PATH npm run test:rules
```

## Commands

```bash
npm install     # install dependencies (once, after cloning)
npm run dev     # run the app at http://localhost:5173
npm test        # run the tests
npm run test:rules  # attack the database rules locally (needs Java, see above)
npm run lint    # check the code for problems
npm run build   # make the production build in dist/
```

## Browser and accessibility tests

```bash
npx playwright install chromium firefox webkit   # once
npm run test:browsers
```

They open the demo in Chromium, Firefox, WebKit (Safari) and an iPhone, run the accessibility
checker (WCAG 2.2 AA) on every page in light and dark, and try it with only the keyboard.

## Deploying

Hearth is live at **https://hearth-ashvika.web.app** (Firebase Hosting). To
publish the current code:

```bash
npm run build && npx firebase deploy --only hosting --project hearth-ashvika
```

## Google Calendar server (server/, on Vercel)

Keeps Google Calendar connected without putting any secret in the browser. It lives at
https://hearth-api-silk.vercel.app/api/google-calendar.

- Settings live only in Vercel (Project hearth-api → Settings → Environment Variables), never in git:
  `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (from Google Auth Platform → Clients → the web client),
  `TOKEN_KEY` (32 random bytes, base64: `openssl rand -base64 32`), `FIREBASE_PROJECT_ID`
  (`hearth-ashvika`), `ALLOWED_ORIGINS` (Hearth's sites, comma-separated).
- The app's `.env.local` needs `VITE_GOOGLE_CLIENT_ID` and `VITE_HEARTH_API_URL` (both public).
- Bank linking (`/api/bank`) also needs `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV` (`sandbox`)
  in Vercel, from the Plaid dashboard (Developers → Keys).
- Deploy the server: `cd server && npx vercel deploy --prod` (after `npx vercel login`).
- Its tests run with the rest: `npm test`.
