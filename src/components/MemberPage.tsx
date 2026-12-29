// Someone else's page, view only: no adding, removing or changing. A grown-up sees a kid's page
// as far as the kid's privacy choices allow at their age (see privacy.ts and firestore.rules).

import type { MemberPageData } from '../cloudLedger.ts'
import { entriesForDate, formatCents, formatSignedCents } from '../entries.ts'
import type { Member } from '../members.ts'
import { PRIVACY_LABELS, type PrivacyPart } from '../privacy.ts'
import { BalanceCard } from './BalanceCard.tsx'
import { TodaySnapshot } from './TodaySnapshot.tsx'

interface MemberPageProps {
  member: Member
  page: MemberPageData
  todayKey: string
  onClose: () => void
}

// "their day log and spending"
function hiddenText(hidden: PrivacyPart[]): string {
  const names = hidden.map((part) => PRIVACY_LABELS[part].replace(/^My /, 'their ').replace(/^Who I/, 'who they').replace(/ I /, ' they '))
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function MemberPage({ member, page, todayKey, onClose }: MemberPageProps) {
  const banner = (text: string) => (
    <div className="view-only-banner" role="status">
      <p>
        <strong>{member.name}&rsquo;s page</strong> · view only. {text}
      </p>
      <button type="button" className="secondary-button" onClick={onClose}>
        Back to Circle
      </button>
    </div>
  )

  if (page.state === 'loading') return banner('Loading…')
  if (page.state === 'failed') {
    return banner(`Couldn’t load it. ${member.name} may have changed what they share, or you may no longer be a grown-up in their circle.`)
  }

  const todaysEntries = entriesForDate(page.ledger.entries, todayKey)
  // Someone sharing nothing (a grown-up's page starts that way).
  if (page.hidden.length === 3 && page.balanceCents === null) {
    return banner(`${member.name} isn’t sharing anything yet. They can choose what to share in their Profile.`)
  }
  // With spending or loans hidden, the entries don't add up to the balance, so show the one they saved.
  const moneyHidden = page.hidden.includes('spending') || page.hidden.includes('loans')
  return (
    <>
      {banner(page.hidden.length === 0 ? '' : `${member.name} keeps ${hiddenText(page.hidden)} private.`)}
      {moneyHidden ? (
        <section className="card balance-card" aria-labelledby="balance-heading">
          <h2 id="balance-heading" className="balance-label">
            Balance
          </h2>
          <p className="balance-amount" data-testid="balance">
            {page.balanceCents === null
              ? 'Not shared yet'
              : page.balanceCents < 0
                ? formatSignedCents(page.balanceCents)
                : formatCents(page.balanceCents)}
          </p>
          <p className="balance-today">The details are private.</p>
        </section>
      ) : (
        <BalanceCard allEntries={page.ledger.entries} todaysEntries={todaysEntries} />
      )}
      <TodaySnapshot entries={todaysEntries} dateLabel="Today" />
    </>
  )
}
