// The sun/moon button at the top: one tap between Light and Dark, where everyone sees it.
// (Profile → Settings has the same switch.)

import { setTheme, useTheme } from '../theme.ts'

export function ThemeToggle() {
  const theme = useTheme()
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className="inbox-button admin-button theme-toggle"
      data-tour="theme"
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={dark ? 'Light mode' : 'Dark mode'}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
    >
      {/* The icon and a word, so it's clear without guessing what a moon means. */}
      {dark ? <SunIcon /> : <MoonIcon />}
      <span className="theme-word">{dark ? 'Light' : 'Dark'}</span>
    </button>
  )
}

// Outline icons in the ink colour, like the bell.
const iconProps = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

function MoonIcon() {
  return (
    <svg {...iconProps}>
      <path d="M20 14.5 A8 8 0 1 1 9.5 4 A6.5 6.5 0 0 0 20 14.5 Z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5 V4.5 M12 19.5 V21.5 M2.5 12 H4.5 M19.5 12 H21.5 M5.3 5.3 L6.7 6.7 M17.3 17.3 L18.7 18.7 M5.3 18.7 L6.7 17.3 M17.3 6.7 L18.7 5.3" />
    </svg>
  )
}
