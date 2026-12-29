import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    exclude: [...configDefaults.exclude, 'rules-tests/**', 'e2e/**'], // rules tests need the local database (npm run test:rules); e2e runs in real browsers (npm run test:browsers)
  },
})
