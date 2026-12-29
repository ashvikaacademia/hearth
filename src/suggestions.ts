// Autofill: as you type, offer things you've written before ("gin" → "Made ginger cookies").
// Nothing here touches the screen; SuggestionChips shows the results.

import { createContext, useContext } from 'react'
import type { Chore } from './chores.ts'
import type { Entry } from './entries.ts'

export const MAX_SUGGESTIONS = 4
export const MIN_TYPED = 2 // one letter would match nearly everything

/** Past texts for each kind of box, most-used first. */
export interface SuggestionPool {
  activities: string[] // "What did you do?"
  notes: string[] // money notes
  chores: string[] // chore and request names
}

export const EMPTY_POOL: SuggestionPool = { activities: [], notes: [], chores: [] }

/**
 * Turns past texts (oldest first) into one list without repeats, most-used first,
 * ties going to the most recent. Repeats ignore case and keep the latest spelling.
 */
export function rankPastTexts(texts: string[]): string[] {
  const seen = new Map<string, { text: string; count: number; last: number }>()
  texts.forEach((raw, index) => {
    const text = raw.trim()
    if (text === '') return
    const key = text.toLowerCase()
    const before = seen.get(key)
    seen.set(key, { text, count: (before?.count ?? 0) + 1, last: index })
  })
  return [...seen.values()].sort((a, b) => b.count - a.count || b.last - a.last).map((item) => item.text)
}

/**
 * Past texts that match what's typed: the whole text or any word in it starts with it.
 * Texts that start with it come first. An exact match isn't offered: it's already typed.
 */
export function suggestionsFor(typed: string, ranked: string[], limit = MAX_SUGGESTIONS): string[] {
  const query = typed.trim().toLowerCase()
  if (query.length < MIN_TYPED) return []
  const matches = ranked.filter((text) => {
    const lower = text.toLowerCase()
    return lower !== query && (lower.startsWith(query) || lower.split(/\s+/).some((word) => word.startsWith(query)))
  })
  const startsWith = matches.filter((text) => text.toLowerCase().startsWith(query))
  return [...startsWith, ...matches.filter((text) => !startsWith.includes(text))].slice(0, limit)
}

/** The quick-add line holds several things split by commas; only the last one is being typed. */
export function splitLastPart(line: string): { before: string; last: string } {
  const comma = line.lastIndexOf(',')
  return comma === -1 ? { before: '', last: line } : { before: `${line.slice(0, comma + 1)} `, last: line.slice(comma + 1) }
}

export function buildSuggestionPool(entries: Entry[], chores: Chore[]): SuggestionPool {
  const byTime = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  return {
    activities: rankPastTexts(byTime.flatMap((entry) => (entry.kind === 'activity' ? [entry.text] : []))),
    notes: rankPastTexts(byTime.flatMap((entry) => (entry.kind === 'money' ? [entry.note] : []))),
    chores: rankPastTexts([...chores].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((chore) => chore.title)),
  }
}

// Shared with every add box on the page, so each form doesn't need the whole ledger passed down.
export const SuggestionsContext = createContext<SuggestionPool>(EMPTY_POOL)

export function useSuggestionPool(): SuggestionPool {
  return useContext(SuggestionsContext)
}
