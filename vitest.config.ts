import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // The gateway Worker is its own package with node:test tests.
    exclude: [...configDefaults.exclude, 'workers/**'],
  },
})
