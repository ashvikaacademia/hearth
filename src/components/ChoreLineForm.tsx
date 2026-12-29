// Chores in one line, the way you'd say it: "dishes $2 friday 7pm, trash every day". Commas add several,
// unless "Keep as one chore" is ticked ("clean room, make bed, vacuum" as one). A preview says what Hearth
// understood before anything is added. Used by the circle's chore list and by My chores (personal: only
// a name and a due time, no pay, check or repeat).

import { type FormEvent, useState } from 'react'
import { type ChoreLine, describeChoreLine, parseChoreLines } from '../choreLine.ts'
import { MAX_TEXT_LENGTH } from '../entries.ts'

interface ChoreLineFormProps {
  idPrefix: string // keeps ids unique when both forms are on the page
  placeholder: string
  tip: string
  personal?: boolean
  titleFix: (title: string) => string // the shared "Capitalise the first word" setting
  onAdd: (parsed: ChoreLine[], now: Date) => void
}

export function ChoreLineForm({ idPrefix, placeholder, tip, personal = false, titleFix, onAdd }: ChoreLineFormProps) {
  const [line, setLine] = useState('')
  const [error, setError] = useState('')
  const [added, setAdded] = useState('')
  const [keepTogether, setKeepTogether] = useState(false) // commas split by default; ticked = one chore
  const [openedAt] = useState(() => new Date()) // for the preview; Add reads the clock again
  const preview = parseChoreLines(line, openedAt, keepTogether, personal)
  const hasCommas = /[,;]/.test(line) // the "Keep as one chore" box only matters then

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const now = new Date()
    const parsed = parseChoreLines(line, now, keepTogether, personal)
    if (parsed.length === 0) return setError(`Type a chore first, like "${placeholder.replace(/^e\.g\. /, '').split(',')[0]}".`)
    onAdd(parsed, now)
    setAdded(parsed.length === 1 ? `Added "${titleFix(parsed[0].title)}".` : `Added ${parsed.length} chores.`)
    setLine('')
    setKeepTogether(false)
    setError('')
  }

  return (
    <form aria-label={personal ? 'Add to my chores in one line' : 'Add chores in one line'} onSubmit={handleSubmit} noValidate>
      <label htmlFor={idPrefix}>Type it the way you&rsquo;d say it</label>
      <p id={`${idPrefix}-tip`} className="hint quick-tip">
        {tip}
      </p>
      <div className="entry-row">
        <input
          id={idPrefix}
          type="text"
          value={line}
          maxLength={MAX_TEXT_LENGTH * 4}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck
          aria-describedby={`${idPrefix}-tip ${idPrefix}-preview`}
          aria-invalid={error !== ''}
          onChange={(event) => {
            setLine(event.target.value)
            setError('')
            setAdded('')
          }}
        />
        <button type="submit" className="primary-button">
          Add
        </button>
      </div>
      {hasCommas && (
        <label className="checkbox-label">
          <input type="checkbox" checked={keepTogether} onChange={(event) => setKeepTogether(event.target.checked)} />
          Keep as one chore
        </label>
      )}
      <div id={`${idPrefix}-preview`} className="hint" aria-live="polite">
        {preview.length === 0 ? (
          added
        ) : preview.length === 1 ? (
          describeChoreLine(preview[0], personal)
        ) : (
          <>
            {preview.length} chores:
            <ul className="quick-preview-list">
              {preview.map((item, index) => (
                <li key={index}>{describeChoreLine(item, personal)}</li>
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
  )
}
