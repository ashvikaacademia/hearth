// The Today page for whoever is signed in: a one-line balance, quick add and today's entries.

import { type Entry, entriesForDate, localDateKey } from '../entries.ts'
import type { Ledger } from '../ledger.ts'
import { BalanceLine } from './BalanceLine.tsx'
import { QuickAddCard } from './QuickAddCard.tsx'
import { WeekStrip } from './WeekStrip.tsx'
import { TodaySnapshot } from './TodaySnapshot.tsx'

interface TodayViewProps {
  ledger: Ledger
  today: Date
  onChangeLedger: (change: (ledger: Ledger) => Ledger) => void
  onOpenMoney: () => void
  onOpenCalendar?: (day: string) => void // the week strip: open the calendar on a day
}

export function TodayView({ ledger, today, onChangeLedger, onOpenMoney, onOpenCalendar }: TodayViewProps) {
  const todaysEntries = entriesForDate(ledger.entries, localDateKey(today))
  const todayLabel = today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  // One quick line can add several entries at once.
  const addEntries = (entries: Entry[]) =>
    onChangeLedger((current) => ({ ...current, entries: [...current.entries, ...entries] }))
  const removeEntry = (entryId: string) =>
    onChangeLedger((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== entryId) }))

  return (
    <>
      <BalanceLine allEntries={ledger.entries} todaysEntries={todaysEntries} onOpenMoney={onOpenMoney} />
      {onOpenCalendar && <WeekStrip entries={ledger.entries} todayKey={localDateKey(today)} onOpenDay={onOpenCalendar} />}
      <QuickAddCard onAdd={addEntries} />
      <TodaySnapshot entries={todaysEntries} dateLabel={todayLabel} onRemove={removeEntry} />
    </>
  )
}
