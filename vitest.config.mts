import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Nest necesita los metadatos de los decoradores, que Vitest no genera por su cuenta.
  plugins: [
    swc.vite({
      module: { type: 'es6' },
      jsc: {
        target: 'es2023',
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true }
      }
    })
  ],
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: 'test/database.setup.ts',
    testTimeout: 15_000,
    hookTimeout: 30_000,
    maxWorkers: 3
  }
})
