import { describe, expect, it } from 'vitest'
import type { DriveItem } from './driveFolder.ts'
import { folderFor, missingFolders, tidyHints } from './smartFolders.ts'

const file = (name: string): DriveItem => ({ id: name, name, kind: 'PDF', isFolder: false, modified: null, link: '' })
const folder = (name: string): DriveItem => ({ ...file(name), kind: 'Folder', isFolder: true })

describe('folderFor', () => {
  it('finds the folder from words in the name', () => {
    expect(folderFor('Passport – Alex.pdf')).toBe('Identity')
    expect(folderFor('2026-08-15 Lease – Apartment 4B.pdf')).toBe('Home')
    expect(folderFor('2025-10-12 Vaccination record – Sam.jpg')).toBe('Health')
    expect(folderFor('2025 Tax return.pdf')).toBe('Money & bills')
    expect(folderFor('Report card – Sam.pdf')).toBe('School & work')
  })

  it('reads the kind of insurance before the word insurance', () => {
    expect(folderFor('Renters insurance – Alex.pdf')).toBe('Home')
    expect(folderFor('Car insurance.pdf')).toBe('Car & travel')
    expect(folderFor('Health insurance card.pdf')).toBe('Health')
  })

  it('gives no hint when the name says nothing', () => {
    expect(folderFor('IMG_2041.jpg')).toBeNull()
    expect(folderFor('Insurance.pdf')).toBeNull()
  })
})

describe('tidyHints', () => {
  it('points loose files at a folder, saying whether it exists yet', () => {
    const items = [folder('Identity'), file('Passport – Alex.pdf'), file('Lease.pdf'), file('IMG_2041.jpg')]
    expect(tidyHints(items, 'Important papers').map(({ item, folder, exists }) => [item.name, folder, exists])).toEqual([
      ['Passport – Alex.pdf', 'Identity', true],
      ['Lease.pdf', 'Home', false],
    ])
  })

  it('leaves files alone that are already in the right folder', () => {
    expect(tidyHints([file('Passport – Alex.pdf')], 'Identity')).toEqual([])
  })
})

describe('missingFolders', () => {
  it('lists the suggested folders not there yet, matching close names', () => {
    expect(missingFolders([folder('Identity'), folder('Money and bills'), folder('home stuff'), file('Health.pdf')])).toEqual([
      'Health',
      'School & work',
      'Car & travel',
    ])
  })
})
