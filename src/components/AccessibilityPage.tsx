// "Using Hearth your way": how to use Hearth with a keyboard, a screen reader, bigger text, less motion
// or Simple view. Reachable from every page's footer at #accessibility, signed in or not, and from the demo.

import { type ReactNode, useEffect } from 'react'
import { BackToHearth } from './BackToHearth.tsx'
import { SiteFooter } from './SiteFooter.tsx'

// Each key and what it does, shown as a small table.
const KEYS: { keys: string[]; does: string }[] = [
  { keys: ['Tab'], does: 'Move to the next button or box. An outline shows where you are.' },
  { keys: ['Shift', 'Tab'], does: 'Move back.' },
  { keys: ['Enter'], does: 'Press the button, or add what you typed.' },
  { keys: ['Space'], does: 'Press the button, or tick a box.' },
  { keys: ['Esc'], does: 'Close a pop-up or the tour.' },
]

export function AccessibilityPage() {
  useEffect(() => {
    document.title = 'Accessibility · Hearth' // what the browser tab and screen readers say
  }, [])
  return (
    <div className="app-shell">
      <header className="topbar">
        <img className="wordmark-icon" src="/favicon.svg" alt="" />
        <div className="topbar-title">
          <h1>Hearth</h1>
          <p className="tagline">your day, kept</p>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="guide">
        <BackToHearth />
        <section className="card guide-intro" aria-labelledby="accessibility-heading">
          <h2 id="accessibility-heading">Using Hearth your way</h2>
          <p className="card-subtitle">With a keyboard, a screen reader, bigger text or a calmer screen.</p>
        </section>

        <section className="card" aria-labelledby="keyboard-heading">
          <GuideHeading id="keyboard-heading" icon={<KeyboardIcon />}>
            With a keyboard
          </GuideHeading>
          <table className="key-table">
            <tbody>
              {KEYS.map((row) => (
                <tr key={row.does}>
                  <th scope="row">
                    {row.keys.map((key, index) => (
                      <span key={key}>
                        {index > 0 && ' + '}
                        <kbd>{key}</kbd>
                      </span>
                    ))}
                  </th>
                  <td>{row.does}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="guide-note">
            The first <kbd>Tab</kbd> on any page shows <strong>Skip to main content</strong>, to jump past the top buttons.
          </p>
          <p className="guide-note">
            <strong>Safari on a Mac:</strong> turn on Safari → Settings → Advanced → <em>Press Tab to highlight each item</em>, or
            hold <kbd>Option</kbd> while pressing <kbd>Tab</kbd>.
          </p>
        </section>

        <div className="guide-grid">
          <section className="card" aria-labelledby="reader-heading">
            <GuideHeading id="reader-heading" icon={<SpeakerIcon />}>
              Screen readers
            </GuideHeading>
            <p>
              Works with VoiceOver (Mac: <kbd>Cmd</kbd> + <kbd>F5</kbd>), TalkBack on Android, and NVDA or JAWS on Windows.
              Every button has a name and each page says which page it is.
            </p>
          </section>
          <section className="card" aria-labelledby="calm-heading">
            <GuideHeading id="calm-heading" icon={<LeafIcon />}>
              A calmer screen
            </GuideHeading>
            <p>
              <strong>Simple</strong>, at the top of every page, hides pictures, animations and decoration. The{' '}
              <strong>moon</strong> switches to dark mode. If your device reduces motion, Hearth doesn&rsquo;t animate.
            </p>
          </section>
          <section className="card" aria-labelledby="text-heading">
            <GuideHeading id="text-heading" icon={<TextSizeIcon />}>
              Bigger text
            </GuideHeading>
            <p>
              Zoom with <kbd>Cmd</kbd> + <kbd>+</kbd> (Mac), <kbd>Ctrl</kbd> + <kbd>+</kbd> (Windows), or pinch on a phone.
              Colours always come with words or signs, like + and − for money.
            </p>
          </section>
        </div>

        <p className="hint guide-help">Something hard to use? Tell the person who shared Hearth with you; it gets fixed.</p>
        <BackToHearth />
      </main>
      <footer>
        <SiteFooter />
      </footer>
    </div>
  )
}

// A section heading with a small round icon in front (the icon is decoration: Simple view hides it).
function GuideHeading({ id, icon, children }: { id: string; icon: ReactNode; children: ReactNode }) {
  return (
    <h3 id={id} className="guide-heading">
      <span className="guide-icon decoration" aria-hidden="true">
        {icon}
      </span>
      {children}
    </h3>
  )
}

const iconProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function KeyboardIcon() {
  return (
    <svg {...iconProps}>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <path d="M6.5 10 H7.5 M10.5 10 H11.5 M14.5 10 H15.5 M8 14 H16" />
    </svg>
  )
}
function SpeakerIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 9.5 H7.5 L12 6 V18 L7.5 14.5 H4 Z" />
      <path d="M15.5 9 A4 4 0 0 1 15.5 15 M18 6.5 A7.5 7.5 0 0 1 18 17.5" />
    </svg>
  )
}
function LeafIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 19 C5 10 10 5 19 5 C19 14 14 19 5 19 Z" />
      <path d="M5 19 L13 11" />
    </svg>
  )
}
function TextSizeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M3 18 L7.5 7 L12 18 M4.8 14 H10.2" />
      <path d="M14 18 L17 11 L20 18 M15 15.8 H19" />
    </svg>
  )
}
