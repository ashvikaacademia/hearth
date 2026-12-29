// A small popup that asks before doing something that can't be undone, like removing an entry.
// It dims the page; "Keep" is focused first, so Enter or Escape never deletes by accident.

import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

interface ConfirmDialogProps {
  question: string // e.g. 'Remove "Coffee"?'
  detail: string // e.g. "This can't be undone."
  confirmLabel: string // e.g. "Yes, remove"
  onConfirm: () => void
  onCancel: () => void
  /** For big removals: the confirm button only works once this (e.g. the circle's name) is typed. */
  typeToConfirm?: string
}

export function ConfirmDialog({ question, detail, confirmLabel, onConfirm, onCancel, typeToConfirm }: ConfirmDialogProps) {
  const keepButton = useRef<HTMLButtonElement>(null)
  const confirmButton = useRef<HTMLButtonElement>(null)
  const typedBox = useRef<HTMLInputElement>(null)
  const [typed, setTyped] = useState('')
  // Typing ignores capitals and spaces at the ends, so "jain family " still counts.
  const typedRight = typeToConfirm === undefined || typed.trim().toLowerCase() === typeToConfirm.trim().toLowerCase()

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null // to give focus back afterwards
    keepButton.current?.focus()
    return () => before?.focus()
  }, [])

  // Escape keeps; Tab only moves between what's in the popup, so the keyboard stays in it.
  function handleKey(event: KeyboardEvent) {
    if (event.key === 'Escape') onCancel()
    if (event.key === 'Tab') {
      event.preventDefault()
      const stops = [keepButton.current, typedBox.current, typedRight ? confirmButton.current : null].filter(
        (element) => element !== null,
      )
      const here = stops.indexOf(document.activeElement as HTMLButtonElement)
      stops[(here + (event.shiftKey ? stops.length - 1 : 1)) % stops.length]?.focus()
    }
  }

  // createPortal draws the popup at the end of the page, so it covers everything, not just one row.
  return createPortal(
    <div className="dialog-backdrop" onClick={onCancel}>
      <div
        className="dialog-box"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-question"
        aria-describedby="confirm-detail"
        onClick={(event) => event.stopPropagation()} // clicks inside the box don't close it
        onKeyDown={handleKey}
      >
        <p id="confirm-question" className="dialog-question">
          {question}
        </p>
        <p id="confirm-detail" className="hint">
          {detail}
        </p>
        {typeToConfirm !== undefined && (
          <div className="dialog-type">
            <label htmlFor="confirm-typed">
              Type <strong>{typeToConfirm}</strong> to confirm
            </label>
            <input
              ref={typedBox}
              id="confirm-typed"
              type="text"
              value={typed}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && typedRight) onConfirm()
              }}
            />
          </div>
        )}
        <div className="dialog-actions">
          <button ref={keepButton} type="button" className="primary-button" onClick={onCancel}>
            Keep
          </button>
          <button ref={confirmButton} type="button" className="danger-button" disabled={!typedRight} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
