// The Documents page's guide: a checklist for keeping documents safe, and a naming helper.
// Advice only: Hearth never stores the documents themselves.

export interface SafetyStep {
  id: string
  title: string
  why: string
  how: string[] // the exact steps
  link?: { label: string; url: string }
}

export const SAFETY_STEPS: SafetyStep[] = [
  {
    id: 'restricted',
    title: 'Keep your folder private (Restricted)',
    why: '“Anyone with the link” means anyone who sees the link can open every file in it.',
    how: [
      'In Google Drive, right-click the folder → Share.',
      'Under General access, choose Restricted.',
      'Remove anyone listed who shouldn’t see it, then Done.',
    ],
  },
  {
    id: 'two-step',
    title: 'Turn on 2-Step Verification for your Google account',
    why: 'Even if someone learns your password, they still can’t get in without your phone.',
    how: ['Open your Google Account → Security.', 'Turn on 2-Step Verification and follow the steps.'],
    link: { label: 'Google Account security', url: 'https://myaccount.google.com/security' },
  },
  {
    id: 'password-pdf',
    title: 'Put a password on the most sensitive files before uploading',
    why: 'Google Drive can’t lock a single file, but a PDF can carry its own password.',
    how: [
      'Mac: open the file in Preview → File → Export as PDF → Encrypt → choose a password.',
      'Windows: in Word, File → Info → Protect Document → Encrypt with Password, then save as PDF.',
      'Keep that password in a password manager, not in the same folder.',
    ],
  },
  {
    id: 'no-numbers',
    title: 'Leave ID numbers out of file names',
    why: 'Names show up in previews, notifications and search, even when the file stays locked.',
    how: ['Name it “Passport – Ashvika”, not “Passport X12345678”.', 'The naming helper below warns you.'],
  },
  {
    id: 'check-access',
    title: 'Check who has access, twice a year',
    why: 'Old shares pile up: a past roommate, an old phone, an app you stopped using.',
    how: [
      'In Drive, right-click the folder → Share, and look at the list.',
      'On your Google Account, review third-party access and remove what you don’t use.',
    ],
    link: { label: 'Apps with access to your account', url: 'https://myaccount.google.com/connections' },
  },
  {
    id: 'device',
    title: 'Keep copies on your phone or laptop locked too',
    why: 'A downloaded file is only as safe as the device it’s on.',
    how: [
      'Use a passcode or Face ID / fingerprint on your phone.',
      'iPhone: keep scans in a locked note (Notes → Share → Lock), or in Files behind Face ID.',
      'Mac: Disk Utility → File → New Image → Blank Image → Encryption, for a locked folder.',
    ],
  },
  {
    id: 'backup',
    title: 'Keep one offline backup of the essentials',
    why: 'If you ever lose access to your Google account, you still have your passport and lease.',
    how: ['Copy the most important files to an encrypted USB drive, and keep it somewhere safe at home.'],
  },
]

export const SUGGESTED_FOLDERS = ['Identity', 'Money & bills', 'Home', 'Health', 'School & work', 'Car & travel']

export interface NameParts {
  date: string // YYYY-MM-DD, or empty
  type: string // "Lease", "Passport", "Electricity bill"
  who: string // "Ashvika", "Apartment 4B"
  extension: string // "pdf", "jpg", or empty
}

// Characters some computers don't allow in file names.
const clean = (text: string) => text.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()

/** "2026-08-15 Lease – Apartment 4B.pdf": the date first so files sort by time, then what and whose. */
export function suggestName(parts: NameParts): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(parts.date) ? parts.date : ''
  const main = [clean(parts.type), clean(parts.who)].filter(Boolean).join(' – ')
  const extension = clean(parts.extension).replace(/^\./, '').toLowerCase()
  const name = [date, main].filter(Boolean).join(' ')
  return name && extension ? `${name}.${extension}` : name
}

/** Warnings about a name: ID-like numbers, or nothing to tell files apart. */
export function nameWarnings(parts: NameParts): string[] {
  const warnings: string[] = []
  if (/\d{5,}/.test(`${parts.type} ${parts.who}`)) warnings.push('That looks like an ID or account number. Leave it out of the name.')
  if (!parts.type.trim()) warnings.push('Say what the document is, like “Lease” or “Passport”.')
  return warnings
}
