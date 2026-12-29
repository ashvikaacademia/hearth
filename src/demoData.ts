// The demo's made-up week, so someone trying Hearth sees what it's for straight away:
// Alex (you) and their kid Sam, with a week of day log, money, a monthly bill and chores
// in every state. Only ever put in the demo's memory (see DemoApp); never saved anywhere.

import { type Chore, type RepeatingChore, claimChore, createChore, createRequest, markChoreDone } from './chores.ts'
import { type Entry, type MoneyEntry, type PaymentMode, createActivityEntry, createMoneyEntry, localDateKey } from './entries.ts'
import { type Member, OWNER_ID } from './members.ts'
import type { RecurringRule } from './recurring.ts'
import { saveChoreRepeats, saveChores, saveEntries, saveMembers, saveRules } from './storage.ts'

export const DEMO_KID = 'demo-sam'

export function seedDemo(now = new Date()) {
  // A moment some days ago at a set time; today's never lands in the future.
  let earlierToday = 0
  const at = (daysAgo: number, hour: number, minute = 0) => {
    const moment = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, hour, minute)
    if (daysAgo === 0 && moment > now) return new Date(now.getTime() - (++earlierToday) * 45 * 60 * 1000)
    return moment
  }
  const did = (text: string, when: Date): Entry => createActivityEntry(text, when, when)
  const money = (amount: number, direction: 'in' | 'out', mode: PaymentMode, note: string, when: Date, extra: Partial<MoneyEntry> = {}): Entry => ({
    ...createMoneyEntry({ amountCents: Math.round(amount * 100), direction, paymentMode: mode, note, ...extra }, when, when),
  })
  const year = now.getFullYear()

  const members: Member[] = [
    { id: OWNER_ID, name: 'Alex', role: 'parent', birthYear: year - 38 },
    { id: DEMO_KID, name: 'Sam', role: 'kid', birthYear: year - 11 },
  ]

  const alex: Entry[] = [
    money(1200, 'in', 'Zelle', 'Paycheck', at(6, 9)),
    did('Finished the history essay', at(6, 21)),
    did('Visited Nancy', at(5, 16)),
    money(38.42, 'out', 'Card', 'Groceries', at(5, 18)),
    did('Met Jake for coffee', at(4, 10)),
    money(5.75, 'out', 'Card', 'Coffee with Jake', at(4, 10, 5)),
    money(20, 'out', 'Cash', '', at(3, 12), { loan: { person: 'Jake', action: 'lent' } }),
    did('Gym', at(2, 7)),
    money(11.99, 'out', 'Card', 'Spotify', at(2, 8)),
    money(12.5, 'out', 'Card', 'Lunch', at(1, 13)),
    did('Cooked dinner for the family', at(1, 19)),
    did('Gym', at(0, 7)),
    money(4.5, 'out', 'Venmo', 'Coffee', at(0, 9)),
  ]
  const sam: Entry[] = [
    money(20, 'in', 'Cash', 'Birthday money from Grandma', at(3, 15)),
    did('Soccer practice', at(2, 17)),
  ]

  // Rent on the 1st of each month: added for you, so it never has to be typed.
  const rent: RecurringRule = {
    id: 'demo-rent',
    amountCents: 90000,
    direction: 'out',
    paymentMode: 'Zelle',
    note: 'Rent',
    every: 1,
    unit: 'month',
    startDate: localDateKey(new Date(year, now.getMonth(), 1)),
    endDate: null,
    filledThrough: null,
  }

  // Chores in every state, so each part of the Chores page has something in it.
  const chore = (title: string, dollars: number, needsCheck: boolean, daysAgo: number): Chore =>
    createChore({ title, incentiveCents: Math.round(dollars * 100), needsCheck, createdBy: OWNER_ID }, at(daysAgo, 8))
  const dishes = { ...claimChore(chore('Dishes', 1, true, 0), DEMO_KID, at(0, 8, 30)), dueAt: at(0, 20).toISOString() }
  const laundry = markChoreDone(claimChore(chore('Fold laundry', 3, true, 1), DEMO_KID, at(1, 16)), at(1, 17))
  const trash = { ...markChoreDone(claimChore(chore('Take out the trash', 1, false, 2), DEMO_KID, at(2, 18)), at(2, 18, 20)) }
  const chores: Chore[] = [
    chore('Water the plants', 2, false, 0),
    dishes,
    laundry, // waiting for Alex's check
    trash, // done, and Alex owes Sam $1
    createRequest('Bake cookies for my bake sale', DEMO_KID, OWNER_ID, at(1, 20)),
  ]
  const walkTheDog: RepeatingChore = {
    id: 'demo-dog',
    title: 'Walk the dog',
    incentiveCents: 0,
    needsCheck: false,
    createdBy: OWNER_ID,
    every: 1,
    unit: 'day',
    startDate: localDateKey(now),
    filledThrough: null,
  }

  saveMembers(members)
  saveEntries(OWNER_ID, alex)
  saveEntries(DEMO_KID, sam)
  saveRules(OWNER_ID, [rent])
  saveChores(chores)
  saveChoreRepeats([walkTheDog])
}
