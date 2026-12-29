// History's calendar, like Google Calendar: a Day, Week or Month view. Each day shows preview chips,
// one pastel per kind (day log, money, chores); planned things (repeating money and chores) are dashed.
// Show checkboxes mix and match the kinds and double as the colour key.
// Tapping a day opens its full list below, with a box to add to that day (or plan a future one).
// The Day view is an hour-by-hour timeline. Swipe left or right to move on.

import { type ChangeEvent, type FormEvent, type TouchEvent, useState } from 'react'
import {
  CALENDAR_SHOW,
  CALENDAR_VIEWS,
  CHORE_STATUS_LABELS,
  type CalendarShow,
  type CalendarView,
  type PlannedItem,
  type TimelineItem,
  choreDate,
  entriesForShow,
  plannedForShow,
  plannedItems,
  stepDate,
  timelineHours,
  timelineItems,
  weekOf,
} from '../calendarItems.ts'
import { capitalizeFirst } from '../capitalize.ts'
import { type Chore, type RepeatingChore, choreTimes } from '../chores.ts'
import {
  type Entry,
  createActivityEntry,
  createMoneyEntry,
  entriesForDate,
  formatCents,
  formatSignedCents,
  localDateKey,
  moneyTotals,
  netCents,
} from '../entries.ts'
import { type CalendarEvent, entryFromEvent, readCalendarFile } from '../icsImport.ts'
import { parseQuickLine } from '../quickEntry.ts'
import type { GoogleCalendar } from '../useGoogleCalendar.ts'
import { type RecurringRule, parseDateKey } from '../recurring.ts'
import { EntryRow } from './EntryRow.tsx'
import { Twin } from './Twin.tsx'

interface HistoryCalendarProps {
  entries: Entry[]
  chores: Chore[] // the current circle's chores
  rules: RecurringRule[] // my repeating money
  choreRepeats: RepeatingChore[]
  todayKey: string
  onRemove: (entryId: string) => void
  onAdd?: (entries: Entry[]) => void // "Add to this day"
  startOnDay?: string // open with this day picked, in the usual Month view (from Today's week strip)
  googleCalendar?: GoogleCalendar // signed in only: read-only Google Calendar events
  onMakeChore?: (event: CalendarEvent) => void // a Google event → Chores, filled in
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] // weeks start on Sunday

export function HistoryCalendar({
  entries,
  chores,
  rules,
  choreRepeats,
  todayKey,
  onRemove,
  onAdd,
  startOnDay,
  googleCalendar,
  onMakeChore,
}: HistoryCalendarProps) {
  const [view, setView] = useState<CalendarView>('month')
  const [now] = useState(() => new Date()) // for "to do" and late chores; fixed while the page is open
  const [selected, setSelected] = useState(startOnDay ?? todayKey) // the day in focus; the week and month follow it
  const swipe = useSwipe((direction) => setSelected((day) => stepDate(day, view, direction)))
  const [show, setShow] = useState<CalendarShow[]>(CALENDAR_SHOW.map((option) => option.id)) // all ticked

  const focus = parseDateKey(selected)
  const year = focus.getFullYear()
  const month = focus.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => localDateKey(new Date(year, month, index + 1)))
  const weekDays = weekOf(selected)
  const daysInView = view === 'day' ? [selected] : view === 'week' ? weekDays : monthDays

  // Everything on a day, after the Show checkboxes. Planned items are worked out up to the view's last day.
  const lastKey = [...daysInView, ...monthDays].sort().at(-1) ?? selected
  const shownEntries = entriesForShow(entries, show)
  const shownChores = show.includes('chores') ? chores : []
  const planned = plannedForShow(plannedItems(rules, choreRepeats, todayKey, lastKey), show)
  function itemsOn(date: string) {
    return {
      dayEntries: entriesForDate(shownEntries, date),
      dayChores: shownChores.filter((chore) => choreDate(chore) === date),
      dayPlanned: planned.filter((item) => item.date === date),
      dayEvents:
        googleCalendar?.status === 'on' && show.includes('events')
          ? googleCalendar.events.filter((event) => localDateKey(event.start) === date)
          : [],
    }
  }

  const heading =
    view === 'day'
      ? focus.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
      : view === 'week'
        ? weekLabel(weekDays)
        : focus.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const stepName = view === 'day' ? 'day' : view === 'week' ? 'week' : 'month'

  // The twin counts what's showing in this view.
  const viewCount = daysInView.reduce((total, date) => {
    const { dayEntries, dayChores, dayPlanned, dayEvents } = itemsOn(date)
    return total + dayEntries.length + dayChores.length + dayPlanned.length + dayEvents.length
  }, 0)
  const periodName = view === 'day' ? 'today' : view === 'week' ? 'this week' : `in ${focus.toLocaleDateString(undefined, { month: 'long' })}`

  return (
    <div className="calendar">
      {/* Adding comes first; the calendar sits below it. Picking a day here moves the calendar there too. */}
      {onAdd && <AddToCalendar day={selected} todayKey={todayKey} onDayChange={setSelected} onAdd={onAdd} />}
      {onAdd && <CalendarFileImport entries={entries} onAdd={onAdd} />}
      {googleCalendar && <GoogleCalendarRow calendar={googleCalendar} />}
      <div className="calendar-top">
        <div>
          <div className="segmented segmented-small calendar-views" role="group" aria-label="Calendar view">
            {CALENDAR_VIEWS.map((option) => (
              <button key={option.id} type="button" aria-pressed={view === option.id} onClick={() => setView(option.id)}>
                {option.label}
              </button>
            ))}
          </div>
          <ShowCheckboxes ticked={show} onChange={setShow} withEvents={googleCalendar?.status === 'on'} />
        </div>
        <Twin holding="checklist" caption={viewCount === 0 ? 'Twin, all quiet?' : `Twin, ${viewCount} ${periodName}!`} />
      </div>

      <div className="calendar-head">
        <button type="button" className="remove-button" aria-label={`Previous ${stepName}`} onClick={() => setSelected(stepDate(selected, view, -1))}>
          ‹
        </button>
        <h3>{heading}</h3>
        <button type="button" className="remove-button" aria-label={`Next ${stepName}`} onClick={() => setSelected(stepDate(selected, view, 1))}>
          ›
        </button>
      </div>
      {selected !== todayKey && (
        <button type="button" className="link-button calendar-today-link" onClick={() => setSelected(todayKey)}>
          Back to today
        </button>
      )}

      {view === 'month' && (
        <div className="calendar-grid" role="group" aria-label={heading} {...swipe}>
          {WEEKDAYS.map((day, index) => (
            <span key={index} className="calendar-weekday" aria-hidden="true">
              {day}
            </span>
          ))}
          {Array.from({ length: new Date(year, month, 1).getDay() }, (_, index) => (
            <span key={`blank-${index}`} /> // empty cells, so the 1st lands on its weekday
          ))}
          {monthDays.map((date) => (
            <DayButton key={date} date={date} todayKey={todayKey} selected={selected} items={itemsOn(date)} onSelect={setSelected} now={now} />
          ))}
        </div>
      )}

      {view === 'week' && (
        <div className="calendar-week" role="group" aria-label={heading} {...swipe}>
          {weekDays.map((date) => (
            <DayButton
              key={date}
              date={date}
              todayKey={todayKey}
              selected={selected}
              items={itemsOn(date)}
              onSelect={setSelected}
              now={now}
              wide
            />
          ))}
        </div>
      )}

      {/* Day: an hour-by-hour timeline, like Google Calendar. Swipe for the next or previous day. */}
      {view === 'day' && (
        <div {...swipe}>
          <DayTimeline items={timelineItems(selected, itemsOn(selected), now)} />
        </div>
      )}

      <DayList
        date={selected}
        todayKey={todayKey}
        items={itemsOn(selected)}
        onRemove={onRemove}
        showHeading={view !== 'day'}
        addedIds={new Set(entries.map((entry) => entry.id))}
        onAddEvent={onAdd ? (event) => onAdd([entryFromEvent(event)]) : undefined}
        onMakeChore={onMakeChore}
      />
    </div>
  )
}

type DayItems = { dayEntries: Entry[]; dayChores: Chore[]; dayPlanned: PlannedItem[]; dayEvents: CalendarEvent[] }

// One day in the Month grid (a square) or the Week view (a wide row, with every chip).
function DayButton({
  date,
  todayKey,
  selected,
  items,
  onSelect,
  now,
  wide = false,
}: {
  date: string
  todayKey: string
  selected: string
  items: DayItems
  onSelect: (date: string) => void
  now: Date
  wide?: boolean
}) {
  const { dayEntries, dayChores, dayPlanned } = items
  const hasMoney = dayEntries.some((entry) => entry.kind === 'money')
  const net = netCents(moneyTotals(dayEntries))
  const day = parseDateKey(date)
  // Read out in full, e.g. "November 3, today, 2 entries, 1 chore, +$5.00, 1 planned".
  const label = [
    day.toLocaleDateString(undefined, wide ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'long', day: 'numeric' }),
    date === todayKey ? 'today' : null,
    dayEntries.length > 0 ? plural(dayEntries.length, 'entry', 'entries') : null,
    dayChores.length > 0 ? plural(dayChores.length, 'chore', 'chores') : null,
    hasMoney ? formatSignedCents(net) : null,
    dayPlanned.length > 0 ? `${dayPlanned.length} planned` : null,
  ]
    .filter(Boolean)
    .join(', ')
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={date === selected}
      className={`calendar-day${wide ? ' is-wide' : ''}${date === todayKey ? ' is-today' : ''}`}
      onClick={() => onSelect(date)}
    >
      <span className="calendar-date">
        {wide ? day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) : day.getDate()}
      </span>
      <DayPreview date={date} items={items} now={now} limit={wide ? null : 2} />
    </button>
  )
}

// Tiny coloured chips with the first words of each thing, then "+3 more". In the month grid, phones
// show one chip and a short "+3" (CSS hides the rest); the week view shows them all, with times.
// Dashed = still to do; clay = a late chore.
function DayPreview({ date, items, now, limit }: { date: string; items: DayItems; now: Date; limit: number | null }) {
  const chips = timelineItems(date, items, now).map((item) => ({
    ...item,
    text: limit === null && item.minutes !== null ? `${clockOf(item.minutes)} ${item.text}` : item.text,
  }))
  if (chips.length === 0) return null
  const shown = limit === null ? chips : chips.slice(0, limit)
  const hidden = chips.length - shown.length
  return (
    <span className={`calendar-previews${limit === null ? ' show-all' : ''}`} aria-hidden="true">
      {shown.map((chip) => (
        <span key={chip.id} className={`calendar-chip kind-${chip.kind}${chip.toDo ? ' is-planned-mark' : ''}${chip.late ? ' is-late' : ''}`}>
          {chip.text}
        </span>
      ))}
      {limit !== null && hidden > 0 && <span className="calendar-more wide-only">+{hidden} more</span>}
      {limit !== null && chips.length > 1 && <span className="calendar-more narrow-only">+{chips.length - 1}</span>}
    </span>
  )
}

// The full list for one day: entries (removable), chores added that day, and what's coming up.
function DayList({
  date,
  todayKey,
  items,
  onRemove,
  showHeading,
  addedIds,
  onAddEvent,
  onMakeChore,
}: {
  date: string
  todayKey: string
  items: DayItems
  onRemove: (entryId: string) => void
  showHeading: boolean
  addedIds: Set<string> // my entries, to tell which Google events are already in Hearth
  onAddEvent?: (event: CalendarEvent) => void
  onMakeChore?: (event: CalendarEvent) => void
}) {
  const { dayEntries, dayChores, dayPlanned } = items
  const label = parseDateKey(date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  return (
    <>
      {showHeading && (
        <h4 className="calendar-day-heading">
          {label}
          {date === todayKey && ' · today'}
        </h4>
      )}
      {dayEntries.length + dayChores.length + dayPlanned.length + items.dayEvents.length === 0 && (
        <p className="empty-state">Nothing here for this day.</p>
      )}
      {dayEntries.length > 0 && (
        <ul className="timeline" aria-label={`Entries on ${label}`}>
          {dayEntries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onRemove={onRemove} />
          ))}
        </ul>
      )}
      {dayChores.length > 0 && (
        <>
          <h5 className="calendar-section">
            <span className="calendar-mark kind-chores">Chores</span>
          </h5>
          <ul className="timeline" aria-label={`Chores on ${label}`}>
            {dayChores.map((chore) => (
              <li key={chore.id} className="timeline-item">
                <div className="timeline-body">
                  <span className="timeline-text">{chore.title}</span>
                  <span className="timeline-time">
                    {[CHORE_STATUS_LABELS[chore.status], choreTimes(chore, new Date(`${date}T12:00`))].filter(Boolean).join(' · ')}
                  </span>
                </div>
                {chore.incentiveCents > 0 && <span className="timeline-amount">{formatCents(chore.incentiveCents)}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {items.dayEvents.length > 0 && (
        <>
          <h5 className="calendar-section">
            <span className="calendar-mark kind-events">Google Calendar</span>
          </h5>
          <ul className="timeline" aria-label={`Google Calendar on ${label}`}>
            {items.dayEvents.map((event) => (
              <li key={event.uid} className="timeline-item">
                <div className="timeline-body">
                  <span className="timeline-text">{event.title}</span>
                  <span className="timeline-time">
                    {event.allDay ? 'All day' : event.start.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                    {/* The task copy has the same id as the event, so it's added only once. */}
                    {addedIds.has(entryFromEvent(event).id) && ' · added to Hearth'}
                  </span>
                </div>
                {onMakeChore && (
                  <button type="button" className="remove-button" aria-label={`Make "${event.title}" a chore`} onClick={() => onMakeChore(event)}>
                    Make a chore
                  </button>
                )}
                {onAddEvent && !addedIds.has(entryFromEvent(event).id) && (
                  <button type="button" className="remove-button" aria-label={`Add "${event.title}" as a task`} onClick={() => onAddEvent(event)}>
                    Add as a task
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {dayPlanned.length > 0 && (
        <>
          <h5 className="calendar-section">Coming up</h5>
          <ul className="timeline is-planned" aria-label={`Planned on ${label}`}>
            {dayPlanned.map((item) => (
              <li key={item.id} className="timeline-item">
                <div className="timeline-body">
                  <span className="timeline-text">{item.title}</span>
                  <span className="timeline-time">{item.kind === 'chore' ? 'Repeating chore' : 'Repeating money'}</span>
                </div>
                {item.amountCents > 0 && (
                  <span className="timeline-amount">
                    {item.direction === 'in' ? '+' : item.direction === 'out' ? '−' : ''}
                    {formatCents(item.amountCents)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="hint calendar-key">
        <span className="calendar-mark is-planned-mark" aria-hidden="true">
          &nbsp;
        </span>{' '}
        Dashed = coming up
      </p>
    </>
  )
}

// "Nov 8 – 14, 2026", or "Nov 29 – Dec 5, 2026" across two months.
function weekLabel(days: string[]): string {
  const first = parseDateKey(days[0])
  const last = parseDateKey(days[6])
  const sameMonth = first.getMonth() === last.getMonth()
  const start = first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const end = last.toLocaleDateString(undefined, sameMonth ? { day: 'numeric' } : { month: 'short', day: 'numeric' })
  return `${start} – ${end}, ${last.getFullYear()}`
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

// Show: ☑ Day log ☑ Money ☑ Chores, each in its pastel, so the row is also the calendar's key.
function ShowCheckboxes({
  ticked,
  onChange,
  withEvents,
}: {
  ticked: CalendarShow[]
  onChange: (ticked: CalendarShow[]) => void
  withEvents: boolean // Google Calendar is connected
}) {
  return (
    <fieldset className="calendar-filter">
      <legend className="field-label">Show</legend>
      {CALENDAR_SHOW.filter((option) => withEvents || option.id !== 'events').map((option) => (
        <label key={option.id} className={`calendar-check kind-${option.id}`}>
          <input
            type="checkbox"
            checked={ticked.includes(option.id)}
            onChange={(event) =>
              // Keep the usual order, whatever order the boxes are ticked in.
              onChange(
                CALENDAR_SHOW.map((each) => each.id).filter((id) =>
                  id === option.id ? event.target.checked : ticked.includes(id),
                ),
              )
            }
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

// "8:30 PM" from minutes after midnight.
function clockOf(minutes: number): string {
  return new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

// The Day view's timeline: an "All day" row, then one row per hour with what happened (or is due) then.
function DayTimeline({ items }: { items: TimelineItem[] }) {
  const allDay = items.filter((item) => item.minutes === null)
  const chip = (item: TimelineItem) => (
    <li key={item.id} className={`timeline-chip calendar-chip kind-${item.kind}${item.toDo ? ' is-planned-mark' : ''}${item.late ? ' is-late' : ''}`}>
      {item.minutes !== null && <span className="timeline-chip-time">{clockOf(item.minutes)}</span>} {item.text}
      {item.late && ' · late'}
    </li>
  )
  return (
    <div className="day-timeline" aria-label="Timeline for the day">
      {allDay.length > 0 && (
        <div className="timeline-hour">
          <span className="timeline-hour-label">All day</span>
          <ul className="timeline-hour-items">{allDay.map(chip)}</ul>
        </div>
      )}
      {timelineHours(items).map((hour) => {
        const inHour = items.filter((item) => item.minutes !== null && Math.floor(item.minutes / 60) === hour)
        return (
          <div key={hour} className={`timeline-hour${inHour.length === 0 ? ' is-empty' : ''}`}>
            <span className="timeline-hour-label">{clockOf(hour * 60).replace(':00', '')}</span>
            <ul className="timeline-hour-items">{inHour.map(chip)}</ul>
          </div>
        )
      })}
    </div>
  )
}

// "Add or plan", at the top of the calendar: what, which day, and (optionally) what time.
// A past day or today logs it; a future day plans it (shown dashed as "to do"). The "What" box
// reads like the quick line on Today too ("coffee 4.50 venmo", "dentist 3pm").
function AddToCalendar({
  day,
  todayKey,
  onDayChange,
  onAdd,
}: {
  day: string
  todayKey: string
  onDayChange: (day: string) => void
  onAdd: (entries: Entry[]) => void
}) {
  const [line, setLine] = useState('')
  const [time, setTime] = useState('') // HH:MM from the time picker, or empty
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')
  const future = day > todayKey
  const label = parseDateKey(day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const addedAt = new Date()
    // Read the line as if typed on that day, so "9am" means 9 AM on that day.
    const parsed = parseQuickLine(line, new Date(`${day}T12:00`))
    if (parsed.length === 0) return setError(future ? 'Type what you’re planning first.' : 'Type what happened first.')
    if (future && parsed.some((item) => item.kind === 'money')) {
      return setError('Money can only be added for today or earlier. Plan it with words, like "pay rent".')
    }
    // A time picked in the time box wins over a time typed in the words.
    const picked = time ? new Date(`${day}T${time}`) : undefined
    onAdd(
      parsed.map((item) =>
        item.kind === 'activity'
          ? createActivityEntry(capitalizeFirst(item.text), addedAt, picked ?? item.happenedAt, item.onDate ?? day)
          : createMoneyEntry(
              { amountCents: item.amountCents, direction: item.direction, paymentMode: item.paymentMode, note: capitalizeFirst(item.note) },
              addedAt,
              picked ?? item.happenedAt,
              item.onDate ?? day, // "yesterday" means the day before the one picked
            ),
      ),
    )
    setAdded(future ? `Planned for ${label}.` : `Added to ${label}.`)
    setLine('')
    setTime('')
    setError('')
  }

  return (
    <form className="add-to-day" aria-label="Add or plan" onSubmit={handleSubmit} noValidate>
      <h3 className="add-to-day-heading">{future ? `Plan something for ${label}` : `Add to ${label}`}</h3>
      <label htmlFor="add-to-day">What</label>
      <div className="entry-row">
        <input
          id="add-to-day"
          type="text"
          value={line}
          placeholder={future ? 'e.g. dentist' : 'e.g. lunch 12.50 card'}
          autoComplete="off"
          spellCheck
          onChange={(event) => setLine(event.target.value)}
        />
        <button type="submit" className="primary-button">
          {future ? 'Plan' : 'Add'}
        </button>
      </div>
      {/* Day and time side by side, even on a phone, so the calendar shows below without much scrolling. */}
      <div className="add-to-day-when">
        <div className="field">
          <label htmlFor="add-to-day-date">Day</label>
          <input
            id="add-to-day-date"
            type="date"
            value={day}
            onChange={(event) => event.target.value && onDayChange(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="add-to-day-time">Time (optional)</label>
          <input id="add-to-day-time" type="time" value={time} onChange={(event) => setTime(event.target.value)} />
        </div>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {added && (
        <p className="hint" role="status">
          {added}
        </p>
      )}
    </form>
  )
}

// "Import a calendar file": events from Google Calendar, Apple Calendar or Outlook (or a meeting
// invite's .ics attachment) become day log entries at their times; future ones show as planned.
function CalendarFileImport({ entries, onAdd }: { entries: Entry[]; onAdd: (entries: Entry[]) => void }) {
  const [message, setMessage] = useState('')

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be picked again
    if (!file) return
    file.text().then(
      (text) => {
        const events = readCalendarFile(text)
        if (events.length === 0) return setMessage('No events found in that file. Pick a calendar file ending in .ics.')
        const have = new Set(entries.map((entry) => entry.id))
        const fresh = events.map((calendarEvent) => entryFromEvent(calendarEvent)).filter((entry) => !have.has(entry.id))
        onAdd(fresh)
        const already = events.length - fresh.length
        setMessage(`Added ${fresh.length} ${fresh.length === 1 ? 'event' : 'events'}${already > 0 ? ` (${already} already in Hearth)` : ''}.`)
      },
      () => setMessage('Couldn’t open that file.'),
    )
  }

  return (
    <div className="calendar-import">
      <label className="link-button file-button small-link">
        Import a calendar file (.ics)
        <input type="file" accept=".ics,text/calendar" onChange={pickFile} />
      </label>
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
    </div>
  )
}

// Connect, reconnect or disconnect Google Calendar (read-only).
function GoogleCalendarRow({ calendar }: { calendar: GoogleCalendar }) {
  return (
    <div className="calendar-import">
      {calendar.status === 'on' ? (
        <div className="google-row">
          {/* It also reloads by itself every 10 minutes and when you come back to the tab. */}
          <button type="button" className="secondary-button" disabled={calendar.refreshing} onClick={calendar.refresh}>
            {calendar.refreshing ? 'Refreshing…' : '↻ Refresh Google Calendar'}
          </button>
          <span className="hint">
            <span className="calendar-mark kind-events">Google Calendar</span> connected, read-only
            {calendar.updatedAt &&
              ` · updated ${calendar.updatedAt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`}{' '}
            ·{' '}
            <button type="button" className="link-button" onClick={calendar.disconnect}>
              Disconnect
            </button>
          </span>
        </div>
      ) : (
        <button type="button" className="link-button small-link" disabled={calendar.status === 'loading'} onClick={calendar.connect}>
          {calendar.status === 'loading'
            ? 'Connecting…'
            : calendar.status === 'expired'
              ? 'Google access was removed: connect again'
              : 'Connect Google Calendar (read-only)'}
        </button>
      )}
      {calendar.error && (
        <p className="field-error" role="alert">
          {calendar.error}
        </p>
      )}
    </div>
  )
}

// Swipe left or right (on a phone) to go to the next or previous month, week or day.
function useSwipe(onSwipe: (direction: 1 | -1) => void) {
  const [startX, setStartX] = useState<number | null>(null)
  return {
    onTouchStart: (event: TouchEvent) => setStartX(event.touches[0].clientX),
    onTouchEnd: (event: TouchEvent) => {
      if (startX === null) return
      const moved = event.changedTouches[0].clientX - startX
      setStartX(null)
      if (Math.abs(moved) > 60) onSwipe(moved < 0 ? 1 : -1) // swipe left = next
    },
  }
}
