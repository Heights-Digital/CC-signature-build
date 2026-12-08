import { defineConfig } from '@playwright/test';

// Runs the real site (built) in Chromium. The photo service is simulated in the tests,
// so they never upload anything to the real Cloudinary account.
// The Image upload is switched off in the real build (src/features.ts), so the tests whose name ends in [upload]
// run against a second build made with `--mode upload`, which shows it. Everything else runs on the normal build.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1440, height: 1100 },
    permissions: ['clipboard-read', 'clipboard-write'],
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: [
    { name: 'site', grepInvert: /\[upload\]/ },
    { name: 'with-upload', grep: /\[upload\]/, use: { baseURL: 'http://localhost:4174' } },
  ],
  webServer: [
    { command: 'npx vite build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
    { command: 'npx vite build --mode upload && npx vite preview --outDir dist-upload --port 4174 --strictPort', url: 'http://localhost:4174', reuseExistingServer: true, timeout: 120_000 },
  ],
});
