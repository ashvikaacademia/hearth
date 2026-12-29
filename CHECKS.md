# Checks

Ashvika checks Hearth in bulk: each new feature's check is added below as it's built,
then a bulk check does all of them plus the older features, to catch a new feature
breaking or changing an earlier one. Claude adds to this list and ticks items off
only after Ashvika says what they saw.

## Waiting for a check

Rules and the app were last deployed on Nov 16, after every feature below, so all the
"deploy first" notes are done. Live at hearth-ashvika.web.app, demo at /#demo.

Newest last. Each line: what to do, then what you should see.

- [ ] **Account card** (Nov 9): Profile → Account → **Add a password** on the Google
  account. Sign out, then sign in with the Gmail address and that password. → You're in.
- [ ] **Email link to remove or leave** (Nov 12). First turn on "Email link
  (passwordless sign-in)" in the Firebase console. Then make a circle "test2" →
  **Remove circle** → type "test2" → **Email me the link** → click the link on the same
  laptop. → Hearth opens on Circle and says "Signed in again ✓", and the circle only goes
  after you press **Remove circle**. Note whether it works on the Google-only account.
- [x] **Each page has its own address** (Nov 16; addresses Nov 28; ✓ Nov 28: Ashvika, "yeah that works"). Signed in, tap **Money** → the address
  ends in `#money`. Tap **Documents** → `#documents`; press the browser's **Back** → Money again. Refresh →
  still Money. Open `hearth-ashvika.web.app/#documents` in a new tab → Documents. Plain
  `hearth-ashvika.web.app` → Today.
- [ ] **Live demo link** (Nov 16): after a hosting deploy, open
  `hearth-ashvika.web.app/#demo` on your phone. → The demo opens with the yellow strip.
- [ ] **Money asks in both books** (Nov 16; deploy the rules first). As your partner
  account, ask yourself for $5 "for snacks". As yourself, open the Inbox, pick **Sent by**
  Venmo, press **Fulfilled**. → Your Money shows "Sent to … : snacks" −$5.00. On the
  partner account, the Inbox says "… sent the $5.00 you asked for by Venmo", "Added to
  your money", and its Money shows "From … : snacks" +$5.00, once (reload to be sure).
- [x] **Before the next two: deploy the rules** (`npx firebase deploy --only firestore:rules
  --project hearth-ashvika`). They're tested locally (21 attack tests) but not live yet.
- [ ] **Invite by email into the Inbox** (Nov 16). On your main account, Circle → **Invite**
  → in "Already on Hearth? Send it to their Inbox" type your second account's email →
  **Send**. → "Sent. If … uses Hearth, it's in their Inbox now." On the second account: if
  it's an email-and-password account, first Profile → Account → **Verify your email**,
  click the emailed link, then **I've verified it**. → Its Inbox shows "… invited you to
  join …" with **Open**, which shows the usual "Join …?" screen.
- [x] **Download my data** (Nov 16; ✓ Dec 7): Profile → Your data → **Download my data**, then open
  the file in Google Sheets (File → Import). → One row per entry with Date, Time, What,
  Kind, Amount, Paid by, Loan; money out is negative, and the amounts add up to your balance.
- [ ] **Hand a circle over** (Nov 16; after the rules deploy). In a throwaway circle with
  your second account in it as a grown-up: Circle → **Hand over** → pick them → type the
  circle's name → **Hand over**. → On the second account, the Inbox says "… handed … over to
  you" and Circle now shows them **Remove circle** and the "Other grown-ups can invite"
  switch; your main account no longer sees those.
- [ ] **Chore pay in both books** (Nov 16; deploy the rules again first). With your second
  account in a circle: you add a chore with $2 pay, they claim it and mark it done, you
  approve, then Money → "Who owes whom" → **Mark paid**. → Your Money shows "Chore pay to …"
  −$2.00; their Inbox says "… paid you $2.00 …" and their Money shows "Chore pay from …"
  +$2.00, once.
- [ ] **Shared money book** (Nov 16; after a rules deploy). In a circle with your second
  account: Circle → tick **A shared money book**. Money → "I paid 40 for groceries", leave
  Split off → Add. → "All square". Then "I paid 30 for pizza", tick **Split it** with both →
  Add. → "… owes you $15.00". On the second account's Money → "You owe … $15.00" →
  **I paid them back** → "All square" for both.
- [ ] **Due times and claimed/done times** (Nov 16; after a rules deploy). Chores → add
  "dishes" with **Due** set to an hour ago → Claim it. → "overdue · due …" in clay, and
  "claimed …". Mark it done. → "done …". History → today → the chore is listed with its
  times. Also add a repeating chore with **Due by** 7:00 PM → today's copy says "due 7:00 PM".
- [ ] **Allowance** (Nov 16; after a rules deploy). Money → Allowance → to your second
  account, $1, every 1 week, first payday a week ago → **Start allowance**. → Your Money
  shows two "Allowance to …" −$1.00 (last week and today); the second account's Money shows
  two "Allowance from …" +$1.00 and the card says "… gives you $1.00". Reload both: still two
  each. Then **Stop** it.
- [ ] **Fair share** (Nov 16; after a rules deploy). In a circle with a kid account: Chores →
  Fair share → type 2 → **Save**. → "Each kid: at least 2 a week", and "Kid: 0 of 2". As the
  kid, claim a chore and mark it done. → "1 of 2" with the bar half full.
- [ ] **Reminders** (Nov 16). Claim a chore due in a couple of hours, and add a repeating
  money entry whose next date is tomorrow. → The bell's count goes up; the Inbox's yellow
  Reminders box says "… is due …" and "…: $… goes out tomorrow." Mark the chore done. → Its
  reminder goes away.
- [ ] **Privacy by age and viewing a kid's page** (Nov 16; deploy the rules first: this one
  changes who can read accounts). Invite your second account as a **Kid** aged 14. On the main
  account, Circle → the kid's row → **View page**. → Their balance and today show, "view only".
  On the kid account, Profile → Privacy: "Hide my day log" works, spending is locked "(from 16)".
  Tick "Hide my day log". → The main account's view says "… keeps their day log private" and
  today's day log disappears; the balance stays. Also check nothing else broke: make a new
  circle and join one (both touch the new protected circle list).
- [x] **Dark mode** (Nov 16; Light by default since Nov 21; ✓ Dec 7). Opening Hearth fresh is Light. Tap the **moon** at the top right (or Profile → Settings → Appearance → **Dark**). → The whole app turns warm
  dark; walk through Today, Money, History (calendar), Chores, Circle, Inbox and Profile and say
  anything hard to read. Reload: still dark. Then back to **Light**.
- [ ] **Calendar timeline, plans and swiping** (Nov 16; add box moved to the top Nov 21). Nov 21: Ashvika saw
  the Day view's hour-by-hour timeline, adding to today at the top, and money being refused on a future day
  ("lunch 12 card"), and planning "dentist" for tomorrow (dashed) all worked. Still to check: a late chore shows
  in clay; Week chips show times; swiping changes the month on a phone.
- [x] **Import from your bank** (Nov 16; OFX/QFX added Nov 22; ✓ Dec 7 CSV). Money → Import from your bank → Choose a statement file → pick
  `samples/bank-statement-example.csv` from the project folder (or a real statement). → 5 rows, all
  ticked. Untick the paycheck, set Paid by to Card → **Add 4 to my money**. → They appear in History on
  their own days, and the balance drops. Import the same file again. → Those 4 say "already in Hearth".
- [ ] **Chores in the Inbox** (Nov 16; deploy the rules and app first). On the main account add a chore.
  → The second account's bell counts it; its Inbox says "… added …" with **Claim** → Claim. → The chore
  shows as being done by them on both accounts. Then from the second account, Chores → Ask someone →
  ask the main account. → Its Inbox shows "… asked you: …" with Accept / Decline.
- [ ] **Switch "needs a check"** (Nov 16; after a rules deploy). Add a chore with "Needs my check" ticked →
  press **Check: on** so it says **Check: off**. Claim it and mark it done. → It skips "Waiting for a check".
- [ ] **Autopay for chores** (Nov 16). Add a chore with $1 pay, tick **Record the pay automatically**,
  pick Venmo. → It says "pays automatically by Venmo". Your second account claims it and marks it done; you
  approve. → It goes straight to Finished; your Money shows "Chore pay to …" −$1.00 once, and theirs
  "Chore pay from …" +$1.00 once (reload both to be sure). Nothing under "Who owes whom".
- [ ] **Fix someone's role** (Nov 16; after a rules deploy). In a circle you made, on your second
  account's row → **Role** → Kid → Save. → Their row says Kid, and on their account kid limits apply
  (no "Add to the chore list"). Change it back. On their account (not the maker), there's no Role button.
- [ ] **Sharing your page, and Can hide day log** (Nov 16; deploy the rules and app first). Main account →
  Profile → Share with my circles → tick "My day log". Second account → Circle → your row → **View page**. →
  Today's day log shows, money doesn't. Untick it. → "isn't sharing anything yet". Then invite a Kid aged 10:
  on their row press **Can't hide day log** so it says **Can hide day log**. → On the kid's Profile, "Hide my
  day log" is unlocked; ticking it hides their day log from you. Also: a kid under 18 has no age box of their own.
- [ ] **Age when making an account** (Nov 16). In a private window, Create an account with an email,
  name and **Your age** 21. → Profile shows age 21; joining a circle fills it in.
- [ ] **Install on a phone** (Nov 16; after a hosting deploy). On your phone, open hearth-ashvika.web.app →
  Profile → Install Hearth (Android: tap Install; iPhone: Share → Add to Home Screen). → A flame icon on the
  home screen opens Hearth full screen, without the browser bar.
- [ ] **Invite by text** (Nov 16). On your phone, Circle → Invite → **Text**. → Messages opens with the
  invite and link written out; send it to yourself and open the link. → The "Join …?" screen.
- [x] **"This week" on Today** (Nov 19; ✓ Dec 7 on localhost). Today → the "This week" strip has dots on
  days with things. Tap a day. → History's calendar opens in the **Month** view with that day picked.
- [x] **Demo link up top** (Nov 21; ✓ Dec 7 on the laptop). Sign out (or a private window) on your phone. → "Just looking? Try it
  without an account ›" shows under the tagline without scrolling; tapping it opens the demo.
- [x] **Demo and guided tour** (Nov 21; ✓ Dec 7 on the laptop). Open the demo on your phone. → A filled-in
  week as Alex, and a tour card "1 of 20" starting with Welcome. Go through it with **Next**: each page is
  previewed from its tab first, then its parts are outlined one by one. Skip it, then tap **?** at the top. → It starts again. Signed in: the first visit shows
  the tour once (25 steps); Profile → Settings → **Take the tour** shows it again.
- [ ] **Calmer Today and "50"** (Nov 22; ✓ Dec 7: the switch and "50"; still to check: the tour buttons). Today has one "Capitalise the first word" switch, at the bottom
  of Add to today, and "Or fill in the details" above the second form. Type "50" in the quick line → "Money
  out · $50.00". In the tour: no Back on the first card; Back and Next the same size.
- [x] **Import a calendar file** (Nov 22; ✓ Dec 7). History → Calendar → **Import a calendar file (.ics)** → pick
  `samples/calendar-example.ics` (or export one from Google Calendar: Settings → Import & export → Export).
  → "Added 3 events". Nov 24 shows "Team meeting" at 3 PM, Nov 25 "Dentist" at 10 AM, Nov 26 an all-day
  dinner, dashed as planned. Import again → "already in Hearth".
- [ ] **Google Calendar, read-only** (Nov 22; needs the Google Cloud setup and a hosting deploy). Signed in →
  History → Calendar → **Connect Google Calendar (read-only)** → allow in the Google pop-up. → Your
  meetings show in lilac on their days and on the Day timeline; "Google Calendar" appears under Show.
  Untick it → they hide. **Disconnect** → they go. (After an hour, it asks to reconnect.)
- [x] **Google Calendar keeps up** (✓ Nov 23: Refresh is prominent) (Nov 23; needs a hosting deploy). Connected → add an event in Google
  Calendar (your main calendar) → come back to the Hearth tab. → It shows within a few seconds, without
  reconnecting. The **↻ Refresh Google Calendar** button does the same at once and shows "updated 2:14 PM".
- [x] **Google event → task or chore** (Nov 23; chore part changed Nov 29; ✓ Dec 7 Make a chore). Add an event in Google Calendar,
  come back, press **↻ Refresh Google Calendar**, open its day in History → Calendar. **Add as a task** → it
  appears in the day's entries and the event says "added to Hearth" (✓ Nov 29: Ashvika, "add as a task
  worked"). **Make a chore** → Chores opens with it at the top of **My chores** and "Added “…” from Google
  Calendar", for anyone (kids too, and with no circle).
- [ ] **Bank files: OFX/QFX** (Nov 22). Money → Import from your bank → pick `samples/bank-statement-example.qfx`.
  → 3 rows (Chipotle, Target, Direct deposit) with no "positive numbers" switch. Try **Select none**, then
  **Select all**, then Add. Import it again → all 3 "already in Hearth".

- [ ] **My chores** (Nov 29). Chores → **My chores** at the top → type "Water plants" in **To do**, pick a
  due time → **Add to my chores** → it's listed with "due …". Tick it → crossed out; untick → back. As a
  grown-up in a circle: **Move to circle** → the circle's add form below fills in ("Moving from My chores")
  → set pay → **Add chore** → it's in Open and gone from My chores. On that open chore, **Move to mine** →
  back in My chores. On the second (kid) account: it can add to My chores, has no Move to circle, and
  can't see your chores.
- [x] **Ask someone with my chores** (Nov 29; ✓ Nov 30). On the kid account → Chores → **Ask someone** → under "Or
  tick some of my chores" tick two → pick who → **Send requests** → "Sent 2 requests to …"; both are in
  **Your requests**, and still in My chores tagged "asked …". On the other account: both are in
  **Requests for you**.
- [ ] **Tour shows only once per account** (Nov 30). Sign in → no tour. Sign out and back in → still no
  tour. Open an Incognito window, sign in to the same account → no tour there either. (A brand-new account
  still gets it once.)
- [ ] **Notification chime and pop-ups** (Nov 30; ✓ Dec 7: ▶ Play and Test pop-up; still to check with two accounts: Sound off, pop-up click). Account A: Profile → Settings → **Notifications on this
  device** → pick a **Chime**, drag **Volume**, press **▶ Play** → you hear it. Click anywhere on the page
  once. Account B (another browser or Incognito): Chores → **Ask someone** → send A a request → A's open
  tab chimes. Turn **Sound** off → send another → no chime. Turn on **Pop-ups on this computer** (allow it)
  → switch A's tab to the background → send one more → your Mac shows a Hearth pop-up; with Do Not
  Disturb on, it stays quiet. Click the pop-up → Hearth opens the Inbox. (✓ Nov 30: the chime plays on a
  request. **Test pop-up** in Settings shows whether the Mac lets the browser's pop-ups through.)
- [ ] **Asked about notifications on a new device** (Nov 30). Incognito window → sign in → after the tour, a
  **Get notified?** card at the top → **Turn on** → the browser asks → **Allow** → a chime plays, and
  Profile → Settings shows **Pop-ups on this computer** on. Sign out and in again → no card.
- [ ] **Inbox chore buttons** (Nov 30). Send A a request from B → A's Inbox shows only **Accept** and
  **Decline** (no OK) → Accept → the message leaves the Inbox and the chore is in A's **In progress** on
  Chores. A new circle chore in the Inbox shows **Claim** and **Skip**.
- [ ] **App-style pop-ups** (Nov 30). With A in the background, send A a request from B: the pop-up's
  title is "B's name asked you" and underneath is just what was asked.
- [ ] **Pay with Venmo / Cash App / PayPal** (Dec 1; ✓ Dec 7: Get paid saves; still to check: the Pay window). Account B (grown-up): Profile → **Get paid** → type
  a Venmo name → **Save**. Account A: when B asks A for money (Inbox) or A owes B chore pay (Money), press
  **Pay** → a window lists B's apps with B's name → **Venmo · @name** opens Venmo with B, the amount and the
  note filled in (don't pay; just look) → **Done** → press Fulfilled / Mark paid as usual. Someone with no
  apps: the window says to pay your usual way.
  In the demo (Dec 7): the window also says "These are example names, so Venmo and Cash App won’t find them."
- [x] **Tour comes back after 4 weeks away** (Dec 4, localhost; Ashvika: "it works the way it is intended to"). Signed in: Profile → Settings → **Test:
  pretend I was away 5 weeks** → "Done…" → sign out and sign in again → the tour opens with **Welcome back** ("It’s been a few weeks…"). Finish or
  skip it, sign out and in again → no tour. **Take the tour** later starts with the usual Welcome. (The test button is only on localhost.)
- [ ] **No check on your own chore** (Dec 7; deploy the rules first). As a grown-up, add a chore with
  **Needs my check** ticked → claim it yourself → mark it done → it goes straight to Finished, with no
  "Waiting for a check". (Someone else who does it still waits for your check.)
- [ ] **Take back a request, or do it yourself** (Dec 7; deploy the rules first). Kid account → Chores →
  **Ask someone** → tick two of My chores → send to your main account. Under **Your requests**: **Take back**
  one → it's gone there, its "asked …" tag leaves My chores, and the main account's Inbox no longer has it.
  **I'll do it** on the other → it's in **In progress** as the kid's, and it leaves the main account's Inbox too.
- [ ] **Safety check** (Dec 10; deploy the rules first). Signed in, on a Hearth tab: **Sign out** → the sign-in
  screen comes back (the page reloads). Sign in as your **other** account on that same tab → Documents
  and Calendar show only what that account linked, never the first account's. Everything else as before:
  join a circle from an invite link, ask for money, send a chore request.
- [ ] **8-letter invite codes** (Dec 10). Circle → make an invite → its code has 8 letters and numbers. Type
  it on another account under **Have a code?** → it joins.
- [ ] **Easier for someone in a hurry** (Dec 10). On your phone (or a narrow window): the pages are in a bar
  at the bottom. Today → type `lunch 12, uber 8 yesterday` → the preview says Lunch at 12:00 PM with
  **Meant $12.00?** → tap it → Add → Lunch is −$12 today, and Uber is on yesterday in This week. Chores →
  any request or chore to approve is at the top → type `vacuum $3 saturday, trash every day` in **Add to the
  circle's chore list** → Add → both are in Open. Tap **Help** → the tour says "1 of 11".
- [ ] **The new link** (Dec 29; after the deploy). Open hearth-log.web.app → sign in with Google → your days are
  there → Documents lists your Drive folder and Calendar loads. The old hearth-ashvika.web.app still opens too.
- [ ] **Keep as one chore** (Dec 10). Chores → type `dishes, trash` → **Keep as one chore** appears,
  unticked → Add → two chores. Then type `clean room, make bed, vacuum $5` → tick **Keep as one chore** →
  the preview shows one chore paying $5 → Add → one chore, "Clean room, make bed, vacuum".
- [ ] **My chores in one line** (Dec 10). Chores → My chores → type `water plants tomorrow, call grandma` →
  Add → two chores, the first due tomorrow. Type `clean room, make bed` → tick **Keep as one chore** → Add →
  one chore. **More options** still has To do and Due.
- [ ] **Narrow window** (Dec 10). Make the Hearth window as narrow as it goes → Chores and Today: buttons sit
  under the words, never one letter per line; no page scrolls sideways.

## Every bulk check: did anything older break?

A quick pass over what already worked. If something looks different, say what you saw.

- [x] **Today:** (✓ Dec 7) quick line "coffee 4.50 venmo, met jake 8pm" → "Coffee" and "Met jake",
  with the balance down $4.50. Type "co" in "What did you do?" → a suggestion chip.
- [x] **Money:** (✓ Dec 7) the balance line on Today opens Money; "Who owes whom" shows.
- [x] **History:** (✓ Dec 7) the calendar shows pastel previews; Day / Week / Month switch; the Show
  checkboxes filter.
- [ ] **Chores:** add a chore, claim it, mark it done; no red "couldn't save" message.
- [ ] **Circle:** members show their twin avatars; invite someone (then cancel the invite).
- [ ] **Inbox:** the bell opens it; send an **Ask for money** in a circle with others.
- [x] **Profile:** (✓ Dec 7; it saves on tap, before Save) change the avatar colour; it updates at the top right.
- [x] **Demo:** (✓ Dec 7) sign out (or a private window) → **Try Hearth without an account** → add
  something → reload → it's gone.
- [x] **Admin page and security** (✓ Nov 23: Ashvika saw Admin; another account didn't) (Nov 23; deploy with `npx firebase deploy --only hosting,firestore:rules`).
  Signed in as the admin account → an **Admin** button in the header → the page shows People / New
  this week / Active this week / In a circle, and a searchable list (name, email, joined, last seen,
  circles). Signed in as any other account (or the demo) → no Admin button; typing the old page back
  in still lands on Today. Google sign-in still works after the new security headers.
- [x] **History opens on the calendar** (✓ Nov 23: lands on the calendar) (Nov 23; needs a hosting deploy). Tap **History** → the calendar
  shows first; **List** still works. Money → **See money history ›** still opens the money-only list.
- [x] **Google Calendar stays connected** (Nov 23; ✓ connects; ✓ still there after closing and reopening the tab; ✓ Nov 30: still connected a day later). History → Calendar →
  **Connect Google Calendar (read-only)** → Google's pop-up (Advanced → Go to hearth-ashvika → Allow).
  → Events show. Close the tab, open Hearth again → still connected, no pop-up. Next day → still
  connected. **Disconnect** → events go, and Hearth is gone from myaccount.google.com/permissions
  only if you also remove it there (Disconnect cancels Hearth's renewal key).
- [ ] **Accessibility** (Nov 23; ✓ Dec 7: 1 keyboard, 4 Simple, 8 the guide; still to check: 2 VoiceOver, 3, 5–7). Ashvika's checks, most important first:
  1. **Keyboard only** (no mouse): press Tab once → "Skip to main content" appears top left → Enter.
     Keep pressing Tab to reach the page buttons; Enter on **Money** switches page (the browser tab
     says "Money · Hearth"). Go back to Today, Tab to the add box, type "read a book", Enter → it's added.
     In the tour, Enter = Next and Escape closes it.
  2. **VoiceOver** (Cmd+F5 on the Mac; Cmd+F5 again to stop): Tab around → each button is read with a
     sensible name ("Simple, toggle button", "Switch to dark mode", "Inbox, 2 unread").
  3. **Readable text** in light and dark: the money-out amounts and "overdue" are a little darker now.
  4. **Simple** at the top → the Twin pictures and tagline go, nothing moves; tap again → they're back.
     Reload → still how you left it.
  5. Profile → Settings: one **Dark mode** switch (no more three-way list), and it matches the moon button.
  6. Close the tour → the page stays at the top with the header showing.
  7. The tour's first card ends with "Using a keyboard? Tab moves, Enter presses, Esc closes."
  8. **Accessibility** at the bottom of any page (also the demo and sign-in) → a short guide with the
     keys drawn as keycaps; **← Back to Hearth** (top and bottom) returns where you were. Also linked in
     Profile → Settings. It looks like the rest of Hearth: a key table, then cards with small round icons.
- [ ] **Live bank linking, test mode** (Nov 23; needs a hosting deploy, or try at localhost:5173 signed in).
  Money → Import from your bank → **Link a bank** → Plaid's window (Sandbox mode) → Continue without phone
  number → pick any bank (e.g. First Platypus Bank) → `user_good` / `pass_good` → pick an account →
  Continue. → "First Platypus Bank is linked". **Get new transactions** → a ticked list of sample
  transactions (if it says none yet, wait a minute) → **Add N to my money** → they're on Money and in
  History. Press **Get new transactions** again → "Nothing new". **Unlink** → back to Link a bank.
  **More than one** (Nov 23): **Link another bank** → Tartan Bank (same login) → both are listed, each
  with its own Unlink; **Get new transactions** gets both, and each row says its account
  ("Plaid Checking ••0000"). Reload → each bank shows once.
- [x] **More than one bank** (Nov 23; ✓ Nov 26: Ashvika saw both banks).
- [x] **Documents tab** (Nov 26; ✓ Nov 28: Ashvika linked their folder, "it looks good"). Signed in → **Documents**
  → **Connect Google Drive** (Google's pop-up; Advanced → Go to hearth-ashvika → Allow) → paste your
  documents folder's link (Drive → right-click the folder → Share → Copy link) → **Show my folder** →
  your files and subfolders, folders first. **Open** a subfolder, then the path at the top goes back.
  **Preview** a file → it shows below (in Safari it may not: then **Open in Google Drive ↗**). Download
  or change it in Drive. **Keep your documents safe**: open a step (▸), tick it → "1 of 7 done";
  reload → still ticked. **Name files**: date + "Lease" + "Apartment 4B" → `2026-08-15 Lease – Apartment 4B.pdf`,
  **Copy**; type a long number → the ID warning. Demo (#demo) → Documents shows example files.
  Your circle never sees this tab's contents.
- [x] **Documents refresh on their own** (Nov 28; ✓ Nov 29: Ashvika, "check 3 works"). Signed in → Documents with your folder open → add a
  file to that folder in Google Drive → come back to Hearth's tab → the new file shows within a few
  seconds, without pressing anything. **↻ Refresh** shows "Refreshing…" and the list stays put.
- [x] **Smart folders** (Nov 28; ✓ Nov 28: Ashvika, "the smart folders work and they look good enough"). Demo (#demo) → Documents → under the files, **Suggested spots for loose
  files (4)**: the lease and renters insurance → "put it in a **Home** folder (make it first)", the pay stub →
  "put it in your **Money & bills** folder", the vaccination record → **Health**; **Folders you might add**:
  Home, Health, School & work, Car & travel. Naming helper: type "Passport" → **Goes in: Identity**. Open the
  Identity folder → no hint for the passport (it's already in the right place). Signed in, with loose files:
  **Open this folder in Google Drive ↗** opens it in Drive, where you drag them.
- [x] **My Drive** (Nov 28; ✓ Nov 28: Ashvika, "yeah that works"). Documents → the path at the top starts with **My Drive** → tap it → all your
  Drive's folders and files; **Open** any of them. Tap your linked folder in the path to go back. Folder
  suggestions only show in your linked folder.
