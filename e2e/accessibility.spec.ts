// Can everyone use Hearth, in every browser? Each test runs in Chromium, Firefox, WebKit and an iPhone.
// It uses the in-browser demo, so nothing touches the real database.

import AxeBuilder from '@axe-core/playwright'
import { type Page, expect, test } from '@playwright/test'

// The page menu's buttons (other buttons can share a name, like the calendar's Money filter).
// On a phone's bottom bar, Documents is shortened to "Docs".
const tab = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Page' }).getByRole('button', { name: name === 'Documents' ? /^(Documents|Docs)$/ : name, exact: true })

const PAGES = ['Today', 'Money', 'History', 'Chores', 'Circle', 'Documents'] as const

async function openDemo(page: Page) {
  await page.goto('/#demo')
  await expect(page.getByRole('dialog')).toBeVisible() // the tour opens first in the demo
  await page.keyboard.press('Escape') // …and Escape closes it
  await expect(page.getByRole('dialog')).toBeHidden()
}

// The accessibility rules for WCAG 2.2 level AA: names on every control, contrast, structure.
async function expectNoProblems(page: Page, where: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const problems = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  expect(problems, where).toEqual([])
}

for (const theme of ['light', 'dark'] as const) {
  test(`every page passes the accessibility checker (${theme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme })
    await page.addInitScript((choice) => localStorage.setItem('hearth.theme', choice), theme)
    await openDemo(page)
    for (const name of PAGES) {
      await tab(page, name).click()
      await expectNoProblems(page, `${name}, ${theme}`)
    }
  })
}

test('with only the keyboard: skip the header, change page, and add something', async ({ page }) => {
  test.skip(test.info().project.name === 'iphone', 'phones have no Tab key')
  await openDemo(page)
  // Closing the tour puts the keyboard at the start of the page, not down by the footer,
  // and the page stays at the top with the header in view.
  await expect(page.locator('#main-content')).toBeFocused()
  await expect(page.getByRole('heading', { name: 'Hearth', level: 1 })).toBeInViewport()

  // "Skip to main content" is the very first thing a keyboard reaches, and it keeps you in the demo.
  const firstStop = await page.evaluate(
    () => document.querySelector<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')?.textContent,
  )
  expect(firstStop).toBe('Skip to main content')
  await page.getByRole('link', { name: 'Skip to main content' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main-content')).toBeFocused()
  expect(new URL(page.url()).hash).toBe('#demo')

  // Change page with the keyboard, and the browser tab says where you are.
  await tab(page, 'Money').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveTitle('Money · Hearth')
  await tab(page, 'Today').focus()
  await page.keyboard.press('Enter')

  // Add an entry by typing and pressing Enter.
  const box = page.getByLabel('Type it the way you’d say it')
  await box.focus()
  await page.keyboard.type('read a book')
  await page.keyboard.press('Enter')
  await expect(page.getByText('Read a book').first()).toBeVisible()
})

test('Simple view hides the pictures and motion, and is remembered', async ({ page }) => {
  await openDemo(page)
  await expect(page.locator('.twin').first()).toBeVisible()
  const simple = page.getByRole('button', { name: 'Simple', exact: true }) // at the top, so the demo has it too
  await simple.click()
  await expect(simple).toHaveAttribute('aria-pressed', 'true')
  for (const twin of await page.locator('.twin').all()) await expect(twin).toBeHidden()
  await page.reload() // remembered on this device
  await expect(page.locator('html')).toHaveAttribute('data-simple', 'on')
  await expectNoProblems(page, 'Today, Simple view')
})

test('the demo never shows the Admin button (it has no account)', async ({ page }) => {
  await openDemo(page)
  await expect(page.getByRole('button', { name: 'Admin' })).toHaveCount(0)
})

test('the accessibility guide is linked at the bottom of every page, passes the checker, and Back returns', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('link', { name: 'Accessibility' }).click()
  await expect(page.getByRole('heading', { name: 'Using Hearth your way' })).toBeVisible()
  await expect(page).toHaveTitle('Accessibility · Hearth')
  await expect(page.getByText('Tab', { exact: true }).first()).toBeVisible()
  await expectNoProblems(page, 'Accessibility guide')
  await expect(page.getByRole('link', { name: '← Back to Hearth' })).toHaveCount(2) // top and bottom
  await page.getByRole('link', { name: '← Back to Hearth' }).first().click()
  await expect(page.locator('.demo-banner')).toBeVisible() // back in the demo
})

test('Documents in the demo: browse example folders, preview, tick safety steps, and name a file', async ({ page }) => {
  await openDemo(page)
  await tab(page, 'Documents').click()
  await expect(page).toHaveTitle('Documents · Hearth')
  // Open a subfolder, then go back up with the folder path.
  await page.getByRole('button', { name: 'Open folder Identity' }).click()
  await expect(page.getByText('Passport – Alex.pdf')).toBeVisible()
  await page.getByRole('navigation', { name: 'Folder' }).getByRole('button', { name: 'Important papers (example)' }).click()
  await expect(page.getByRole('list', { name: 'Files', exact: true }).getByText('2026-08-15 Lease – Apartment 4B.pdf')).toBeVisible()
  // Smart hints: a loose lease belongs in Home; Home is a folder worth adding.
  await expect(page.getByRole('list', { name: 'Files to tidy' }).getByRole('listitem').first()).toContainText('put it in a Home folder')
  await expect(page.getByRole('list', { name: 'Folders you might add' }).getByText('Home')).toBeVisible()
  // Up to My Drive: every folder, and no folder suggestions there; then back down.
  await page.getByRole('navigation', { name: 'Folder' }).getByRole('button', { name: 'My Drive' }).click()
  await expect(page.getByRole('button', { name: 'Open folder Photos' })).toBeVisible()
  await expect(page.getByText('Folders you might add')).toHaveCount(0)
  await page.getByRole('button', { name: 'Open folder Important papers (example)' }).click()
  // Preview opens below and takes the keyboard focus.
  await page.getByRole('button', { name: 'Preview 2026-08-15 Lease – Apartment 4B.pdf' }).click()
  await expect(page.getByRole('heading', { name: '2026-08-15 Lease – Apartment 4B.pdf' })).toBeFocused()
  // Tick a safety step: the progress counts it.
  await page.getByText('Keep your folder private (Restricted)').click()
  await page.getByRole('checkbox', { name: 'I’ve done this' }).first().check()
  await expect(page.getByText('1 of 7 done')).toBeVisible()
  // The naming helper builds a name, and warns about ID numbers.
  await page.getByLabel('Date on it').fill('2026-08-15')
  await page.getByLabel('What it is').fill('Lease')
  await page.getByLabel('Whose, or which').fill('Apartment 4B')
  await expect(page.locator('.name-result code')).toHaveText('2026-08-15 Lease – Apartment 4B.pdf')
  await expect(page.getByText('Goes in:')).toBeVisible()
  await page.getByLabel('What it is').fill('Passport X12345678')
  await expect(page.getByText('That looks like an ID or account number')).toBeVisible()
  await expectNoProblems(page, 'Documents, opened')
})
