import { afterEach, expect, test, vi } from 'vitest'
import { setTheme } from './theme.ts'

afterEach(() => setTheme('light'))

test('Light or Dark is put on the page and remembered', () => {
  setTheme('dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('hearth.theme')).toBe('dark')
  setTheme('light')
  expect(document.documentElement.dataset.theme).toBe('light')
})

test('Light is the default when nothing was picked, or an old "Match my device" was saved', async () => {
  for (const saved of [null, 'system']) {
    if (saved === null) localStorage.removeItem('hearth.theme')
    else localStorage.setItem('hearth.theme', saved)
    vi.resetModules()
    const fresh = await import('./theme.ts')
    fresh.applyTheme()
    expect(document.documentElement.dataset.theme).toBe('light')
  }
})
