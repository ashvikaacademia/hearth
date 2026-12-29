// Settings for the database-rules tests only (npm run test:rules). They need Firebase's local
// test database running, so the everyday `npm test` leaves them out.
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['rules-tests/**/*.test.ts'],
    testTimeout: 20_000,
  },
})
