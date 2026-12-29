import { describe, expect, it } from 'vitest'
import { tourDue } from './tourAccount.ts'

const now = new Date('2026-12-04T12:00:00Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()

describe('tourDue', () => {
  it('shows the tour to a new account', () => {
    expect(tourDue(null, now)).toBe('new')
  })

  it('stays away after a recent visit', () => {
    expect(tourDue({ seenAt: daysAgo(100), lastVisitAt: daysAgo(3) }, now)).toBeNull()
    expect(tourDue({ lastVisitAt: daysAgo(27) }, now)).toBeNull()
  })

  it('comes back after 4 weeks away', () => {
    expect(tourDue({ seenAt: daysAgo(100), lastVisitAt: daysAgo(28) }, now)).toBe('back')
    expect(tourDue({ lastVisitAt: daysAgo(35) }, now)).toBe('back')
  })

  it('uses when the tour was seen for accounts from before visits were noted', () => {
    expect(tourDue({ seenAt: daysAgo(2) }, now)).toBeNull()
    expect(tourDue({ seenAt: daysAgo(40) }, now)).toBe('back')
  })

  it('does not nag when the saved time is unreadable', () => {
    expect(tourDue({ seenAt: 'not a date' }, now)).toBeNull()
  })
})

describe('tourSteps after a long break', () => {
  it('opens with Welcome back instead of Welcome, then the usual steps', async () => {
    const { tourSteps } = await import('./tour.ts')
    const usual = tourSteps(true)
    const back = tourSteps(true, true)
    expect(usual[0].title).toBe('Welcome to Hearth')
    expect(back[0].title).toBe('Welcome back')
    expect(back[0].text).toMatch(/been a few weeks/)
    expect(back.slice(1)).toEqual(usual.slice(1))
  })
})
