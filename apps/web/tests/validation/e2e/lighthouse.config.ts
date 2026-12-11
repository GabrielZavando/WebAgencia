/**
 * Lighthouse audit thresholds for the validation E2E suite.
 *
 * Referenced by `tests/validation/e2e/performance.test.ts`. Values keep the
 * baseline quality gates documented in `docs/frontend-standards.md`:
 * performance is the headline metric (>=85 locally), while accessibility,
 * best practices and SEO hold a 90 bar. Under `LIGHTHOUSE_CI` the performance
 * threshold relaxes to <=85 to tolerate CI variance.
 */
export const lighthouseThresholds = {
  performance: 85,
  accessibility: 90,
  bestPractices: 90,
  seo: 90,
} as const;
