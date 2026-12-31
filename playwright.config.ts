import { defineConfig, devices } from '@playwright/test';

// Browser smoke tests of the production build. `vite preview` serves dist/ under the real
// /Nihongo/ sub-path, so a broken base path or lazy chunk fails here; the dev server serves
// at `/` and hides both. A fixed port with no server reuse: another checkout's build must
// never be the one under test.
const ORIGIN = 'http://localhost:4179';

const phone = { ...devices['Desktop Chrome'], isMobile: true, hasTouch: true };

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No retries: a flaky smoke test should be seen and fixed, not hidden.
  retries: 0,
  workers: process.env.CI ? '100%' : undefined,
  timeout: 20_000,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    // The trailing slash matters: tests open 'n5/vocab/1', relative to the sub-path.
    baseURL: `${ORIGIN}/Nihongo/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Phone heights are what is left of the screen between the browser's own bars.
  projects: [
    { name: 'phone', use: { ...phone, viewport: { width: 390, height: 664 } } },
    { name: 'narrow-phone', use: { ...phone, viewport: { width: 320, height: 568 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    // Playwright's WebKit build, not Safari itself: a real iPhone can still differ.
    // CI draws it without a GPU: at the phone's 3x density, or with four at once, clicks take
    // seconds. No test looks at pixels, so 1x loses nothing.
    { name: 'webkit-phone', workers: 2, use: { ...devices['iPhone 13'], deviceScaleFactor: 1 } },
  ],
  webServer: {
    command: 'npm run preview -- --port 4179 --strictPort',
    url: `${ORIGIN}/Nihongo/`,
    reuseExistingServer: false,
  },
});
