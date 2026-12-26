import { defineConfig } from '@playwright/test';

/**
 * `npm run e2e` builds the game, serves the built folder and plays in it, so a page that only works under `npm run dev` fails here.
 * Playwright is pinned to 1.63.0, the version whose Chromium our containers hold.
 * `--bypass-lock`: a preview that Playwright has just killed stays in the process list for a moment, and Vite would take it for a second one.
 */
const port = Number(process.env['HOLDS_PORT'] ?? 5199);
/** A folder for each port, so that two runs in one container do not build over each other. */
const built = `../../dist/e2e/${port}`;

export default defineConfig({
  testDir: '..',
  testMatch: ['e2e/**/*.spec.ts', 'accept/**/*.spec.ts'],
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env['CI'],
  outputDir: '../test-results',
  reporter: 'line',
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1280, height: 720 } },
  webServer: {
    command: `npx vite build apps/game --outDir ${built} --logLevel warn && npx vite preview apps/game --outDir ${built} --port ${port} --strictPort --bypass-lock`,
    cwd: '..',
    port,
    reuseExistingServer: false,
  },
});
