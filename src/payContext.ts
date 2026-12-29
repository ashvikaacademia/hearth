// How a Pay button finds someone's payment handles: from the database when signed in,
// made-up examples in the demo (set in HearthScreens).

import { createContext } from 'react'
import type { PayHandles } from './payApps.ts'

export const DEMO_PAY_HANDLES: PayHandles = { venmo: 'example-venmo', cashApp: 'example' }

export const PayHandlesContext = createContext<(personId: string) => Promise<PayHandles>>(() =>
  Promise.resolve(DEMO_PAY_HANDLES),
)
