# Project Plan

<!-- Claude keeps this file current; see "Keeping PLAN.md" in CLAUDE.md. -->

## The App

Hearth is a light daily log: a snapshot of what Ashvika did in a day and where
their money went. It is for Ashvika first. Today they keep this in a Google
Sheet (major things done, spending with amount and payment mode, and notes on
money sent, loaned or borrowed) and find it annoying: filling it in feels like
too much work, so they forget. Hearth should make an entry take a few seconds.

Later, a person can optionally share with a family or partner circle: shared
chores with or without incentives, and control over what others can see.
Ashvika wants clear, useful features without the app becoming bulky, and does
not want "a wrapper of a few apps". The look follows the claude.ai prototype
(https://claude.ai/artifact/Gu11oYd2MGAdbfGSpAG3Ts): warm, minimal, no harsh
contrast.

## Done

- 2026-10-16: Quick "what I did" entries appear in today's snapshot, can be
  removed, and are still there after a reload (saved in this browser).
- 2026-10-18: Money entries (amount, in or out, Card/Zelle/Venmo/Cash/Other,
  note), shown with their sign in today's snapshot.
- 2026-10-18: Balance card, like a trading page: all-time in minus out, with
  today's change and its in and out parts.
- 2026-10-18: HOW_IT_WORKS.md explains each feature and links to its code.
- 2026-10-19: Repeating entries: every N days, weeks, months or years, from a
  chosen start date (today by default) to an optional end date. Missed dates
  are filled in when Hearth opens, never twice.
- 2026-10-19: History page: past days newest first with each day's net; ranges
  Week, Month, 6 months (default), Year, All; Show All / Money / Did; Net, In
  and Out totals for the range.
- 2026-10-19: Who owes whom: lent, borrowed and paybacks (with notes, partial
  payments allowed) are money entries that change the Balance; a table shows
  one row per person with You gave, You got and Net. **Milestone 1 complete.**
- 2026-10-26: Chore board (2a): a circle with roles and a demo "Signed in as"
  switch; each person has their own money and day log. Adults add chores
  (optional pay, optional check); anyone claims and finishes them; approval
  creates "You owe Sam $5 · Dishes" in Who owes whom, and Mark paid updates
  both balances. Adults can open a kid's page, view only.
- 2026-10-26: Money tab (Balance, Who owes whom, Repeating), with a one-line
  balance on Today, and a "See money history" link that opens History
  filtered to money.
- 2026-10-26: Repeating chores: every N days/weeks/months/years; a fresh copy
  appears in Open when due, never piling up while one is unfinished.
- 2026-10-26: New icon: a cream flame on a clay tile with a hearth line.
- 2026-10-27: Sign in with Google or email and password (Firebase project
  hearth-ashvika), with create account, forgot password and sign out. Data
  still stays in the browser until the next step.
- 2026-10-27: Sign-in page redesigned as one centred column (like GitHub's):
  email and password first, Google below, a separate "New to Hearth?" box;
  footer with "© 2026 Hearth · Privacy policy" on every page, and a privacy
  policy page.
- 2026-10-27: Money and day log moved into the Firebase database under each
  account, live across browsers and devices; older browser data is copied in
  once on first sign-in; database rules let each account reach only its own
  data. (Circle and chores still in the browser until step 4.)
- 2026-10-27: Optional "When?" time on quick entries: each keeps when it was
  added and, if picked, when it happened ("done 3:46 PM · added 11:43 PM"); the
  list sorts by when things happened.
- 2026-10-27: The twin: an original white mound mascot that always sits in
  the corner of Today's snapshot, Who owes whom and Chores, with captions that
  follow what's there ("Twin, 3 things today!").
- 2026-10-27: **Hearth is online at https://hearth-ashvika.web.app**, ready
  for other people's feedback.
- 2026-11-01: One-line quick add on Today (from early feedback that Hearth
  felt tedious): type "coffee 4.50 venmo 9am, met jake 8pm, got paid 200" and
  Hearth makes the right entries, with a preview first; detailed forms stay
  open below.
- 2026-11-01: "Ask someone" requests in Chores: anyone, kids included, can ask
  one person in the circle for something; they accept or decline. Chore
  wording is neutral ("Add to the chore list").
- 2026-11-01: Sign-in page centrepiece: a larger twin with a desk mug that
  bobs and blinks, teddy-bear eyes everywhere, and faint doodles around the
  page.
- 2026-11-02: Real circles (step 4a): signed in, you create circles (name and
  your role), can be in several and switch between them; each circle's
  members and chores live in the database and sync live; database rules let
  only members see a circle. The in-browser demo remains for the tests.
- 2026-11-02: Roles: Parent, Partner, Kid, Sibling, Grandparent, Friend,
  Roommate, Other (Ashvika found three too limiting); only Kid is limited.
- 2026-11-02: Invites (step 4b), like Life360: a 6-letter code and a link,
  sent by share sheet, copy or email; the person signs up if needed, sees
  "Join Jain family?", picks their own role (the inviter's is only a
  suggestion) and accepts or declines. "Have a code?" for typed codes. Codes
  last 7 days; database rules refuse joining without a real code.
- 2026-11-23: Google Calendar keeps up: reloads every 10 minutes and on returning to the tab, plus a
  Refresh link. Google events get **Add as a task** and **Make a chore** (awaiting Ashvika's check).
- 2026-11-23: Admin page (only Ashvika's verified account) with a user list, locked in the database
  rules; security headers (CSP, no framing); 48 rules attack tests (awaiting Ashvika's check).
- 2026-11-23: History opens on the calendar. Google Calendar stays connected through a small free
  Vercel server (hearth-api-silk.vercel.app) that renews Google's hourly key (awaiting Ashvika's check).
- 2026-11-23: Accessibility: skip link, keyboard focus in the tour and pop-ups, page titles, darker clay
  text (WCAG AA), reduced motion, **Simple** view; browser tests in Chromium, Firefox, WebKit and iPhone
  (awaiting Ashvika's check).
- 2026-11-26: Documents tab: a linked Google Drive folder (names only), previews, a safety checklist and a
  naming helper (✓ Nov 28: Ashvika linked their folder, "it looks good").
- 2026-11-28: Documents refresh on their own every 15 minutes and on returning to the tab; smart folder
  hints from file names: **Tidy up** (loose files → their folder), **Folders you might add**, and
  **Goes in** in the naming helper (✓ Nov 28: Ashvika checked the smart folders); **My Drive** to browse
  every folder (✓ Nov 28); auto-refresh ✓ Nov 29.

- 2026-11-29: **My chores**: a personal chore list anyone can add to (kids too), separate from the
  circle's; grown-ups move chores between the two; Google's **Make a chore** adds to My chores (awaiting
  Ashvika's check).
- 2026-11-29: **Ask someone with my chores**: tick any of your unfinished My chores in Ask someone to send
  them as requests in one go; they stay on your list tagged "asked …" (Ashvika checked it Nov 30).
- 2026-11-30: **Tour once per account**: "seen the tour" is saved in the account, not just the browser
  (awaiting Ashvika's check).
- 2026-11-30: **Notification chime and pop-ups**: a chime (3 to choose from, volume, mute) when something
  new reaches the Inbox, and the computer's own pop-ups while Hearth is in the background (awaiting
  Ashvika's check).
- 2026-11-30: **Asked about notifications once per device**, after the tour (awaiting Ashvika's check).
- 2026-11-30: **Inbox chore buttons**: requests show Accept / Decline, new chores Claim / Skip; answering
  clears the message (awaiting Ashvika's check).
- 2026-11-30: **App-style pop-ups**: who and what as the title, the detail underneath, no emoji (awaiting
  Ashvika's check). Next: Accept / Decline on the pop-up itself.
- 2026-12-01: **Pay with Venmo / Cash App / PayPal**: a Pay button on money asks and chore pay opens a
  window with the person's apps; each opens the app filled in (awaiting Ashvika's check).
- 2026-12-04: **Tour after a long break**: Hearth notes each visit in the account; 4+ weeks away and the tour
  shows once more, opening with "Welcome back". Localhost has a test button to pretend 5 weeks passed. Checked by Ashvika.
- 2026-12-07: **No check on your own chore**: whoever added a chore and did it themself skips "Waiting for a
  check" (awaiting Ashvika's check).
- 2026-12-07: **Take back a request, or do it yourself**: on Your requests, **Take back** cancels it (and
  untags "asked …"), **I'll do it** makes it yours; either way it leaves their Inbox (awaiting Ashvika's check).
- 2026-12-10: **Safety check**: no secrets in git, its history or the built app; the server's checks hold.
  Fixed: a Google key cached in a tab is now tied to one account; signing out waits for saves, then clears
  this browser's Google keys and offline database copy; rules close four gaps (see Problems) (awaiting Ashvika's check).
- 2026-12-10: **Easier for someone in a hurry** (from walking through the demo as a busy, non-techy user):
  "yesterday" in the one-line add; "lunch 12" means 12 PM with a "Meant $12?" switch; Today opens with one
  Add (details under More options); Help and Dark buttons with words; on phones the pages sit in a bar at
  the bottom; the tour is 11 cards instead of 23; Chores shows requests and approvals first; chores can be
  added in one line ("dishes $2 friday, trash every day, laundry no check") (awaiting Ashvika's check).
- 2026-12-10: **Keep as one chore**: Ashvika asked for a chore with several parts ("clean room, make bed,
  vacuum") to stay one; a checkbox appears once the line has a comma, unticked so it splits by default, as
  Ashvika chose (awaiting Ashvika's check).
- 2026-12-10: **My chores in one line, and rows that wrap**: My chores gets the same one-line box and Keep
  as one chore (one shared ChoreLineForm; pay and check words stay in the name, as My chores has neither);
  in a narrow window, buttons in a row move under the words instead of squeezing them to one letter per
  line; Money no longer widens the page on a small phone (awaiting Ashvika's check).
- 2026-12-27: **No email in the code**: Ashvika asked to hide it, even on the live site. The admin is now an
  account ID in a private `admins` list that only the Firebase console can change (awaiting Ashvika's check).
- 2026-12-29: **A new link, hearth-log.web.app**: Ashvika wants people to use Hearth, so a link without their
  name (`hearth` and `hearthlog` were taken). The old link shows the same app, so sent invites still work
  (awaiting the deploy and Ashvika's check).

## Next

**Next up (Ashvika's order, Nov 23):** 1. ~~Accessibility pass~~ (built Nov 23, awaiting Ashvika's
check). 2. ~~Live bank linking with Plaid's free test mode~~ (built Nov 23, awaiting Ashvika's check;
real banks need Plaid's production approval). 3. "Pay with
Venmo / PayPal / Cash App" on a chore that's checked and owed: opens the app with the amount and note
filled in (Hearth still never moves money; Zelle and banks can only be opened, not filled in).
4. ~~Documents tab~~ (done Nov 28), with smart folder hints (built Nov 28, awaiting Ashvika's check).

**Checks waiting:** see [CHECKS.md](CHECKS.md). Since Nov 16 Ashvika checks in bulk, so a
new feature breaking an older one shows up; features there are built and committed
but not yet checked.

**Queue (2026-11-07), from everything agreed but not yet built.** Ashvika
named circles and the calendar as the priorities.
1. ~~Save the built-but-untried work: password checklist, History calendar.~~ (Done Nov 7.)
2. ~~Capitalise the first word as you type, with an off switch; spell-check.~~ (Done Nov 8.)
   ~~A "Remove? This can't be undone" popup on entries~~ (done Nov 8: popup, not inline,
   because "no one can mindlessly push any buttons"; Keep is the dark button).
3. ~~Calendar, part 2~~ (done Nov 8): chores and coming-up items, Show checkboxes in
   pastels, preview chips like Canvas, Day/Week/Month views like Google Calendar, the twin.
   Chores sit on the day they were added until Phase 2 records claimed and done times.
4. Adding people to circles: ~~invites work once (accept or decline), and the inviter sees
   each answer live; a decline shows no name~~ (done Nov 8). Also done Nov 8: the creator
   chooses whether others may invite; ages (own age, a Kid's set by the inviter, only the birth
   year kept); remove and leave (a grown-up must stay with kids); cancel an invite;
   Inbox slice 1 (unread count, circle news). Next Inbox slices: invites by email,
   chores and requests, repeating money, reminders.
   Also done Nov 8: a name for the Other role ("Aunt"); Inbox auto-clear (1 day to Never).
4b. Profile (Nov 8–9): ~~twin avatars with spiral cheeks, name and age set once for every
   circle, settings moved in~~ (done, checked). **Account card built Nov 9, not yet
   tried by Ashvika** (change password, change email, add a password or connect Google
   as a second way in instead of a recovery email). Check: add a password on the Google
   account, sign out, sign in with Gmail and that password.
   Removing a circle (Nov 9–12): only its maker; chores kept as history (Ashvika's
   choice); it vanishes from everyone's picker into **Past circles**. Confirm by typing
   the name, then a one-time **email link** (Ashvika found the Google re-sign-in "too
   easy"; a 6-digit code needs Firebase's paid plan). Leave circle uses the same steps.
   Remove worked in the app (with the Google version); **the email-link version is not
   yet tried** (needs "Email link" on in the Firebase console; unknown whether it works
   for a Google-only account).
   Money asks (Nov 12, from the "ask what would change" lesson): a casual ask in the
   Inbox with Fulfilled / Deny, kept low-key because "formal makes it awkward"; no money
   book changes yet. Ashvika checked it after deploying the rules. Nov 16: a fulfilled
   ask now goes into both books (money out for the sender, money in for the asker), each
   written by its owner; check waiting in CHECKS.md.
   Invite by email into the Inbox (Nov 16): to a verified email only, and the inviter
   isn't told whether the email has Hearth (privacy). Check waiting in CHECKS.md.
   Download my data as CSV (Nov 16), from Profile. Check waiting in CHECKS.md.
   Hand a circle over to another grown-up (Nov 16). Check waiting in CHECKS.md.
4c. Testing pass (Nov 16): bad-input fixes, the save-loop fix, a #demo for visitors
   (kept in production on purpose, limited: nothing saved), step-by-step chore rules and
   verified Inbox senders. The rules pass 17 attack tests in Firebase's local emulator
   (npm run test:rules); deploying them is Ashvika's step.
5. ~~Autofill suggestions from your own past entries and chores~~ (done Nov 9: tappable chips,
   not the browser's dropdown, so they match Hearth's look on every browser).
6. Then the roadmap below: 4c, the shared money book, Phase 2 onward.
7. ~~Read-only bank linking~~ (Nov 16: as **statement import**, Ashvika's choice; Plaid would need
   Firebase's paid plan for a server and holding bank access. Check in CHECKS.md.)

The roadmap (agreed 2026-10-26). Each phase ends with something to show.
Do the phases in order; finish one before starting the next.

**Phase 1, real accounts and a link (Oct 27 to Nov 9).** Everything later
depends on it, and the less code there is, the cheaper the move.
1. ~~Firebase project~~ (done: hearth-ashvika, Firestore in nam5).
2. ~~Sign in with Google and with email and password; sign out.~~ (Done.)
   A nicer sign-in page, footer and privacy policy are done too.
3. ~~Move money and day log to the Firebase database.~~ (Done.)
4. Real circles, in three slices: ~~4a the circle and chores in the database~~ (done);
   ~~4b invites~~ (done) like Life360 (a short code and link, shared through the phone's
   share sheet or an email the inviter sends from their own mail app; sending
   email from Hearth's servers needs Firebase's paid plan); 4c chore pay
   across accounts (~~chore pay in both books~~ done Nov 16) and ~~viewing a kid's page~~
   (done Nov 16 with Phase 3).
5. ~~Publish Hearth to a link.~~ (Done early, to get feedback.)
6. ~~**Shared money book per circle (after 4c).**~~ (Built Nov 16; check in CHECKS.md.) Everyone keeps their own
   money book. Each circle can choose separate books only, or also a shared
   book for group money: shared bills like rent and groceries, a household
   budget. A shared expense is something the person ticks to split; it is
   never split by default, because "sometimes people don't want to ask for
   money". **Show:** someone opens the link on their
   phone, joins a circle, and claims a chore.

**Phase 2, finish chores (Nov 10 to Nov 16).** Built Nov 16; checks waiting in CHECKS.md.
1. ~~Kid requests~~ (done earlier, as "Ask someone"): a kid asks a parent to do something; if accepted, it joins
   the parent's list with no pay.
2. ~~Allowance: a repeating amount from a parent to a kid.~~ (Built Nov 16; check in CHECKS.md.)
3. ~~Fair share: a minimum number of chores per kid~~ (built Nov 16; check in CHECKS.md).
   Auto-divide left out: it means claiming chores for kids, which the rules block on purpose.
4. ~~Optional due date and time on a chore~~ (built Nov 16; check in CHECKS.md) ("Dishes, by 7:00 PM"), shown on
   the chore and highlighted when overdue; each chore also records when it was
   claimed and finished. Ashvika: "pretty helpful but it is supposed to be
   optional".

5. ~~Inbox reminders~~ (built Nov 16): chores due soon or late, repeating money due tomorrow.

**Phase 3, who sees what (Nov 17 to Nov 23).** Built Nov 16 with real enforcement (option B,
Ashvika's choice over a kid-controlled copy); viewing a kid's page from 4c too. Check in CHECKS.md. Kids choose what to show
and hide; age limits how much they may hide (under 13: nothing; 13 to 15:
day log; 16 to 17: also spending, entries and loans, but not the total
balance; 18 and over: anything). Enforced by the database's access rules,
not just hidden on screen.

**Phase 4, feedback and polish (Nov 24 to Dec 7).** Other people try it and
give feedback; fix what they find. Then, as time allows: ~~dark mode
redesigned~~ (done Nov 16), a nicer flame for the icon, Hearth's "twin" mascot (an original
white mound character inspired by the "Twin, you want a cookie?" meme, shown
in empty states with captions like "Twin, dishes?"; done early, Oct 27), and ~~installing Hearth
on a phone's home screen~~ (done Nov 16).

**Phase 5, finishing (Dec 25 onward).** Hearth is now Ashvika's own project. Their order, one step at a time:
1. ~~Rewrite CLAUDE.md and PLAN.md for a personal project.~~ (Done Dec 25.)
2. ~~Search every file for secrets, commit, and put it in a new private GitHub repository called hearth.~~
   (Done Dec 25: no secrets in the files committed; real settings stay in ignored `.env.local` files.)
3. Deploy. Rules: done Dec 25 (the live ones were already current). App: done Dec 25, with the Dec 23 package
   security fixes. Still to do: the Vercel server.
4. Do the 10 most important unticked checks in CHECKS.md and fix what breaks.
5. A weekly GitHub check that finds packages with known security problems, runs the tests, and opens a pull
   request for Ashvika to accept.
6. Write the README, then decide whether to make the repository public.

**From the Dec 10 safety check (Ashvika's call):** in Google Cloud, limit the browser key to Hearth's own
sites (APIs & Services → Credentials → the Browser key → Website restrictions), and in Firebase turn on
email enumeration protection (Authentication → Settings; done Dec 10). Invite codes went to 8 letters (Dec 10).

## Decisions

- 2026-12-07: **Requests can be taken back.** Ashvika: "there should be a way to udo the request and or claim it
  by hemseleves and maybe the notification can even dissapear". Request notes now have a set name
  (`request_{choreId}`), and a new rule lets only the asker delete that one note, without being able to read
  it (so it never shows whether it was seen). Older notes keep the Inbox's "no longer needed" + Clear.

- 2026-12-07: **The adder doing their own chore skips the check.** Ashvika claimed their own "Water plants"
  as a parent and it sat in "Waiting for a check": "if its doe by me why should it need a check". The rules
  also stopped anyone approving their own chore, so a lone grown-up's chore waited forever. Options: skip for
  the adder only (chosen: "anyone can skip the check if they added the chore and claimed it themselves") or
  for any grown-up. Changed in `markChoreDone` and the rules, with a rules test.

- 2026-12-04: **Tour returns after 4 weeks away.** Ashvika wanted the tour for new accounts, on request, "and
  maybe if the user logs in afer weeks"; chose 4 weeks. The last visit is kept with the tour note in
  `users/{uid}/private/tour` (only they can read it), so it works across devices. To test without waiting,
  a localhost-only button sets the last visit to 5 weeks ago (Ashvika's idea: "manipualte so that the
  last visit was long ago").

- 2026-12-03: **License: PolyForm Noncommercial 1.0.0.** Ashvika wants people to use Hearth for themselves and
  take inspiration (circles included), but not fully open source and not sold: "using it commercilly is
  wrong… we want it to reach people in its purest form". Considered no license (all rights reserved) and
  open-source ones (MIT, GPL). The dependencies (MIT/Apache in the app) don't constrain it.

- 2026-12-01: **Pay links, not payments.** Ashvika: "open venmo or banking app an dit just leads you? no
  api… werenot the ones handling transactions". Options: handles in Profile so links fill in who and how
  much (chosen), or a plain "Open Venmo". A payments API was ruled out: Venmo has none, PayPal's needs a
  business account, and Hearth would be moving money. A page can't show Venmo or a bank inside a window
  (they block it), so Pay opens a small Hearth window to choose the app, which then opens. Handles live in
  `users/{uid}/sharing/pay` (new rule: people in my circles read; only I write), checked against each
  app's name rules so a link can't be bent elsewhere, and the button shows the name to check before
  paying. Hidden for under-13s. Banks and Zelle have no shared link, so they get a hint. Ashvika also
  asked for a "Didn't open? Allow pop-ups" line and noted ad blockers: added, with Copy link and plain
  class names.

- 2026-11-30: **No OK next to Accept.** Ashvika found Accept and OK side by side confusing. OK only cleared
  the message; now answering clears it, and a new chore you don't want has Skip.

- 2026-11-30: **Offering notifications on sign-up and on each new device.** Ashvika wanted the computer's
  permission box to pop up while making an account and when signing in on another device. Browsers ignore
  or quietly block a permission box that appears on its own (Safari needs a button press), so Hearth shows
  a "Get notified?" card once per device, after the tour; **Turn on** opens the browser's box.

- 2026-11-30: **Notification sound and pop-ups.** Ashvika: a request makes a chime; "i can choose to mute
  th app… if the laptop is in dnd or silent… the chime wont be there… choose the kind of chime and how
  loud… pop up notifications… justlike imessages". A web page can't tell whether Do Not Disturb is on, so
  while Hearth is in the background it uses the computer's own pop-up and sound, which Focus silences;
  while you're looking at it, Hearth's own chime plays (the Mac's volume and mute still apply). Chimes are
  made in the browser (no sound files). Settings are per device, like other apps. Sound on by default at
  40% (Ashvika wanted it, with mute); pop-ups off until turned on, because the browser has to ask.
  Pop-ups only work with a Hearth tab open; with Hearth closed it would need push notifications through
  the server, left for later. Ashvika's email digest idea is next after this.

- 2026-11-30: **Tour remembered in the account.** Ashvika saw the tour on every sign-in. It was only
  remembered in the browser's storage, which is lost in Incognito, another browser, or when the storage is
  full (localhost's was, on Nov 16). Now also saved in `users/{uid}/private/tour`, owner-only like the rest
  of the private area; signed in, the tour waits for the account's answer so it never flashes up.

- 2026-11-29: **Kids share their chores through Ask someone.** Ashvika: "what if even fr kids we have an
  option to move to circle by the way of asking someone… a kid can even just tick the existing ones to send
  a request". Ashvika chose that sent chores **stay** in My chores, tagged "asked Mom", rather than leave
  the list, and that everyone (not only kids) gets the tick list. No database rule change: a request
  could already carry a due time. A separate person picker for each ticked chore was considered and
  dropped: sending to two people is just two quick sends, and a dropdown on every line makes the card bulky.

- 2026-11-29: **Two chore lists.** Ashvika: "add as a chore should let anyone to add personal chors for
  their own list, the shared list should be seperare and there kids shouldnt be allowed to add directly but
  adults can and adults can add to their personal list and can move chores from one list to the other".
  My chores live in each person's private area (`users/{uid}/myChores`), so nobody else can read them, not
  even a grown-up in a kid's circle. No pay or claiming there: just tick. Moving to the circle fills in the
  circle's add form, so the pay and check can be set, rather than moving with no pay in one tap. Google's
  **Make a chore** now goes to My chores, so the "not in a circle" warning is gone. Ashvika's idea of
  ticking several events to make chores in bulk is parked until they decide what done looks like.

- 2026-11-28: **Each signed-in page has its own address** (`#money`, `#documents`…). Ashvika noticed the
  address never changed when switching pages; the page used to be remembered inside the tab, so Back
  and bookmarks didn't work. Now they do. The demo keeps the old way, since it already lives at `#demo`.

- 2026-11-28: **Smart folders from names, as hints.** Ashvika asked for "smart folder recommendations"
  and picked all three kinds: tidy-up hints, a "Goes in" line in the naming helper, and missing folders.
  Hearth only reads names (`drive.metadata.readonly`), so hints come from words in the name ("Passport" →
  Identity; "renters insurance" → Home before "insurance" alone, which gives no hint), and moving a file
  stays in Google Drive. Ashvika found "Tidy up" unclear, so it became "Suggested spots for loose files".
  They asked for drag-and-drop and New folder in Hearth; that needs Google's "edit and delete all your
  Drive files" permission, so if Hearth's key leaked someone could change or delete anything. Ashvika
  chose to stay read-only, with an **Open this folder in Google Drive** button instead. They also wanted
  to see all their folders: **My Drive** at the start of the path. That needs no new permission (the
  names-only access already covers the whole Drive); it only shows more names on screen. Auto-refresh every 15 minutes, like the calendar, chosen by Ashvika ("15-20 mins").

- 2026-11-26: **Documents: a linked Drive folder, names only.** Ashvika wanted to link a folder of
  documents, view it in Hearth, and go to Drive to download or change files, in its own tab the circle
  never sees, with an interactive safety guide and a naming guide, in the demo too; and not to store
  anyone's documents ("thats risky"). Chose `drive.metadata.readonly` (names and details, never contents)
  over full read access (Google's "restricted" scope needs a paid security review) and over plain links
  only (couldn't show what's in the folder). Previews use Drive's own preview, which some browsers
  (Safari) block inside other sites, so "Open in Google Drive" is always beside it.

- 2026-11-23: **Live bank linking through Plaid, test mode first.** Ashvika wanted it via the Vercel
  server. Plaid's secret and each bank key stay on the server side (the key is locked to the account and
  to "bank"); read-only; the same review list as statement files. Real banks wait on Plaid's approval,
  so statement files stay as the way that works with real banks today. The server's shared checks
  (Hearth's sites, signed in) moved into one helper used by both endpoints.

- 2026-11-23: **Accessibility for disabled people, in every browser.** Ashvika's priority is keyboard-only
  use, then screen readers and readable contrast, in all browsers, "especially for the specially abled".
  Ashvika also asked for a way to remove harsh graphics and decoration: **Simple** view. It's a word
  button at the top (an icon of three lines looked like a menu), so people who need it find it, also in
  the demo; Profile → Settings has it too. Colours that carry meaning stay in Simple view.
- 2026-11-23: **One dark mode switch.** Ashvika asked why there were three dark-mode options and wanted
  one toggle. Dropped "Match my device"; Profile → Settings now has an on/off Dark mode switch, the same
  as the moon button.
- 2026-11-23: **An accessibility guide people can find.** Ashvika: "otherwise how will the user know" to
  use Tab. Added a footer link on every page to a short guide, a link in Profile → Settings, and one
  line on the tour's first card.

- 2026-11-23: **A small server on Vercel (free, no card) for Google Calendar.** Ashvika wanted the
  calendar to stay connected, not ask every hour. Staying connected needs Google's secret, which must
  not be in the browser, so it needed a server. Chose Vercel over Firebase Functions (those need a
  card) and over a one-tap hourly reconnect (not continuous). The renewal key is locked to each account
  so Hearth can store it without being able to use it. The same server can later hold Plaid's key.

- 2026-11-23: **Admin locked in the database rules, not just hidden.** Ashvika wanted only their
  verified account to see users, nobody making themselves admin, no URL tricks, no XSS, no secrets in
  git. The admin sees only a user list each person writes about themselves (name, email, joined, last
  seen, circles), not anyone's entries: enough to run the app, without reading private logs. Firebase's
  full sign-in list needs a paid server, so it stays in the Firebase console. The Firebase web key has
  to be in the browser (it names the project; it isn't a password); the rules are the protection, and
  the key can be limited to Hearth's own sites in Google Cloud.

- 2026-11-23: **Google events become chores or tasks only when you press a button, never by
  themselves.** Ashvika asked about sorting events into chores and tasks; sorting by itself would be
  guesswork from a title, and would make two copies that drift apart. Ashvika chose a button on each
  event. Reload every 10 minutes (Ashvika thought 2 was a lot) plus on returning to the tab.

- 2026-11-22: **No live bank linking for now.** Plaid needs a server for its secret key; Firebase's
  server functions need a card, which Ashvika didn't want. Chose better file import (OFX/QFX/QBO as
  well as CSV). Kept for later: a free Vercel function (no card) holding Plaid's key, Sandbox banks first.

- 2026-11-22: **Calendars in, Gmail out.** Ashvika wanted meeting invites in Hearth. Built a .ics file
  import (no setup) and read-only Google Calendar (invites sent to Gmail land there anyway). Gmail
  itself skipped: Google's strictest permission, a paid security review, and too much private data.

- 2026-11-16: **Sharing and granted privacy.** Grown-ups share nothing by default and tick what to
  share (Ashvika: "same for me if im in a family"; 18 and over "fully chooses what they wanna show
  (includes showing the total balance or not)"). A grown-up can let an under-13 hide their day log
  (Ashvika's partner: visible "unless the parents change it"). Nobody under 18 can change their own
  age any more, found by the rules attacks.

- 2026-11-16: **Bank linking as statement import.** Options were importing a CSV statement (free,
  no server, nothing sensitive stored), Plaid in test mode, or real Plaid (paid Firebase plan for a
  server, Plaid approval, holding bank access). Ashvika chose the import.
- 2026-11-16: **Calendar upgrades** (all four Ashvika picked): the Day view as an hour timeline with
  to-dos dashed, add to or plan any day, due chores ahead of time with late ones in clay, swiping.

- 2026-11-16: **Dark mode redesigned**, replacing "light only for now" (Oct 16): warm browns and
  cream, following the device by default, with Light/Dark in Profile → Settings.

- 2026-11-16: **Privacy enforced by the rules (option B).** Ashvika chose real enforcement over
  the kid's Hearth copying what it shares (simpler, but a kid could stop sharing, so "under 13
  can't hide" would only be on screen). Each account keeps a protected circle list the rules
  guard; a page is readable part by part by a grown-up in one of the first 4 of those circles.
  Limits: the total balance a 16 to 17-year-old shows is saved by their own Hearth; an account
  from before the list starts it itself once.

- **2026-10-13, what to build:** "Hearth for one", with the circle later.
  Considered continuing the family prototype as is (needs accounts and a
  family using it before Ashvika could use it) and a plain nightly close-out
  (risks being a prettier spreadsheet). Ashvika wanted a mix: built on the
  prototype's idea, but newer and something they would use themselves.
- **2026-10-13, entry over recall:** the spreadsheet's problem is the effort of
  filling it in, so entries are jotted as they happen and the snapshot is
  built from them.
- **2026-10-13, Hearth records money and never moves it.** Ashvika first wanted
  Zelle autopay to the teen on validation and a read-only bank link, with
  maximum security. Zelle cannot be triggered by an app like this, and a bank
  link means holding access to bank data. Instead a validated chore raises the
  teen's balance, the parent pays outside the app and marks it paid, and bank
  balances are typed in if wanted. Ashvika agreed: "it actually does make a
  lot of sense."
- **2026-10-13, privacy by age stages, not a 1 to 10 scale.** Ashvika's partner
  suggested privacy that loosens as a child ages, with a level out of 10.
  Claude proposed three age stages with per-category switches because scale
  levels are hard to give meaning. Ashvika has not objected; confirm before
  building stage 3.
- **2026-10-13, platform:** web app, because Ashvika switches between devices
  and anyone can open a link. Stack is TypeScript, React and Vite
  (Claude's choice, a small mainstream stack).
- **2026-10-13, collaboration style:** Explained. Ashvika's aim is to learn the
  basics of building with AI and gain real technical depth, not only to
  end up with an app.
- **2026-10-16, light mode only for now.** Ashvika did not like the dark mode
  carried over from the prototype ("light mode is nicer"). Chose to ship light
  only and redesign dark mode later rather than rework it mid-milestone.

- **2026-10-18, balance is in minus out, from $0.** Ashvika wanted a daily
  and all-time total like a stock trading page. Negative means spending was
  more than income. No starting balance: "better to just start from 0."
- **2026-10-18, totals keep in and out separate** alongside the net, so a day
  with $12 in and $12 out shows both, not only $0.
- **2026-10-19, repeating entries before loans.** Ashvika chose to build
  auto-add next; loans stay in milestone 1.

- **2026-10-27, data model ready for privacy.** Each entry is saved with a
  privacy category (day log, spending, loans), so later rules can let a parent
  read only the categories a kid shares. Ashvika confirmed parents must be
  able to see chosen parts of a kid's data; that comes with circles (step 4)
  and privacy (Phase 3).
- **2026-10-27, sign-in page style.** Ashvika found the first version bland,
  then a two-column version "forced and simple but at the same time
  cluttered", and wanted it "iconic like GitHub": one centred column, Google
  below email, less rounded corners, and a lighter "New to Hearth?" box. The
  preview cards were dropped for one line about the app. Copyright is
  "Hearth" as a brand.
- **2026-10-26, a fixed roadmap.** Ashvika found choosing features one at a
  time "very unproductive", so the remaining work is set out as phases with
  dates. Accounts come first because privacy, invites and the shared link
  all depend on them, and moving less code to the database is cheaper.
- **2026-10-20, login before going online; chores before login.** Ashvika
  chose to build sign-in before publishing, and chores before sign-in while
  the Firebase project is not set up yet. Firebase was picked for hosting,
  sign-in and the database because one free service covers all three (the
  repository was private, so GitHub's free hosting was not available).
  Sign-in will offer both Google and email and password.
- **2026-10-20, chore payment is a debt until paid.** Hearth records money and
  never moves it, so an approved chore shows as "Mom owes Sam $5" with a note
  of what for, and balances change when the payment is recorded. Ashvika
  chose this over crediting the kid at once ("B is better obviously").
- **2026-10-20, who creates chores.** Everyone except kids; kids send requests
  that a parent can accept onto their own list, without an incentive.
- **2026-10-19, loans are money entries.** Ashvika wanted loans to change the
  Balance, partial paybacks with notes ("initial installment was this"), and
  one row per person showing both who lent and who gave. Tagging ordinary
  money entries with the person and loan type does all three.
- **2026-10-19, one flexible repeat setting.** Ashvika asked for every 2
  days, every 2 weeks, monthly, yearly, and a custom option such as 6 months.
  "Repeat every N days/weeks/months/years" covers all of them, plus an
  optional end date for rules that last a set time.
- **2026-10-19, History filters.** Ashvika wanted at least 6 months of history
  and a week view. "Money only" was unclear to them, so it became a Show
  switch (All / Money / Did). Totals sit in thin outlined boxes; Net has no
  outline and is larger, because heavier boxes looked cluttered.

- **2026-10-26, Money gets its own tab.** Ashvika wanted money cards apart
  from the day log; Today keeps a slim balance line ("a snapshot of the basic
  balance yes but not detailed").
- **2026-10-26, privacy is the kid's choice within an age limit.** Kids choose
  what to show and hide; age only limits how much they may hide, and at 18
  they may show everything or nothing, including the total balance.

- **2026-11-01, less typing first.** Early feedback said people would
  find Hearth tedious; Ashvika chose to make logging less manual before
  anything else. One line, several things split by commas, and the box says
  so. Detailed forms stay open by default so nobody is confused.
- **2026-11-01, requests instead of "giving out" chores.** Kids could only
  take chores; Ashvika wanted them to send respectful requests to anyone in
  the circle, and partner circles to share a list, so the wording is neutral.

- **2026-11-02, the invited person picks their own role.** Ashvika wanted the
  inviter's role to be only a suggestion. Noted risk: a kid could pick Parent;
  fixed Nov 16: whoever made the circle can change someone's role.
- **2026-11-08, calendar design:** Ashvika shaped it step by step: Show and When as
  checkboxes "so the user can mix and match"; a pastel per kind; previews instead of
  numbers; day log moved from peach to butter yellow because peach "feels like money
  out"; then When was replaced by Day/Week/Month views like Google Calendar. Previews
  show on phones too (one chip and "+2"), after hiding them on phones proved wrong.
- **2026-11-08, Remove confirmation:** a popup rather than an in-row question, so
  "no one can mindlessly push any buttons"; Keep is the dark, default button.
- **2026-12-10, signing out:** Ashvika asked for every privacy gap to be closed. Signing out now also wipes
  Hearth's offline copy from the browser and reloads, so the next person on a shared computer can't read
  it. If changes haven't reached the cloud within 5 seconds, it asks before losing them rather than
  waiting forever offline. Left for Ashvika to decide: longer invite codes (6 letters now, easy to type,
  but guessable with enough tries), and two Google Cloud settings only they can change (see Next).
- **2026-12-10, 8-letter invite codes:** Ashvika chose 8 over 6 ("8 is better"): about 850 billion codes
  instead of 887 million, so guessing a live one isn't practical; a little more to type. Old 6-letter
  codes still work until they expire.
- **2026-12-10, easier to use:** Ashvika: users shouldn't "put wayyyyy too much efforts in navigating and
  using". Walking through the demo as a hurried user found 8 snags. Ashvika's choices: "lunch 12" is
  ambiguous, so "by default we can do it lunch at 12 pm" with the money reading as a one-tap switch (a
  number over 12 is the dollars); a shorter tour that "should be enough" (one card per page); and the
  bottom page bar ("makes sense"). Chores puts what needs you first and forms last, so nobody scrolls past
  three forms to approve something.

## Problems

- 2026-12-01: **localhost wouldn't load** ("Couldn't load your Hearth", then a blank page). The log showed
  `QuotaExceededError` on `firestore_clients_…`: Chrome's localStorage for localhost was full, and the
  database crashes when it can't write its tab notes there. Fix: before the database starts,
  `makeRoomForTabNotes` checks for room and, if full, removes only the database's own `firestore_` notes
  (it remakes them). Quick fix for a stuck browser: Site settings → Delete data.

- 2026-11-30: **Continue with Google stopped working** (localhost and live), showing "email and password
  don't match". Cause: Firebase's Google setting had no client secret (the old one was disabled in Google
  Cloud). Fix: Ashvika put an enabled secret into Firebase → Authentication → Google → Web SDK
  configuration. Hearth now says "Google sign-in isn't working" for that error from the Google button.
  Deleting the disabled secret then broke Calendar and Drive (the server answered 502: Google refused to
  renew), because Vercel still had that secret. Fix: a new secret in Google Cloud, typed into Vercel by
  Ashvika (`vercel env add GOOGLE_CLIENT_SECRET`), then `vercel --prod`. Lesson: Firebase and Vercel each
  keep their own copy of the Google secret, so changing secrets means updating both.

- 2026-11-23: After allowing more than one bank, Ashvika's bank showed twice: moving the old single link
  into the new list ran twice at once (React runs start-up effects twice in development). The move now
  writes to a fixed spot, and the same locked key saved twice counts as one bank (extra copies removed).

- 2026-11-23: Closing the tour scrolled the page past the header (it moved the keyboard to the page
  content and scrolled there too). Now it moves the keyboard but keeps the page at the top; a browser
  test checks the header stays in view.

- 2026-11-23: The first server deploy crashed on every request (ERR_MODULE_NOT_FOUND): Vercel's Node
  needs `.js` on imports between the server's own files. Added them; the live server then refused
  other sites, signed-out and fake sign-ins as it should.

- 2026-11-16: **Save loop between tabs.** On Nov 13 at 12:33 AM, two open tabs on
  different dates kept undoing each other's "filled through" on repeating items:
  ~377,000 saves in 3 minutes. They filled the browser's storage, so the app hung on
  "Loading your Hearth…". Found while trying to break the app. Fix: "filled through"
  only moves forward (also enforced by the rules), and tabs recheck the date each minute.
  The pane's Firebase cache was cleared (Ashvika agreed), which signed it out.

- **2026-10-19, "the salary only showed for Sep 19".** The rule had been saved
  with a start of Sep 18, and both Sep 18 and Oct 18 were added correctly; they
  just weren't visible, because only today's entries could be seen. Building
  History resolved it.
- **2026-10-26, "it doesn't show Mom owes Sam".** The chore had been saved
  with no pay, because the pay box was narrow and easy to miss, so approval
  correctly owed nothing. Fixed by making the box full width and labelled
  "Pays ($)".
- **2026-10-27, "the time thing hasn't changed".** Entries were saved without
  the picked time because Chrome's time box reports "empty" until hour,
  minutes and AM/PM are all filled, and Hearth silently fell back to now.
  Fixed by showing "Finish the time (hour, minutes and AM/PM), or clear it."
- **2026-11-01, "got paid 200 doesn't come as balance".** Several example
  lines had been pasted into the quick box at once, so it read them as one
  entry. Fixed by letting commas split a line into several entries.
- **2026-11-01, tests hung for minutes.** After adding the circle code, a
  different repeat-related test froze the test run each time, though each
  passed alone. The real Firebase database code was loading inside the test
  browser and blocking it. Fixed by giving the app tests a stand-in Firebase
  (tests never talk to the real project).
- **2026-11-02, "an error every time I make another circle".** Hearth switched
  to the new circle before the database had saved the membership, so the
  database refused to show it and Hearth stopped with an error until reload.
  Fixed by switching only after the save, and retrying briefly instead of
  stopping.
- 2026-12-10: **Safety check findings.** (1) The 1-hour Google key cached in a tab wasn't tied to an
  account, so after signing out, the next person on that tab could open the first person's Drive and
  Calendar. Fixed by naming the cache after the uid; a test fails on the old code. (2) Rules gaps reachable
  from the developer tools: a kid could join with `privacyGranted` already on; a joiner could skip using up
  an invite and pass the code on; an Inbox note could carry any circle name or answer text (phishing);
  a circle's name had no limit. Each now refused, with a rules test.
- 2026-12-10: **Words stacked one letter per line in a narrow window** (Ashvika's report). Every list row
  (`.timeline-item`) was a flex row that never wrapped, so its buttons kept their width and squeezed the
  words to a 2px column. Fixed with `flex-wrap: wrap` and a 9rem minimum for the words. Checking at 280px
  also found Money widening the page to 353px on a small phone: the table's screen-reader-only "Actions"
  label was positioned outside the table's scroll box. `position: relative` on `.table-scroll` keeps it in.
- 2026-12-23: **29 known security problems in Hearth's packages** (17 moderate, 9 high, 3 critical), found with
  `npm audit` after Ashvika asked for a regular security check. `npm audit fix` took the packages Hearth ships
  to 0. 14 remain, all inside `firebase-tools` (used only on the laptop to deploy and test), whose offered fix
  is a big downgrade, so left alone. The browser tests also failed on iPhone: they looked for "Documents",
  which the phone bar has called "Docs" since Dec 10. The test was out of date, not the app.
