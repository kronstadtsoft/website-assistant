import { test as base, type Page } from '@playwright/test';
import { type Place, startPlace } from './place.ts';

export { expect } from '@playwright/test';

/** Far from those of `pnpm dev`, so that both can run. */
const FIRST_PORT = 4500;
const PORTS = 3;

interface Around {
  /** Each installation takes three ports from here on. */
  firstPort: number;
  /** An installation of its own for every test, with nothing in it. */
  place: Place;
  /** Somebody at a computer of their own, with their own cookies and passkeys. They opened this address. */
  personAt: (address: string) => Promise<Page>;
}

export const test = base.extend<Around>({
  firstPort: [FIRST_PORT, { option: true }],
  async place({ firstPort }, provide, { parallelIndex }) {
    const place = await startPlace(firstPort + parallelIndex * PORTS);
    await provide(place);
    await place.close();
  },
  async personAt({ browser, contextOptions }, provide) {
    const contexts: { close: () => Promise<void> }[] = [];
    await provide(async (address) => {
      const context = await browser.newContext(contextOptions);
      contexts.push(context);
      const page = await context.newPage();
      await addPasskeyDevice(page);
      await page.goto(address);
      return page;
    });
    await Promise.all(contexts.map(async (context) => context.close()));
  },
});

/** Answers in place of a fingerprint. */
async function addPasskeyDevice(page: Page): Promise<void> {
  const chrome = await page.context().newCDPSession(page);
  await chrome.send('WebAuthn.enable');
  await chrome.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}
