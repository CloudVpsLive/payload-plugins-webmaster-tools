import path from 'path'
import { loadEnv } from 'payload/node'
import { fileURLToPath } from 'url'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default defineConfig(() => {
  loadEnv(path.resolve(dirname, './dev'))

  return {
    plugins: [
      tsconfigPaths({
        ignoreConfigErrors: true,
      }),
    ],
    test: {
      environment: 'node',
      // I test creano più database SQLite con lo stesso schema nello stesso processo
      env: { PAYLOAD_FORCE_DRIZZLE_PUSH: 'true' },
      include: ['dev/int.spec.ts', 'dev/security.int.spec.ts', 'dev/checks.int.spec.ts', 'dev/adminUsers.int.spec.ts'],
      hookTimeout: 30_000,
      testTimeout: 30_000,
    },
  }
})
