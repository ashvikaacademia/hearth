// The one-line quick add on Today: type it the way you'd say it, see what Hearth understood, press Add.
// The detailed forms are still there under "More options".

import { type FormEvent, useState } from 'react'
import { type Entry, createActivityEntry, createMoneyEntry } from '../entries.ts'
import { type QuickEntry, describeQuickEntry, otherReadingLabel, parseQuickLine, swapReading } from '../quickEntry.ts'
import { AddEntryCard } from './AddEntryCard.tsx'
import { useFirstWordCapitals } from '../useFirstWordCapitals.ts'
import { CapitalsSwitch } from './CapitalsSwitch.tsx'
import { splitLastPart, useSuggestionPool } from '../suggestions.ts'
import { SuggestionChips } from './SuggestionChips.tsx'

interface QuickAddCardProps {
  onAdd: (entries: Entry[]) => void // one line can hold several things
}

export function QuickAddCard({ onAdd }: QuickAddCardProps) {
  const [line, setLine] = useState('')
  const pool = useSuggestionPool() // things I've written before, for autofill
  const { before, last } = splitLastPart(line) // only the part after the last comma is being typed
  const capitals = useFirstWordCapitals() // the shared "Capitalise the first word" switch
  const [error, setError] = useState('')
  const [showMore, setShowMore] = useState(false) // the detailed forms, hidden until asked for, so there's one Add
  const [swapped, setSwapped] = useState<number[]>([]) // which things on the line use their other reading
  const [saved, setSaved] = useState('') // what was just added, as feedback
  const [openedAt] = useState(() => new Date()) // only its date matters for the preview

  // Worked out as you type, so the preview always matches what Add will save.
  // "lunch 12" could be 12 PM or $12: the switch under the preview picks the other reading.
  const read = (at: Date): QuickEntry[] =>
    parseQuickLine(line, at).map((entry, index) => (swapped.includes(index) ? swapReading(entry) : entry))
  const preview = read(openedAt)
  const toggle = (index: number) =>
    setSwapped(swapped.includes(index) ? swapped.filter((other) => other !== index) : [...swapped, index])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const now = new Date()
    const entries = read(now)
    if (entries.length === 0) {
      setError('Type what happened first, like "coffee 4.50 venmo" or "met jake 8pm".')
      return
    }
    onAdd(
      // Each thing on the line gets its own first capital, not just the first one ("…, Met jake").
      entries.map((entry) => {
        if (entry.kind === 'activity') return createActivityEntry(capitals.fix(entry.text), now, entry.happenedAt, entry.onDate)
        const { amountCents, direction, paymentMode, note } = entry
        return createMoneyEntry({ amountCents, direction, paymentMode, note: capitals.fix(note) }, now, entry.happenedAt, entry.onDate)
      }),
    )
    setSaved(entries.length === 1 ? `Added: ${describeQuickEntry(entries[0])}` : `Added ${entries.length} things.`)
    setLine('')
    setSwapped([])
    setError('')
  }

  // The preview line for one thing, with its "Meant $12?" switch when it could mean two things.
  const describe = (entry: QuickEntry, index: number) => (
    <>
      {describeQuickEntry(entry)}
      {entry.otherReading && (
        <button type="button" className="link-button small-link reading-switch" onClick={() => toggle(index)}>
          {otherReadingLabel(entry.otherReading)}
        </button>
      )}
    </>
  )

  return (
    <section data-tour="quick-add" className="card" aria-labelledby="quick-add-heading">
      <h2 id="quick-add-heading">Add to today</h2>
      <form aria-label="Quick add" onSubmit={handleSubmit} noValidate>
        <label htmlFor="quick-line">Type it the way you&rsquo;d say it</label>
        <p id="quick-tip" className="hint quick-tip">Add several at once by separating them with commas.</p>
        <div className="entry-row">
          <input
            id="quick-line"
            type="text"
            value={line}
            placeholder="e.g. coffee 4.50, gym 7am"
            autoComplete="off"
            // Let the browser and phone keyboard underline typos, autocorrect; capitals.fix does the capital, unless switched off.
            spellCheck
            autoCorrect="on"
            autoCapitalize={capitals.on ? 'sentences' : 'off'}
            aria-describedby="quick-tip quick-preview"
            aria-invalid={error !== ''}
            onChange={(event) => {
              setLine(capitals.fix(event.target.value))
              setSwapped([])
              setError('')
              setSaved('')
            }}
          />
          <button type="submit" className="primary-button">
            Add
          </button>
        </div>
        <SuggestionChips
          typed={last}
          options={[...pool.activities, ...pool.notes]}
          onPick={(text) => setLine(capitals.fix(before + text))}
        />
        {/* What Hearth understood, before you press Add: one line per thing. */}
        <div id="quick-preview" className="hint" aria-live="polite">
          {preview.length === 0 ? (
            saved
          ) : preview.length === 1 ? (
            describe(preview[0], 0)
          ) : (
            <>
              {preview.length} things:
              <ul className="quick-preview-list">
                {preview.map((entry, index) => (
                  <li key={index}>{describe(entry, index)}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </form>
      <button
        type="button"
        className="link-button small-link more-options-toggle"
        aria-expanded={showMore}
        onClick={() => setShowMore(!showMore)}
      >
        {showMore ? 'Fewer options' : 'More options'}
      </button>
      {showMore && <AddEntryCard onAdd={(entry) => onAdd([entry])} />}
      {/* One switch for every box on this card (it's one setting, shared with Chores and Profile). */}
      <CapitalsSwitch />
    </section>
  )
}
