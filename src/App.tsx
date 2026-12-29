// The app once you're inside: signed in, everything comes from your account in the database;
// without an account (the tests), a demo kept in this browser. The screens are the same either way.

import { HearthScreens } from './components/HearthScreens.tsx'
import type { Account } from './hearth.ts'
import { useCloudHearth } from './useCloudHearth.ts'
import { useLocalHearth } from './useLocalHearth.ts'

function CloudApp({ account }: { account: Account }) {
  return <HearthScreens hearth={useCloudHearth(account)} account={account} />
}

function LocalApp({ startTour }: { startTour: boolean }) {
  return <HearthScreens hearth={useLocalHearth()} startTour={startTour} />
}

// startTour: the demo opens with the guided tour (signed in, new users get it once; see HearthScreens).
function App({ account, startTour = false }: { account?: Account; startTour?: boolean }) {
  return account ? <CloudApp account={account} /> : <LocalApp startTour={startTour} />
}

export default App
