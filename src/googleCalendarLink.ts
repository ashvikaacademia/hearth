// Google Calendar's lasting, read-only link (see googleLink.ts for how it stays connected safely).

import { GoogleRevoked, googleLink, googleLinkSetUp } from './googleLink.ts'

const calendar = googleLink('googleCalendar', 'https://www.googleapis.com/auth/calendar.readonly')

export const calendarLinkSetUp = googleLinkSetUp
export { GoogleRevoked as CalendarRevoked }
export const connectCalendarLink = calendar.connect
export const calendarKey = calendar.key
export const disconnectCalendarLink = calendar.disconnect
export const forgetCalendarLink = calendar.forget
