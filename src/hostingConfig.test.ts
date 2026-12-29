// Hearth is published at two links: hearth-log.web.app, and the older hearth-ashvika.web.app that earlier
// invites point to. firebase.json lists each one in full, so this keeps them from drifting apart.
import { expect, test } from 'vitest'
import config from '../firebase.json'

test('both links get the same app and the same security headers', () => {
  const [first, second] = config.hosting.map(({ site: _site, ...settings }) => settings)
  expect(config.hosting.map(({ site }) => site)).toEqual(['hearth-log', 'hearth-ashvika'])
  expect(first).toEqual(second)
  expect(JSON.stringify(first)).toContain('Content-Security-Policy')
})
