// Small tappable suggestions under a text box: things you've written before that match what you're typing.

import { suggestionsFor } from '../suggestions.ts'

interface SuggestionChipsProps {
  typed: string
  options: string[] // past texts, most-used first
  onPick: (text: string) => void
}

export function SuggestionChips({ typed, options, onPick }: SuggestionChipsProps) {
  const matches = suggestionsFor(typed, options)
  if (matches.length === 0) return null
  return (
    <div className="suggestion-chips" role="group" aria-label="Suggestions from before">
      {matches.map((text) => (
        <button key={text} type="button" className="suggestion-chip" onClick={() => onPick(text)}>
          {text}
        </button>
      ))}
    </div>
  )
}
