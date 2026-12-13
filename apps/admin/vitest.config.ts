import { getViteConfig } from 'astro/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// getViteConfig injects Astro's plugin pipeline so .astro components can be
// imported in tests through the Container API.
export default getViteConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.{test,spec}.{js,ts,tsx}', 'tests/components/*.test.ts', 'tests/validation/*.test.ts'],
    exclude: ['tests/validation/e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/**',
        'dist/**',
        '.astro/**',
        'src/env.d.ts',
      ],
      thresholds: {
        // Global floors per testing-standards spec (design D3, measured
        // 2026-12-12: stmts 83.67 -> 80, lines 85 -> 80, branches
        // 80.29 -> 80, functions 77.77 -> 75; never below 65).
        statements: 80,
        branches: 80,
        functions: 75,
        lines: 80,
        // Critical modules of this change must stay at full coverage.
        'src/lib/auth-headers.ts': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
        'src/components/admin/ArticlesTable.tsx': {
          statements: 100,
          branches: 100,
          functions: 100,
          lines: 100,
        },
      },
    },
  },
})
