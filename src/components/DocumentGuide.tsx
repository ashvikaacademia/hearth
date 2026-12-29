// The Documents tab's guide: a checklist for keeping documents safe (open a step for how; tick it when
// done; ticks are remembered on this device), and a helper that builds clear, safe file names.

import { useState } from 'react'
import { type NameParts, SAFETY_STEPS, SUGGESTED_FOLDERS, nameWarnings, suggestName } from '../docSafety.ts'
import { folderFor } from '../smartFolders.ts'

const DONE_KEY = 'hearth.docSafetyDone'

function readDone(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(DONE_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return [] // storage blocked: start fresh
  }
}

export function DocumentGuide() {
  return (
    <>
      <SafetyChecklist />
      <NamingHelper />
    </>
  )
}

function SafetyChecklist() {
  const [done, setDone] = useState<string[]>(readDone)
  function toggle(id: string, on: boolean) {
    const next = on ? [...done, id] : done.filter((other) => other !== id)
    setDone(next)
    try {
      localStorage.setItem(DONE_KEY, JSON.stringify(next))
    } catch {
      // storage blocked: the ticks last until the page closes
    }
  }
  const count = SAFETY_STEPS.filter((step) => done.includes(step.id)).length
  return (
    <section className="card" aria-labelledby="safety-heading">
      <h2 id="safety-heading">Keep your documents safe</h2>
      <p className="card-subtitle">Seven steps. Open one to see how; tick it when it&rsquo;s done.</p>
      <div className="safety-progress">
        <progress max={SAFETY_STEPS.length} value={count} aria-label="Safety steps done" />
        <span>
          {count} of {SAFETY_STEPS.length} done{count === SAFETY_STEPS.length && ': nicely locked up!'}
        </span>
      </div>
      <ol className="safety-steps">
        {SAFETY_STEPS.map((step) => {
          const isDone = done.includes(step.id)
          return (
            <li key={step.id} className={isDone ? 'is-done' : undefined}>
              <details>
                <summary>
                  <span className="safety-title">{step.title}</span>
                  {isDone && <span className="safety-tick">✓ done</span>}
                </summary>
                <p className="hint">{step.why}</p>
                <ol className="safety-how">
                  {step.how.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                {step.link && (
                  <p>
                    <a href={step.link.url} target="_blank" rel="noopener noreferrer">
                      {step.link.label} ↗
                    </a>
                  </p>
                )}
                <label className="checkbox-label">
                  <input type="checkbox" checked={isDone} onChange={(event) => toggle(step.id, event.target.checked)} />
                  I&rsquo;ve done this
                </label>
              </details>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const EXTENSIONS = ['pdf', 'jpg', 'png', 'docx', '']

function NamingHelper() {
  const [parts, setParts] = useState<NameParts>({ date: '', type: '', who: '', extension: 'pdf' })
  const [copied, setCopied] = useState(false)
  const name = suggestName(parts)
  const warnings = nameWarnings(parts)
  const goesIn = folderFor(`${parts.type} ${parts.who}`) // which folder it belongs in, from what it is
  const set = (change: Partial<NameParts>) => {
    setParts({ ...parts, ...change })
    setCopied(false)
  }
  function copy() {
    navigator.clipboard?.writeText(name).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  }
  return (
    <section className="card" aria-labelledby="naming-heading">
      <h2 id="naming-heading">Name files so you can find them</h2>
      <p className="card-subtitle">
        Date first (so they sort by time), then what it is and whose. No ID numbers: names show up in previews and search.
      </p>
      <div className="field-row">
        <div className="field field-fixed">
          <label htmlFor="name-date">Date on it</label>
          <input id="name-date" type="date" value={parts.date} onChange={(event) => set({ date: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="name-type">What it is</label>
          <input id="name-type" type="text" list="name-type-ideas" value={parts.type} placeholder="Lease" onChange={(event) => set({ type: event.target.value })} />
          <datalist id="name-type-ideas">
            {['Passport', 'Lease', 'Birth certificate', 'Insurance', 'Tax return', 'Pay stub', 'Report card', 'Vaccination record'].map((idea) => (
              <option key={idea} value={idea} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="name-who">Whose, or which</label>
          <input id="name-who" type="text" value={parts.who} placeholder="Apartment 4B" onChange={(event) => set({ who: event.target.value })} />
        </div>
        <div className="field field-fixed">
          <label htmlFor="name-ext">File type</label>
          <select id="name-ext" value={parts.extension} onChange={(event) => set({ extension: event.target.value })}>
            {EXTENSIONS.map((extension) => (
              <option key={extension} value={extension}>
                {extension ? `.${extension}` : 'none'}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="name-result" aria-live="polite">
        <span className="hint">Name:</span> <code>{name || 'Fill in what it is'}</code>
        {name && (
          <button type="button" className="link-button" onClick={copy}>
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        )}
      </div>
      {goesIn && (
        <p className="name-result" aria-live="polite">
          <span className="hint">Goes in:</span> <strong>{goesIn}</strong>
        </p>
      )}
      {warnings.map((warning) => (
        <p key={warning} className="field-error">
          {warning}
        </p>
      ))}
      <h3>Folders that keep things tidy</h3>
      <p className="hint">One folder for documents, with a few inside it:</p>
      <ul className="folder-ideas" aria-label="Folder ideas">
        {SUGGESTED_FOLDERS.map((folder) => (
          <li key={folder}>{folder}</li>
        ))}
      </ul>
    </section>
  )
}
