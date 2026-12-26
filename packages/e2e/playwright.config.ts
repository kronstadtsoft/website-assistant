import { defineConfig, devices } from '@playwright/test';

/** Only a passkey that the browser makes by itself can be tested, and only Chrome can do that. */
const PANEL = /panel\/.*\.test\.ts/u;
const CHAT = /chat\/.*\.test\.ts/u;

const chrome = {
  ...devices['Desktop Chrome'],
  // Chrome keeps the storage of an iframe apart for each site around it. Playwright has that on a list of features that
  // it switches off, and the last list counts. These are the others that would disturb a test on a computer.
  launchOptions: { args: ['--disable-features=HttpsUpgrades,MediaRouter,PaintHolding'] },
};

// With the density of the real phone, Playwright makes the page in an iframe that many times too small.
const android = { ...chrome, ...devices['Pixel 7'], deviceScaleFactor: 1 };

/** What Firefox does with the storage of an iframe. These are the numbers of its own settings. */
function firefoxWith(cookieBehavior: number): object {
  const firefoxUserPrefs = { 'network.cookie.cookieBehavior': cookieBehavior };
  return { ...devices['Desktop Firefox'], launchOptions: { firefoxUserPrefs } };
}
/** Apart for each site around it, as in every new Firefox. Playwright has another number. */
const APART = 5;
/** None, for whoever has blocked all cookies. */
const BLOCKED = 2;

export default defineConfig({
  testDir: 'test',
  testMatch: '**/*.test.ts',
  outputDir: 'dist/results',
  fullyParallel: true,
  workers: 9,
  timeout: 60_000,
  reporter: [['list']],
  expect: { timeout: 5000 },
  use: {
    actionTimeout: 5000,
    trace: 'retain-on-failure',
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
  },
  projects: [
    { name: 'golden', testMatch: /golden-path\.test\.ts/u, use: chrome },
    { name: 'panel', testMatch: PANEL, use: chrome },
    { name: 'chat-chrome', testMatch: CHAT, use: chrome },
    { name: 'chat-firefox', testMatch: CHAT, use: firefoxWith(APART) },
    { name: 'chat-safari', testMatch: CHAT, use: devices['Desktop Safari'] },
    { name: 'chat-iphone', testMatch: CHAT, use: devices['iPhone 15'] },
    { name: 'chat-android', testMatch: CHAT, use: android },
    { name: 'no-storage', testMatch: /no-storage\.test\.ts/u, use: firefoxWith(BLOCKED) },
  ],
});
