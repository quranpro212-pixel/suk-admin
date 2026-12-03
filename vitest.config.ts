import { defineConfig } from 'vitest/config';

// Unit tests only; e2e/*.spec.ts are Playwright browser tests (npm run test:e2e).
export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
});
