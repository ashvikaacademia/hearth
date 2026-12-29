import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Root } from './Root.tsx'
import { applySimpleView } from './simpleView.ts'
import { applyTheme } from './theme.ts'

applyTheme() // before the first paint, so a dark-mode choice doesn't flash light first
applySimpleView() // likewise, so Simple view never flashes the pictures first

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
