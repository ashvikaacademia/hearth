// The guided tour's card: what this part is for, with Back / Next / Skip. It opens the right page,
// scrolls the part into view and outlines it. Parts not on screen are skipped.

import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { type TourPage, tourSteps } from '../tour.ts'

interface GuidedTourProps {
  signedIn: boolean // which steps apply: some parts exist only signed in, one only in the demo
  onOpenPage: (page: Exclude<TourPage, null>) => void
  onClose: () => void // finished or skipped
  welcomeBack?: boolean // back after 4+ weeks away: the first card says "Welcome back"
}

const HIGHLIGHT = 'tour-highlight'

export function GuidedTour({ signedIn, onOpenPage, onClose, welcomeBack = false }: GuidedTourProps) {
  const [steps] = useState(() => tourSteps(signedIn, welcomeBack))
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const step = steps[index]
  const nextButton = useRef<HTMLButtonElement>(null)

  // Each new card takes the keyboard focus on Next, so Enter goes on and screen readers read the card.
  useEffect(() => {
    nextButton.current?.focus({ preventScroll: true })
  }, [index])

  // Open the step's page, then find its part. If it isn't there (say, no Inbox in the demo),
  // move on in the same direction. The outline comes off when the step changes.
  useEffect(() => {
    if (step.page) onOpenPage(step.page)
    let target: Element | null = null
    const timer = window.setTimeout(() => {
      target = document.querySelector(`[data-tour="${step.target}"]`)
      if (target === null) {
        const next = index + direction
        if (next < 0 || next >= steps.length) onClose()
        else setIndex(next)
        return
      }
      target.classList.add(HIGHLIGHT)
      // Scroll the part near the top, so the tour card at the bottom doesn't cover it.
      const top = target.getBoundingClientRect().top + window.scrollY - 24
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches // no gliding for those who asked
      window.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' })
    }, 120) // let the page draw first
    return () => {
      window.clearTimeout(timer)
      target?.classList.remove(HIGHLIGHT)
    }
  }, [step, index, direction, steps, onOpenPage, onClose])

  const go = (by: 1 | -1) => {
    const next = index + by
    if (next >= steps.length) return onClose()
    if (next < 0) return
    setDirection(by)
    setIndex(next)
  }

  return (
    <div
      className="tour-card"
      role="dialog"
      aria-labelledby="tour-title"
      aria-describedby="tour-text"
      aria-live="polite"
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Escape') onClose() // Escape skips the tour
      }}
    >
      <p className="tour-progress">
        {index + 1} of {steps.length}
      </p>
      <h2 id="tour-title">{step.title}</h2>
      <p id="tour-text">{step.text}</p>
      <div className="tour-actions">
        <button type="button" className="link-button" onClick={onClose}>
          Skip tour
        </button>
        <span className="tour-steps">
          {/* Nothing to go back to on the first card. */}
          {index > 0 && (
            <button type="button" className="secondary-button" onClick={() => go(-1)}>
              Back
            </button>
          )}
          <button ref={nextButton} type="button" className="primary-button" onClick={() => go(1)}>
            {index === steps.length - 1 ? 'Done' : 'Next'}
          </button>
        </span>
      </div>
    </div>
  )
}
