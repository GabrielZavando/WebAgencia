import { getViteConfig } from 'astro/config'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// getViteConfig injects Astro's plugin pipeline so .astro components can be
// imported in tests (Container API render tests live in tests/components/).
export default getViteConfig({
  plugins: [react()],
  resolve: {
    // Mirror the "@/*" tsconfig path alias (used by shadcn/ui components)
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
        // Web coverage baseline (2026-12-12): 99.39 stmts / 90.72
        // branches / 100 functions / 99.35 lines. All four metrics
        // comfortably above the 80% floor.
        statements: 80,
        branches: 80,
        functions: 80,
        lines: 80,
      },
    },
  },
})
