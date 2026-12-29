// Smart folder hints for the Documents tab, worked out from file names only (Hearth never reads inside a
// file, and never moves one: moving happens in Google Drive).
// - folderFor("Passport – Alex.pdf") → "Identity": which suggested folder a document belongs in.
// - tidyHints: loose files in the open folder that look like they belong in a folder.
// - missingFolders: suggested folders the linked folder doesn't have yet.

import { SUGGESTED_FOLDERS } from './docSafety.ts'
import type { DriveItem } from './driveFolder.ts'

// Words in a name → its folder. Checked top to bottom, so the specific ones ("renters insurance")
// come before the general ones ("insurance" alone gives no hint).
const RULES: [RegExp, string][] = [
  [/\b(health|dental|vision) insurance\b/, 'Health'],
  [/\b(car|auto|vehicle) insurance\b/, 'Car & travel'],
  [/\b(renters?|home|homeowners?) insurance\b/, 'Home'],
  [/\b(passport|birth certificate|driver'?s licen[cs]e|licen[cs]e|id card|social security|ssn card|visa|green card|citizenship|naturali[sz]ation)\b/, 'Identity'],
  [/\b(vaccin\w*|immuni[sz]ation|medical|doctor|dentist|prescription|lab results?|allergy|hospital)\b/, 'Health'],
  [/\b(lease|rent|mortgage|deed|utilit\w*|electricity|water bill|internet bill|warranty|appliance)\b/, 'Home'],
  [/\b(registration|vehicle|car title|boarding pass|itinerary|ticket|travel)\b/, 'Car & travel'],
  [/\b(report card|transcript|diploma|degree|certificate|offer letter|resume|cv|contract|school|enrol?lment)\b/, 'School & work'],
  [/\b(tax\w*|w-?2|1099|bill|invoice|receipt|pay ?stub|bank|statement|loan|budget)\b/, 'Money & bills'],
]

/** Which suggested folder a document belongs in, from its name; null when the name gives no hint. */
export function folderFor(name: string): string | null {
  const words = name.toLowerCase().replace(/[_.\-–]+/g, ' ')
  return RULES.find(([pattern]) => pattern.test(words))?.[1] ?? null
}

// Does a folder name stand for a suggested folder? "Money" or "Money and bills" counts as "Money & bills".
const keyWord = (folder: string) => folder.split(/[\s&]/)[0].toLowerCase()
const isFolderFor = (folderName: string, suggested: string) => folderName.toLowerCase().includes(keyWord(suggested))

export interface TidyHint {
  item: DriveItem
  folder: string // where it belongs
  exists: boolean // that folder is already here (else it's a new one to make)
}

/** Files sitting loose in the open folder that look like they belong in one of its folders. */
export function tidyHints(items: DriveItem[], openFolderName: string): TidyHint[] {
  const folders = items.filter((item) => item.isFolder).map((item) => item.name)
  return items.flatMap((item) => {
    if (item.isFolder) return []
    const folder = folderFor(item.name)
    if (folder === null || isFolderFor(openFolderName, folder)) return [] // no hint, or already in the right place
    return [{ item, folder, exists: folders.some((name) => isFolderFor(name, folder)) }]
  })
}

/** Suggested folders the open folder doesn't have yet. */
export function missingFolders(items: DriveItem[]): string[] {
  const folders = items.filter((item) => item.isFolder).map((item) => item.name)
  return SUGGESTED_FOLDERS.filter((suggested) => !folders.some((name) => isFolderFor(name, suggested)))
}
